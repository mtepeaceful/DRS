import {
  CanvasTexture,
  Color,
  type Material,
  Mesh,
  type Object3D,
  SRGBColorSpace,
  type Texture,
  type WebGLProgramParametersWithUniforms,
} from 'three';
import type { Tinta } from './tintas';

/**
 * Pinta o carro baixado com uma pintura especial (tintas.ts) sem baixar nada:
 * os materiais de pintura, logos e número ganham uma cópia com um trecho de
 * shader que troca as cores, recolore os logos e projeta um desenho na
 * carroceria. As cópias ficam guardadas: voltar a uma pintura não refaz nada.
 *
 * A troca "escorre" do bico para a asa traseira: o shader mostra a pintura
 * nova só à frente de um ponto que anda com `revelar`.
 */

type Papel = 'corpo' | 'logos' | 'numero';

function papelDo(material: Material): Papel | null {
  const nome = material.name;
  if (/_paints?\b|_paints?\./.test(nome)) {
    return 'corpo';
  }
  if (/_decals?\d*(\.|$)/.test(nome) && !/(^|_)sw_/.test(nome)) {
    return 'logos';
  }
  if (/_number|^numbers/.test(nome)) {
    return 'numero';
  }
  return null;
}

/** De onde até onde a pintura nova escorre (o comprimento do carro, em metros). */
const FRENTE = 3.0;
const TRAS = -2.7;

interface Revelado {
  value: number;
}

const revelados = new Map<string, Revelado>();

/** O quanto da pintura já escorreu, de 0 (nada) a 1 (o carro todo). */
export function revelado(tinta: Tinta): Revelado {
  let atual = revelados.get(tinta.id);
  if (!atual) {
    atual = { value: 1 };
    revelados.set(tinta.id, atual);
  }
  return atual;
}

// ---------- desenho projetado ----------

function sorteio(semente: number) {
  let valor = semente;
  return () => {
    valor = (valor * 16807) % 2147483647;
    return valor / 2147483647;
  };
}

function sementeDe(texto: string) {
  let valor = 7;
  for (const letra of texto) {
    valor = (valor * 31 + letra.charCodeAt(0)) % 2147483647;
  }
  return valor || 7;
}

/**
 * Estilhaços angulosos (o Piso Paulista no carro real) num retângulo que
 * cobre o carro: `metros` de largura, de -2,8 m a +2,8 m.
 */
function estilhacos(tinta: Tinta, largura: number, altura: number, semente: number) {
  const desenho = tinta.desenho;
  const tela = document.createElement('canvas');
  tela.width = largura;
  tela.height = altura;
  const contexto = tela.getContext('2d');

  if (desenho && contexto) {
    const sortear = sorteio(semente);
    const pixelsPorMetro = largura / 5.6;
    const [menor, maior] = desenho.tamanho;
    const quantidade = Math.round((desenho.quantidade * (largura * altura)) / (1536 * 384));

    for (let i = 0; i < quantidade; i++) {
      const x = sortear() * largura;
      const y = sortear() * altura;
      const tamanho = (menor + sortear() * (maior - menor)) * pixelsPorMetro;
      const giro = sortear() * Math.PI;
      const pontas = sortear() < 0.55 ? 3 : 4;
      contexto.beginPath();
      for (let k = 0; k < pontas; k++) {
        const angulo = giro + (k / pontas) * Math.PI * 2 + (sortear() - 0.5) * 0.9;
        const raio = tamanho * (0.5 + sortear() * 0.7) * (k % 2 ? 0.45 : 1);
        const px = x + Math.cos(angulo) * raio;
        const py = y + Math.sin(angulo) * raio;
        if (k === 0) {
          contexto.moveTo(px, py);
        } else {
          contexto.lineTo(px, py);
        }
      }
      contexto.closePath();
      contexto.globalAlpha = 0.55 + sortear() * 0.45;
      contexto.fillStyle = desenho.cores[Math.floor(sortear() * desenho.cores.length)] ?? '#ffffff';
      contexto.fill();
    }
  }

  const textura = new CanvasTexture(tela);
  textura.colorSpace = SRGBColorSpace;
  return textura;
}

const desenhos = new Map<string, { lado: Texture; cima: Texture }>();

function desenhoDa(tinta: Tinta) {
  let atual = desenhos.get(tinta.id);
  if (!atual) {
    const semente = sementeDe(tinta.id);
    atual = {
      lado: estilhacos(tinta, 1536, 384, semente),
      cima: estilhacos(tinta, 1536, 600, semente + 1),
    };
    desenhos.set(tinta.id, atual);
  }
  return atual;
}

// ---------- shaders ----------

const MAXIMO_DE_CORES = 4;

const VERTICE = /* glsl */ `
varying vec3 vTintaMundo;
varying vec3 vTintaNormal;`;

const POSICAO = /* glsl */ `
vTintaMundo = (modelMatrix * vec4(transformed, 1.0)).xyz;
vTintaNormal = normalize(mat3(modelMatrix) * objectNormal);`;

const CABECALHO = /* glsl */ `
varying vec3 vTintaMundo;
varying vec3 vTintaNormal;
uniform float uRevelado;
uniform vec3 uDe[${MAXIMO_DE_CORES}];
uniform vec3 uPara[${MAXIMO_DE_CORES}];
uniform int uCores;
uniform vec3 uCor;
uniform float uAsasPretas;
uniform float uTemDesenho;
uniform sampler2D uLado;
uniform sampler2D uCima;

float tintaRevelada() {
  float ponto = ${FRENTE.toFixed(2)} - uRevelado * ${(FRENTE - TRAS).toFixed(2)};
  return smoothstep(ponto - 0.06, ponto + 0.06, vTintaMundo.x);
}`;

