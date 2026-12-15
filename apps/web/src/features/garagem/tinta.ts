import {
  CanvasTexture,
  Color,
  type Material,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  type Object3D,
  SRGBColorSpace,
  type Texture,
  type WebGLProgramParametersWithUniforms,
} from 'three';
import { ANISOTROPIA } from './materiais';
import { desenharCamadas, sementeDe } from './desenhos';
import type { ModeloDoSite } from './modelos';
import type { Acabamento, Tinta } from './tintas';

/**
 * Pinta o carro baixado com uma pintura especial (tintas.ts) sem baixar nada:
 * os materiais de pintura, logos, número e rodas ganham uma cópia com um
 * trecho de shader que troca as cores, recolore os logos, muda o acabamento e
 * projeta um desenho na carroceria. As cópias ficam guardadas: voltar a uma
 * pintura não refaz nada.
 *
 * A troca "escorre" do bico para a asa traseira: o shader mostra a pintura
 * nova só à frente de um ponto que anda com `revelar`.
 */

type Papel = 'corpo' | 'logos' | 'numero' | 'rodas';

function papelDo(material: Material): Papel | null {
  const nome = material.name;
  // Carros do Sketchfab: <equipe>_paint. Carros feitos a partir do FW48
  // (Williams, Alpine, Racing Bulls e Haas): chasis e chassis2.
  if (/_paints?\b|_paints?\.|^chasis(\.|$)|^chassis2(\.|$)/.test(nome)) {
    return 'corpo';
  }
  if (/_decals?\d*(\.|$)|^decal(\.|$)/.test(nome) && !/(^|_)sw_/.test(nome)) {
    return 'logos';
  }
  if (/_number|^numbers/.test(nome)) {
    return 'numero';
  }
  if (/_wheel_hub/.test(nome)) {
    return 'rodas';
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

interface Desenho {
  lado: Texture;
  /** O lado esquerdo, com o texto espelhado para ler direito. */
  ladoOutro: Texture;
  cima: Texture;
}

function textura(tela: HTMLCanvasElement) {
  const nova = new CanvasTexture(tela);
  nova.colorSpace = SRGBColorSpace;
  nova.anisotropy = ANISOTROPIA;
  return nova;
}

const desenhos = new Map<string, Desenho>();

/**
 * Quantas "suas pinturas" ficam guardadas: cada ajuste no editor é uma
 * pintura nova, e as antigas saem para não encher a memória da placa.
 */
const SUAS_PINTURAS_GUARDADAS = 3;
const suasPinturas: string[] = [];

function lembrarDaSuaPintura(id: string) {
  if (!id.startsWith('sua.') || suasPinturas.includes(id)) {
    return;
  }
  suasPinturas.push(id);
  for (const antiga of suasPinturas.splice(
    0,
    Math.max(0, suasPinturas.length - SUAS_PINTURAS_GUARDADAS),
  )) {
    const desenho = desenhos.get(antiga);
    desenho?.lado.dispose();
    desenho?.ladoOutro.dispose();
    desenho?.cima.dispose();
    desenhos.delete(antiga);
    revelados.delete(antiga);
    for (const porTinta of todosOsPintados) {
      porTinta.get(antiga)?.dispose();
      porTinta.delete(antiga);
    }
  }
}

function desenhoDa(tinta: Tinta): Desenho | null {
  if (!tinta.desenho?.length) {
    return null;
  }
  let atual = desenhos.get(tinta.id);
  if (!atual) {
    const semente = sementeDe(tinta.id);
    atual = {
      lado: textura(desenharCamadas(tinta.desenho, 'lado', false, semente)),
      ladoOutro: textura(desenharCamadas(tinta.desenho, 'lado', true, semente)),
      cima: textura(desenharCamadas(tinta.desenho, 'cima', false, semente + 1)),
    };
    desenhos.set(tinta.id, atual);
  }
  return atual;
}

// ---------- número do piloto ----------

/**
 * Onde ficam o número e o nome na textura de número de cada carro, em
 * frações da textura: [esquerda, topo, direita, base]. Só os carros medidos
 * entram; nos outros, o número só muda de cor.
 */
const MOLDES: Partial<
  Record<
    ModeloDoSite,
    {
      numeroPequeno: readonly [number, number, number, number];
      nomePequeno: readonly [number, number, number, number];
      sobrenomePequeno: readonly [number, number, number, number];
      sobrenome: readonly [number, number, number, number];
      numero: readonly [number, number, number, number];
      corDoSobrenome: string;
      corDoNumero: string;
    }
  >
> = {
  r26: {
    numeroPequeno: [80, 25, 110, 55],
    nomePequeno: [118, 25, 200, 55],
    sobrenomePequeno: [326, 25, 500, 55],
    sobrenome: [40, 132, 472, 180],
    numero: [86, 214, 426, 445],
    corDoSobrenome: '#181818',
    corDoNumero: '#e74501',
  },
};

const numeros = new Map<string, Texture>();

function escrever(
  contexto: CanvasRenderingContext2D,
  texto: string,
  caixa: readonly [number, number, number, number],
  escala: number,
  cor: string,
  italico: boolean,
) {
  const [x0, y0, x1, y1] = caixa.map((valor) => valor * escala) as [number, number, number, number];
  contexto.clearRect(x0, y0, x1 - x0, y1 - y0);
  let tamanho = (y1 - y0) * 1.05;
  const fonte = () =>
    `${italico ? 'italic ' : ''}900 ${tamanho}px "Arial Black", "Helvetica Neue", Arial, sans-serif`;
  contexto.font = fonte();
  const largura = contexto.measureText(texto).width;
  if (largura > x1 - x0) {
    tamanho *= (x1 - x0) / largura;
    contexto.font = fonte();
  }
  contexto.fillStyle = cor;
  contexto.textAlign = 'center';
  contexto.textBaseline = 'middle';
  contexto.fillText(texto, (x0 + x1) / 2, (y0 + y1) / 2 + tamanho * 0.04);
}

function numeroDoPiloto(tinta: Tinta, original: Texture | null): Texture | null {
  const molde = MOLDES[tinta.modelo];
  const piloto = tinta.piloto;
  const imagem = original?.image as CanvasImageSource & { width: number; height: number };
  if (!molde || !piloto || !original || !imagem?.width) {
    return null;
  }
  const chave = `${tinta.id}:${imagem.width}`;
  let pronta = numeros.get(chave);
  if (!pronta) {
    const tela = document.createElement('canvas');
    tela.width = imagem.width;
    tela.height = imagem.height;
    const contexto = tela.getContext('2d');
    if (!contexto) {
      return null;
    }
    contexto.drawImage(imagem, 0, 0);
    // Os moldes foram medidos na textura de 512 px.
    const escala = imagem.width / 512;
    escrever(contexto, piloto.numero, molde.numeroPequeno, escala, '#ffffff', false);
    escrever(contexto, piloto.nome, molde.nomePequeno, escala, '#ffffff', false);
    escrever(contexto, piloto.sobrenome, molde.sobrenomePequeno, escala, '#ffffff', false);
    escrever(contexto, piloto.sobrenome, molde.sobrenome, escala, molde.corDoSobrenome, false);
    escrever(
      contexto,
      piloto.numero,
      molde.numero,
      escala,
      tinta.numero ?? molde.corDoNumero,
      true,
    );
    pronta = new CanvasTexture(tela);
    pronta.colorSpace = original.colorSpace;
    pronta.flipY = original.flipY;
    pronta.wrapS = original.wrapS;
    pronta.wrapT = original.wrapT;
    pronta.channel = original.channel;
    pronta.anisotropy = ANISOTROPIA;
    numeros.set(chave, pronta);
  }
  return pronta;
}

// ---------- shaders ----------

const MAXIMO_DE_CORES = 6;

const ACABAMENTOS: Record<Acabamento, { metal: number; aspereza: number }> = {
  metalico: { metal: 0.55, aspereza: 0.28 },
  acetinado: { metal: 0.25, aspereza: 0.5 },
  fosco: { metal: 0, aspereza: 0.85 },
  cromado: { metal: 1, aspereza: 0.1 },
  iridescente: { metal: 0.6, aspereza: 0.22 },
};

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
uniform vec3 uAsas;
uniform float uTemAsas;
uniform float uTemDesenho;
uniform sampler2D uLado;
uniform sampler2D uLadoOutro;
uniform sampler2D uCima;
uniform float uTemAcabamento;
uniform float uMetal;
uniform float uAspereza;
uniform float uAlvo;
uniform float uTemCinzas;
uniform vec3 uCinzaEscuro;
uniform vec3 uCinzaClaro;
float tintaMascara = 0.0;

float tintaRevelada() {
  float ponto = ${FRENTE.toFixed(2)} - uRevelado * ${(FRENTE - TRAS).toFixed(2)};
  return smoothstep(ponto - 0.06, ponto + 0.06, vTintaMundo.x);
}`;

const CORPO = /* glsl */ `
{
  vec3 original = diffuseColor.rgb;
  vec3 nova = original;
  float trocado = 0.0;
  // Na divisa entre duas cores da pintura, o pixel é uma mistura das duas
  // (a textura é filtrada). A mistura é reconhecida e vira a mesma mistura
  // das cores novas: a borda continua lisa, sem degrau nem fio da cor antiga.
  for (int i = 0; i < ${MAXIMO_DE_CORES}; i++) {
    if (i >= uCores) break;
    for (int j = 0; j < ${MAXIMO_DE_CORES}; j++) {
      if (j <= i) continue;
      if (j >= uCores) break;
      vec3 trecho = uDe[j] - uDe[i];
      float quanto = clamp(dot(original - uDe[i], trecho) / max(dot(trecho, trecho), 1e-5), 0.0, 1.0);
      float naLinha = 1.0 - smoothstep(0.03, 0.08, distance(original, uDe[i] + trecho * quanto));
      nova = mix(nova, mix(uPara[i], uPara[j], quanto), naLinha);
      trocado = max(trocado, naLinha);
    }
  }
  for (int i = 0; i < ${MAXIMO_DE_CORES}; i++) {
    if (i >= uCores) break;
    float igual = 1.0 - smoothstep(0.03, 0.08, distance(original, uDe[i]));
    nova = mix(nova, uPara[i], igual);
    trocado = max(trocado, igual);
  }
  if (uTemCinzas > 0.5) {
    float maior = max(max(original.r, original.g), original.b);
    float menor = min(min(original.r, original.g), original.b);
    float cinza = 1.0 - smoothstep(0.12, 0.25, (maior - menor) / (maior + 0.02));
    float luz = smoothstep(0.0, 0.7, dot(original, vec3(0.2126, 0.7152, 0.0722)));
    nova = mix(nova, mix(uCinzaEscuro, uCinzaClaro, luz), cinza);
    trocado = max(trocado, cinza);
  }
  float asa = uTemAsas * max(
    step(1.62, vTintaMundo.x) * step(0.24, abs(vTintaMundo.z)),
    step(vTintaMundo.x, -2.0)
  );
  if (uTemDesenho > 0.5) {
    vec3 n = abs(normalize(vTintaNormal));
    vec2 uvLado = vec2((vTintaMundo.x + 2.8) / 5.6, vTintaMundo.y / 1.4);
    vec4 deLado = vTintaMundo.z >= 0.0 ? texture2D(uLado, uvLado) : texture2D(uLadoOutro, uvLado);
    vec4 deCima = texture2D(uCima, vec2((vTintaMundo.x + 2.8) / 5.6, (vTintaMundo.z + 1.1) / 2.2));
    float pesoLado = pow(n.z, 3.0);
    float pesoCima = pow(n.y, 3.0);
    float total = pesoLado + pesoCima + 1e-4;
    vec4 desenho = (deLado * pesoLado + deCima * pesoCima) / total;
    nova = mix(nova, desenho.rgb, desenho.a * trocado * (1.0 - asa) * clamp(total * 1.6, 0.0, 1.0));
  }
  nova = mix(nova, uAsas, trocado * asa);
  float revelada = tintaRevelada();
  tintaMascara = trocado * (1.0 - asa) * revelada;
  diffuseColor.rgb = mix(original, nova, revelada);
}`;

const ACABAMENTO = /* glsl */ `
metalnessFactor = mix(metalnessFactor, uMetal, tintaMascara * uTemAcabamento);
roughnessFactor = mix(roughnessFactor, uAspereza, tintaMascara * uTemAcabamento);`;

const IRIDESCENCIA = /* glsl */ `
#ifdef USE_IRIDESCENCE
  material.iridescence *= tintaMascara;
#endif`;

const LOGOS = /* glsl */ `
{
  vec3 c = diffuseColor.rgb;
  float escuro = 1.0 - smoothstep(0.07, 0.12, dot(c, vec3(0.2126, 0.7152, 0.0722)));
  float vermelho = smoothstep(0.25, 0.35, c.r) * (1.0 - smoothstep(0.13, 0.21, c.g));
  // uAlvo: 0 os dois, 1 só os escuros, 2 só os vermelhos.
  float alvo = uAlvo < 0.5 ? max(escuro, vermelho) : uAlvo < 1.5 ? escuro : vermelho;
  diffuseColor.rgb = mix(c, uCor, alvo * tintaRevelada());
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

/** Uma cópia física do material, para a iridescência. */
function fisico(material: Material) {
  if (!(material instanceof MeshStandardMaterial)) {
    return material.clone();
  }
  // A pintura já pode vir física (com verniz, de materiais.ts): aí basta a cópia.
  const copia =
    material instanceof MeshPhysicalMaterial ? material.clone() : new MeshPhysicalMaterial();
  if (!(material instanceof MeshPhysicalMaterial)) {
    MeshStandardMaterial.prototype.copy.call(copia, material);
    copia.defines = { STANDARD: '', PHYSICAL: '' };
  }
  copia.iridescence = 1;
  copia.iridescenceIOR = 1.8;
  copia.iridescenceThicknessRange = [180, 720];
  return copia;
}

function preparar(material: Material, tinta: Tinta, papel: Papel) {
  if (papel === 'rodas') {
    const copia = material.clone();
    if (copia instanceof MeshStandardMaterial && tinta.rodas) {
      copia.color.set(tinta.rodas);
      copia.metalness = 0.9;
      copia.roughness = 0.3;
    }
    copia.userData.tinta = tinta.id;
    return copia;
  }

  const iridescente = papel === 'corpo' && tinta.acabamento === 'iridescente';
  const copia = iridescente ? fisico(material) : material.clone();
  const cores = tinta.cores.slice(0, MAXIMO_DE_CORES);
  const vazio = Array.from({ length: MAXIMO_DE_CORES }, () => new Color());
  const desenho = papel === 'corpo' ? desenhoDa(tinta) : null;
  const acabamento = papel === 'corpo' && tinta.acabamento ? ACABAMENTOS[tinta.acabamento] : null;
  const corDoPapel =
    papel === 'logos' ? tinta.logos : papel === 'numero' ? tinta.numero : undefined;

  // O número redesenhado já sai nas cores certas; ele só escorre junto.
  let trecho = papel === 'corpo' ? CORPO : papel === 'logos' ? LOGOS : NUMERO;
  if (papel === 'numero' && copia instanceof MeshStandardMaterial) {
    const redesenhado = numeroDoPiloto(tinta, copia.map);
    if (redesenhado) {
      copia.map = redesenhado;
      trecho = '';
    }
  }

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
    shader.uniforms.uAsas = { value: cor(tinta.asas ?? '#000000') };
    shader.uniforms.uTemAsas = { value: tinta.asas ? 1 : 0 };
    shader.uniforms.uTemDesenho = { value: desenho ? 1 : 0 };
    shader.uniforms.uLado = { value: desenho?.lado ?? null };
    shader.uniforms.uLadoOutro = { value: desenho?.ladoOutro ?? null };
    shader.uniforms.uCima = { value: desenho?.cima ?? null };
    shader.uniforms.uTemAcabamento = { value: acabamento ? 1 : 0 };
    shader.uniforms.uMetal = { value: acabamento?.metal ?? 0 };
    shader.uniforms.uAspereza = { value: acabamento?.aspereza ?? 1 };
    shader.uniforms.uTemCinzas = { value: tinta.cinzas ? 1 : 0 };
    shader.uniforms.uCinzaEscuro = { value: cor(tinta.cinzas?.[0] ?? '#000000') };
    shader.uniforms.uCinzaClaro = { value: cor(tinta.cinzas?.[1] ?? '#ffffff') };
    shader.uniforms.uAlvo = {
      value: tinta.logosAlvo === 'escuros' ? 1 : tinta.logosAlvo === 'vermelhos' ? 2 : 0,
    };

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>${VERTICE}`)
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>${POSICAO}`);
    let fragmento = shader.fragmentShader
      .replace('#include <common>', `#include <common>${CABECALHO}`)
      .replace('#include <map_fragment>', `#include <map_fragment>${trecho}`);
    if (papel === 'corpo') {
      fragmento = fragmento
        .replace(
          '#include <metalnessmap_fragment>',
          `#include <metalnessmap_fragment>${ACABAMENTO}`,
        )
        .replace(
          '#include <lights_physical_fragment>',
          `#include <lights_physical_fragment>${IRIDESCENCIA}`,
        );
    }
    shader.fragmentShader = fragmento;
  };
  copia.customProgramCacheKey = () => `drs-tinta-${papel}${trecho ? '' : '-pronto'}`;
  copia.userData.tinta = tinta.id;
  return copia;
}

const pintados = new WeakMap<Material, Map<string, Material>>();
/** Os mesmos mapas, para esquecer as "suas pinturas" antigas. */
const todosOsPintados = new Set<Map<string, Material>>();

function pintado(material: Material, tinta: Tinta): Material {
  const papel = papelDo(material);
  if (
    !papel ||
    (papel === 'logos' && !tinta.logos) ||
    (papel === 'numero' && !tinta.numero && !tinta.piloto) ||
    (papel === 'rodas' && !tinta.rodas)
  ) {
    return material;
  }

  let porTinta = pintados.get(material);
  if (!porTinta) {
    porTinta = new Map();
    pintados.set(material, porTinta);
    todosOsPintados.add(porTinta);
  }
  lembrarDaSuaPintura(tinta.id);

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