const CORPO = /* glsl */ `
{
  vec3 original = diffuseColor.rgb;
  vec3 nova = original;
  for (int i = 0; i < ${MAXIMO_DE_CORES}; i++) {
    if (i >= uCores) break;
    float igual = 1.0 - smoothstep(0.03, 0.08, distance(original, uDe[i]));
    nova = mix(nova, uPara[i], igual);
  }
  // O desenho só entra no corpo (a primeira cor nova), e não nas asas.
  float corpo = 1.0 - smoothstep(0.03, 0.08, distance(nova, uPara[0]));
  float asa = uAsasPretas * max(
    step(1.62, vTintaMundo.x) * step(0.24, abs(vTintaMundo.z)),
    step(vTintaMundo.x, -2.0)
  );
  if (uTemDesenho > 0.5) {
    vec3 n = abs(normalize(vTintaNormal));
    vec4 deLado = texture2D(uLado, vec2((vTintaMundo.x + 2.8) / 5.6, vTintaMundo.y / 1.4));
    vec4 deCima = texture2D(uCima, vec2((vTintaMundo.x + 2.8) / 5.6, (vTintaMundo.z + 1.1) / 2.2));
    float pesoLado = pow(n.z, 3.0);
    float pesoCima = pow(n.y, 3.0);
    float total = pesoLado + pesoCima + 1e-4;
    vec4 desenho = (deLado * pesoLado + deCima * pesoCima) / total;
    nova = mix(nova, desenho.rgb, desenho.a * corpo * (1.0 - asa) * clamp(total * 1.6, 0.0, 1.0));
  }
  nova = mix(nova, vec3(0.018), corpo * asa);
  diffuseColor.rgb = mix(original, nova, tintaRevelada());
}`;

const LOGOS = /* glsl */ `
{
  vec3 c = diffuseColor.rgb;
  float escuro = 1.0 - smoothstep(0.07, 0.12, dot(c, vec3(0.2126, 0.7152, 0.0722)));
  float vermelho = step(0.3, c.r) * step(c.g, 0.17);
  diffuseColor.rgb = mix(c, uCor, max(escuro, vermelho) * tintaRevelada());
}`;

const NUMERO = /* glsl */ `
{
  vec3 c = diffuseColor.rgb;
  float claro = smoothstep(0.25, 0.45, dot(c, vec3(0.2126, 0.7152, 0.0722)));
  diffuseColor.rgb = mix(c, uCor, claro * tintaRevelada());
}`;

function cor(hex: string) {
  return new Color(hex);
}

function preparar(material: Material, tinta: Tinta, papel: Papel) {
  const copia = material.clone();
  const cores = tinta.cores.slice(0, MAXIMO_DE_CORES);
  const vazio = Array.from({ length: MAXIMO_DE_CORES }, () => new Color());
  const desenho = papel === 'corpo' && tinta.desenho ? desenhoDa(tinta) : null;
  const corDoPapel =
    papel === 'logos' ? tinta.logos : papel === 'numero' ? tinta.numero : undefined;
  const trecho = papel === 'corpo' ? CORPO : papel === 'logos' ? LOGOS : NUMERO;

  copia.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    shader.uniforms.uRevelado = revelado(tinta);
    shader.uniforms.uDe = {
      value: [...cores.map(([de]) => cor(de)), ...vazio].slice(0, MAXIMO_DE_CORES),
    };
    shader.uniforms.uPara = {
      value: [...cores.map(([, para]) => cor(para)), ...vazio].slice(0, MAXIMO_DE_CORES),
    };
    shader.uniforms.uCores = { value: cores.length };
    shader.uniforms.uCor = { value: cor(corDoPapel ?? '#ffffff') };
    shader.uniforms.uAsasPretas = { value: tinta.asasPretas ? 1 : 0 };
    shader.uniforms.uTemDesenho = { value: desenho ? 1 : 0 };
    shader.uniforms.uLado = { value: desenho?.lado ?? null };
    shader.uniforms.uCima = { value: desenho?.cima ?? null };

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>${VERTICE}`)
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>${POSICAO}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>${CABECALHO}`)
      .replace('#include <map_fragment>', `#include <map_fragment>${trecho}`);
  };
  copia.customProgramCacheKey = () => `drs-tinta-${papel}`;
  copia.userData.tinta = tinta.id;
  return copia;
}

const pintados = new WeakMap<Material, Map<string, Material>>();

function pintado(material: Material, tinta: Tinta): Material {
  const papel = papelDo(material);
  if (!papel || (papel === 'logos' && !tinta.logos) || (papel === 'numero' && !tinta.numero)) {
    return material;
  }

  let porTinta = pintados.get(material);
  if (!porTinta) {
    porTinta = new Map();
    pintados.set(material, porTinta);
  }

  let pronto = porTinta.get(tinta.id);
  if (!pronto) {
    pronto = preparar(material, tinta, papel);
    porTinta.set(tinta.id, pronto);
  }
  return pronto;
}

/**
 * Troca os materiais de uma cópia do carro pelos pintados. As cópias são de
 * modelo.ts: a malha é compartilhada, e só o material da cópia muda.
 */
export function aplicarTinta(raiz: Object3D, tinta: Tinta) {
  raiz.traverse((objeto) => {
    if (objeto instanceof Mesh) {
      objeto.material = Array.isArray(objeto.material)
        ? objeto.material.map((material: Material) => pintado(material, tinta))
        : pintado(objeto.material as Material, tinta);
    }
  });
}
