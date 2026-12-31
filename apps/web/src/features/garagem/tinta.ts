import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  type Material,
  Matrix3,
  Matrix4,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  type Object3D,
  SRGBColorSpace,
  type Texture,
  Vector3,
  Vector4,
  type WebGLProgramParametersWithUniforms,
} from 'three';
import { ANISOTROPIA } from './materiais';
import { marcarCarenagem, type Superficie } from './camada';
import { type Adesivos, CABECALHO_DOS_ADESIVOS } from './decalques';
import { desenharCamadas, sementeDe } from './desenhos';
import type { ModeloDoSite } from './modelos';
import { type Papel, papelDo } from './papeis';
import { ACABAMENTOS, type Tinta } from './tintas';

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

/** Dá para colar um adesivo nesta parte: carroceria, asas e assoalho. */
export function recebeAdesivo(material: Material) {
  const papel = papelDo(material);
  return papel !== null && papel !== 'rodas';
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
    esquecer((chave) => chave === antiga || chave.startsWith(`${antiga}${SEPARA}`));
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
    corDoNumero: '#ec1d1f',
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

const VERTICE = /* glsl */ `
attribute vec3 noCarro;
attribute vec4 normalNoCarro;
varying vec3 vTintaCarro;
varying vec3 vTintaNormal;
varying float vCarenagem;`;

const POSICAO = /* glsl */ `
vTintaCarro = noCarro;
vTintaNormal = normalNoCarro.xyz;
vCarenagem = normalNoCarro.w;`;

const CABECALHO = /* glsl */ `
varying vec3 vTintaCarro;
varying vec3 vTintaNormal;
varying float vCarenagem;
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
uniform float uVerniz;
uniform float uLiso;
uniform vec3 uCorLisa;
uniform float uAlvo;
uniform float uTemCinzas;
uniform vec3 uCinzaEscuro;
uniform vec3 uCinzaClaro;
uniform vec4 uMedidas;
uniform float uNitidez;
uniform float uPuxaLado;
uniform float uCarbono;
uniform vec3 uCorDoCarbono;
uniform float uTemTons;
uniform float uGuardaEscuro;
uniform vec3 uTomDe[2];
uniform vec3 uTomPara[3];
float tintaMascara = 0.0;

/** O quanto duas cores se parecem: o tom pesa mais do que a luz. */
float longeDoTom(vec3 c, vec3 tom) {
  float maior = max(max(c.r, c.g), c.b);
  float outra = max(max(tom.r, tom.g), tom.b);
  float firme = smoothstep(0.01, 0.08, maior);
  return distance(c / (maior + 0.01), tom / (outra + 0.01)) * firme
    + abs(sqrt(maior) - sqrt(outra)) * 0.7;
}

float tintaRevelada() {
  float ponto = ${FRENTE.toFixed(2)} - uRevelado * ${(FRENTE - TRAS).toFixed(2)};
  return smoothstep(ponto - 0.06, ponto + 0.06, vTintaCarro.x);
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
  // Carros de coleção: dezenas de tons por textura. Cada ponto vai para a cor
  // de fábrica mais parecida, e o carro mantém o desenho dele.
  if (uTemTons > 0.5) {
    float menorTom = min(uTomDe[0].r + uTomDe[0].g + uTomDe[0].b, uTomDe[1].r + uTomDe[1].g + uTomDe[1].b);
    float maiorTom = max(min(min(uTomDe[0].r, uTomDe[0].g), uTomDe[0].b), min(min(uTomDe[1].r, uTomDe[1].g), uTomDe[1].b));
    float aPrincipal = exp(-9.0 * longeDoTom(original, uTomDe[0]));
    float aSegunda = exp(-9.0 * longeDoTom(original, uTomDe[1]));
    float oEscuro = menorTom < 0.2 ? 0.0 : exp(-9.0 * longeDoTom(original, vec3(0.008)));
    // O branco dos patrocinadores continua branco, se a pintura não é branca.
    float oBranco = maiorTom > 0.4 ? 0.0 : exp(-9.0 * longeDoTom(original, vec3(0.9)));
    vec4 pesos = vec4(aPrincipal, aSegunda, oEscuro, oBranco);
    // Escolhe uma: misturadas, vermelho com azul viraria roxo.
    pesos = pow(pesos, vec4(5.0));
    pesos /= max(dot(pesos, vec4(1.0)), 1e-30);
    nova = uTomPara[0] * pesos.x + uTomPara[1] * pesos.y + uTomPara[2] * pesos.z + original * pesos.w;
    trocado = 1.0;
  }
  // Carro liso: uma cor só, sem o que veio desenhado na textura.
  if (uLiso > 0.5) {
    nova = uCorLisa;
    trocado = 1.0;
  }
  // Assoalho, suspensão e o fundo das entradas de ar dos carros de coleção vêm
  // na mesma textura da pintura: o que é escuro e não está à vista fica escuro.
  if (uGuardaEscuro > 0.5) {
    float claridade = max(max(original.r, original.g), original.b);
    float pintavel = max(smoothstep(0.4, 0.6, vCarenagem), smoothstep(0.02, 0.05, claridade));
    pintavel = max(pintavel, uTemAsas * max(step(2.1, vTintaCarro.x), step(vTintaCarro.x, -2.0)));
    nova = mix(original, nova, pintavel);
    trocado *= pintavel;
  }
  // O carbono à vista na carenagem entra na pintura; o resto dele continua carbono.
  if (uCarbono > 0.5) {
    nova = uLiso > 0.5 ? uCorLisa : uCorDoCarbono;
    trocado = 1.0;
  }
  float asa = uTemAsas * max(
    step(1.62, vTintaCarro.x) * step(0.24, abs(vTintaCarro.z)),
    step(vTintaCarro.x, -2.0)
  );
  if (uTemDesenho > 0.5) {
    vec3 n = abs(normalize(vTintaNormal));
    // O desenho foi feito nas medidas de um carro de 2026; nos outros ele estica ou encolhe.
    vec3 aqui = vec3(vTintaCarro.x * uMedidas.x + uMedidas.y, vTintaCarro.y * uMedidas.z, vTintaCarro.z * uMedidas.w);
    vec2 uvLado = vec2((aqui.x + 2.8) / 5.6, aqui.y / 1.4);
    vec4 deLado = vTintaCarro.z >= 0.0 ? texture2D(uLado, uvLado) : texture2D(uLadoOutro, uvLado);
    vec4 deCima = texture2D(uCima, vec2((aqui.x + 2.8) / 5.6, (aqui.z + 1.1) / 2.2));
    float pesoLado = pow(n.z, uNitidez) * uPuxaLado;
    float pesoCima = pow(n.y, uNitidez);
    float total = pesoLado + pesoCima + 1e-4;
    vec4 desenho = (deLado * pesoLado + deCima * pesoCima) / total;
    nova = mix(nova, desenho.rgb, desenho.a * trocado * (1.0 - asa) * clamp((pow(n.z, 3.0) + pow(n.y, 3.0)) * 1.6, 0.0, 1.0));
  }
  nova = mix(nova, uAsas, trocado * asa);
  float revelada = tintaRevelada() * mix(1.0, smoothstep(0.4, 0.6, vCarenagem), uCarbono);
  tintaMascara = trocado * (1.0 - asa) * revelada;
  diffuseColor.rgb = mix(original, nova, revelada);
}`;

const ACABAMENTO = /* glsl */ `
metalnessFactor = mix(metalnessFactor, uMetal, tintaMascara * uTemAcabamento);
roughnessFactor = mix(roughnessFactor, uAspereza, tintaMascara * uTemAcabamento);`;

/** O verniz entra depois: sem isto, o fosco continuaria com o brilho dele. */
const VERNIZ = /* glsl */ `
#ifdef USE_CLEARCOAT
  material.clearcoat = mix(material.clearcoat, uVerniz, tintaMascara * uTemAcabamento);
#endif`;

const ADESIVOS = /* glsl */ `
diffuseColor.rgb = colarAdesivos(diffuseColor.rgb);`;

const ACABAMENTO_DOS_ADESIVOS = /* glsl */ `
metalnessFactor = mix(metalnessFactor, adesivoAcabamento.x, adesivoAcabamento.w);
roughnessFactor = mix(roughnessFactor, adesivoAcabamento.y, adesivoAcabamento.w);`;

const VERNIZ_DOS_ADESIVOS = /* glsl */ `
#ifdef USE_CLEARCOAT
  material.clearcoat = mix(material.clearcoat, adesivoAcabamento.z, adesivoAcabamento.w);
#endif`;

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

/** A mesma tinta das partes que já vêm pintadas (materiais.ts). */
const VERNIZ_DE_FABRICA = { metal: 0.08, aspereza: 0.42, verniz: 0.75 };

function preparar(material: Material, tinta: Tinta, papel: Papel, adesivos?: Adesivos) {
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

  const iridescente =
    papel === 'corpo' && ['iridescente', 'perolado', 'diamantado'].includes(tinta.acabamento ?? '');
  const copia = iridescente ? fisico(material) : material.clone();
  const cores = tinta.cores.slice(0, MAXIMO_DE_CORES);
  const vazio = Array.from({ length: MAXIMO_DE_CORES }, () => new Color());
  const pintaCarbono = papel === 'carbono' && Boolean(tinta.carbono);
  const desenho = papel === 'corpo' || pintaCarbono ? desenhoDa(tinta) : null;
  const acabamento =
    papel === 'corpo' && tinta.acabamento
      ? ACABAMENTOS[tinta.acabamento]
      : pintaCarbono || (papel === 'corpo' && tinta.tons)
        ? (tinta.acabamento && ACABAMENTOS[tinta.acabamento]) || VERNIZ_DE_FABRICA
        : null;
  const corDoPapel =
    papel === 'logos' ? tinta.logos : papel === 'numero' ? tinta.numero : undefined;

  // O número redesenhado já sai nas cores certas; ele só escorre junto.
  let trecho = {
    corpo: CORPO,
    logos: tinta.logos ? LOGOS : '',
    numero: tinta.numero ? NUMERO : '',
    carbono: pintaCarbono ? CORPO : '',
  }[papel];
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
    shader.uniforms.uMedidas = medidasDa(tinta);
    shader.uniforms.uNitidez = { value: tinta.adaptada ? 9 : 3 };
    // Um pouco a favor da lateral: o número não é cortado onde a tampa do motor afina.
    shader.uniforms.uPuxaLado = { value: tinta.adaptada ? 16 : 1 };
    shader.uniforms.uCarbono = { value: pintaCarbono ? 1 : 0 };
    shader.uniforms.uCorDoCarbono = { value: cor(tinta.carbono ?? '#000000') };
    shader.uniforms.uTemTons = { value: tinta.tons ? 1 : 0 };
    shader.uniforms.uGuardaEscuro = { value: tinta.guardaEscuro ? 1 : 0 };
    shader.uniforms.uTomDe = { value: (tinta.tons?.de ?? ['#000000', '#000000']).map(cor) };
    shader.uniforms.uTomPara = {
      value: (tinta.tons?.para ?? ['#000000', '#000000', '#000000']).map(cor),
    };
    shader.uniforms.uTemAcabamento = { value: acabamento ? 1 : 0 };
    shader.uniforms.uMetal = { value: acabamento?.metal ?? 0 };
    shader.uniforms.uAspereza = { value: acabamento?.aspereza ?? 1 };
    // Só a "sua pintura" fica lisa a pedido: as especiais são o desenho delas.
    shader.uniforms.uLiso =
      adesivos && tinta.id.startsWith('sua.')
        ? adesivos.uniformes.uAdesivosNoCarroLiso
        : { value: tinta.lisa ? 1 : 0 };
    shader.uniforms.uCorLisa = { value: cor(tinta.lisa ?? tinta.amostra[0] ?? '#ffffff') };
    shader.uniforms.uVerniz = { value: acabamento?.verniz ?? 1 };
    if (adesivos) {
      Object.assign(shader.uniforms, adesivos.uniformes);
    }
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
      .replace(
        '#include <common>',
        `#include <common>${CABECALHO}${adesivos ? CABECALHO_DOS_ADESIVOS : ''}`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>${trecho}${adesivos ? ADESIVOS : ''}`,
      );
    if (papel === 'corpo' || pintaCarbono) {
      fragmento = fragmento
        .replace(
          '#include <metalnessmap_fragment>',
          `#include <metalnessmap_fragment>${ACABAMENTO}`,
        )
        .replace(
          '#include <lights_physical_fragment>',
          `#include <lights_physical_fragment>${VERNIZ}${IRIDESCENCIA}`,
        );
    }
    if (adesivos) {
      fragmento = fragmento
        .replace(
          '#include <lights_physical_fragment>',
          `#include <lights_physical_fragment>${VERNIZ_DOS_ADESIVOS}`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `${ACABAMENTO_DOS_ADESIVOS}
#include <emissivemap_fragment>`,
        );
    }
    shader.fragmentShader = fragmento;
  };
  copia.customProgramCacheKey = () =>
    `drs-tinta-${papel}${trecho ? '' : '-pronto'}${adesivos ? '-adesivos' : ''}`;
  copia.userData.tinta = tinta.id;
  return copia;
}

const SEPARA = '|';

/** Libera os materiais guardados cuja chave passa no teste. */
function esquecer(teste: (chave: string) => boolean) {
  for (const porTinta of todosOsPintados) {
    for (const [chave, material] of porTinta) {
      if (teste(chave)) {
        material.dispose();
        porTinta.delete(chave);
      }
    }
  }
}

/** Solta os materiais e a textura de adesivos que não vão mais ser usados. */
export function liberarAdesivos(adesivos: Adesivos) {
  esquecer((chave) => chave.endsWith(`${SEPARA}${adesivos.id}`));
  adesivos.liberar();
}

const pintados = new WeakMap<Material, Map<string, Material>>();
/** Os mesmos mapas, para esquecer as "suas pinturas" antigas. */
const todosOsPintados = new Set<Map<string, Material>>();

function pintado(material: Material, tinta: Tinta, adesivos?: Adesivos): Material {
  const papel = papelDo(material);
  if (!papel) {
    return material;
  }
  // O adesivo passa por cima de tudo que é carroceria; sem ele, o material só
  // muda quando a pintura mexe naquela parte.
  const recebe = papel !== 'rodas' ? adesivos : undefined;
  if (
    !recebe &&
    ((papel === 'carbono' && !tinta.carbono) ||
      (papel === 'logos' && !tinta.logos) ||
      (papel === 'numero' && !tinta.numero && !tinta.piloto) ||
      (papel === 'rodas' && !tinta.rodas))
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

  const chave = recebe ? `${tinta.id}${SEPARA}${recebe.id}` : tinta.id;
  let pronto = porTinta.get(chave);
  if (!pronto) {
    pronto = preparar(material, tinta, papel, recebe);
    porTinta.set(chave, pronto);
  }
  return pronto;
}

// ---------- o lugar de cada ponto no carro ----------

const comLugar = new WeakMap<BufferGeometry, { noCarro: string; geometria: BufferGeometry }[]>();

/**
 * A malha com a posição e a direção de cada ponto nas medidas do carro
 * montado. O desenho usa esse lugar, e não o lugar no mundo: a pintura vai
 * junto com o carro na pista e com a asa quando ela abre. Os outros dados da
 * malha são os mesmos do modelo, sem cópia.
 */
function malhaComLugar(malha: Mesh, raiz: Object3D): BufferGeometry {
  const { geometry } = malha;
  if (geometry.hasAttribute('noCarro')) {
    return geometry;
  }
  // modelo.ts anota o lugar da peça com o carro montado e parado.
  const anotado = malha.userData.noCarro as number[] | undefined;
  const matriz = new Matrix4();
  if (anotado) {
    matriz.fromArray(anotado);
  } else {
    malha.updateWorldMatrix(true, false);
    matriz.copy(raiz.matrixWorld).invert().multiply(malha.matrixWorld);
  }

  const chave = matriz.elements.map((valor) => valor.toFixed(4)).join();
  const prontas = comLugar.get(geometry) ?? [];
  const pronta = prontas.find((item) => item.noCarro === chave);
  if (pronta) {
    return pronta.geometria;
  }

  const posicao = geometry.getAttribute('position');
  const direcao = geometry.getAttribute('normal');
  const deDirecao = new Matrix3().getNormalMatrix(matriz);
  const pontos = new Float32Array(posicao.count * 3);
  // Quatro bytes por ponto, e não três: a placa de vídeo lê de quatro em quatro.
  // A quarta diz se o ponto é carenagem à vista (camada.ts).
  const direcoes = new Int8Array(posicao.count * 4);
  const v = new Vector3();
  for (let i = 0; i < posicao.count; i += 1) {
    v.fromBufferAttribute(posicao, i)
      .applyMatrix4(matriz)
      .toArray(pontos, i * 3);
    v.fromBufferAttribute(direcao, i).applyMatrix3(deDirecao).normalize();
    direcoes.set([v.x * 127, v.y * 127, v.z * 127], i * 4);
  }

  const geometria = new BufferGeometry();
  for (const [nome, atributo] of Object.entries(geometry.attributes)) {
    geometria.setAttribute(nome, atributo);
  }
  geometria.setIndex(geometry.index);
  for (const { start, count, materialIndex } of geometry.groups) {
    geometria.addGroup(start, count, materialIndex);
  }
  geometria.setAttribute('noCarro', new BufferAttribute(pontos, 3));
  geometria.setAttribute('normalNoCarro', new BufferAttribute(direcoes, 4, true));
  comLugar.set(geometry, [...prontas, { noCarro: chave, geometria }]);
  return geometria;
}

// ---------- o carro como um todo ----------

/** Um carro de 2026, em que os desenhos foram feitos: comprimento, altura e meia largura. */
const DE_2026 = { tras: -2.46, comprimento: 5.68, alto: 1.09, largo: 0.95 };
/** Até aqui o desenho serve como está. */
const PARECIDO = 0.06;

const medidas = new Map<string, { value: Vector4 }>();

/** Como levar um ponto deste carro para o desenho: x · a + b, y · c, z · d. */
function medidasDa(tinta: Tinta) {
  let atual = medidas.get(tinta.modelo);
  if (!tinta.adaptada) return { value: new Vector4(1, 0, 1, 1) };
  if (!atual) {
    atual = { value: new Vector4(1, 0, 1, 1) };
    medidas.set(tinta.modelo, atual);
  }
  return atual;
}

function medirCarro(tinta: Tinta, superficies: readonly Superficie[]) {
  let [tras, frente, alto, largo] = [9, -9, 0, 0];
  for (const { pontos } of superficies) {
    for (let i = 0; i < pontos.length; i += 3) {
      tras = Math.min(tras, pontos[i] as number);
      frente = Math.max(frente, pontos[i] as number);
      alto = Math.max(alto, pontos[i + 1] as number);
      largo = Math.max(largo, Math.abs(pontos[i + 2] as number));
    }
  }
  if (frente <= tras) return;
  const ajuste = (escala: number) => (Math.abs(escala - 1) < PARECIDO ? 1 : escala);
  const x = ajuste(DE_2026.comprimento / (frente - tras));
  medidasDa(tinta).value.set(
    x,
    x === 1 ? 0 : DE_2026.tras - tras * x,
    ajuste(DE_2026.alto / alto),
    ajuste(DE_2026.largo / largo),
  );
}

/** As malhas em que a carenagem à vista já foi anotada. */
const comCarenagem = new WeakSet<Superficie>();
const superficies = new WeakMap<BufferGeometry, Superficie>();

function superficieDa(geometria: BufferGeometry): Superficie {
  let atual = superficies.get(geometria);
  if (!atual) {
    atual = {
      pontos: geometria.getAttribute('noCarro').array as Float32Array,
      direcoes: geometria.getAttribute('normalNoCarro').array as Int8Array,
      indice: geometria.index?.array ?? null,
    };
    superficies.set(geometria, atual);
  }
  return atual;
}

/** O que a pintura e os adesivos precisam saber do carro inteiro, e não de uma malha só. */
function medirPintados(malhas: readonly Mesh[], tinta: Tinta, adesivos?: Adesivos | null) {
  const todas = malhas.map(({ geometry }) => superficieDa(geometry));
  if (tinta.adaptada) medirCarro(tinta, todas);
  if ((tinta.carbono || tinta.guardaEscuro) && todas.some((malha) => !comCarenagem.has(malha))) {
    marcarCarenagem(todas, todas);
    for (const { geometry } of malhas) {
      comCarenagem.add(superficieDa(geometry));
      geometry.getAttribute('normalNoCarro').needsUpdate = true;
    }
  }
  adesivos?.vestir(todas);
}

/** A pintura da equipe, para quando o carro só ganha adesivos. */
const SEM_TINTA: Tinta = {
  id: 'oficial',
  equipe: '*',
  modelo: 'fw48',
  nome: { pt: 'Oficial', en: 'Official' },
  corrida: { pt: '', en: '' },
  data: '2026-01-01',
  historia: { pt: '', en: '' },
  cores: [],
  acento: '#ffffff',
  amostra: [],
};

/**
 * Troca os materiais de uma cópia do carro pelos pintados. As cópias são de
 * modelo.ts: a malha é compartilhada, e só o material da cópia muda.
 */
export function aplicarTinta(raiz: Object3D, tinta?: Tinta | null, adesivos?: Adesivos | null) {
  const qual = tinta ?? SEM_TINTA;
  const malhas: Mesh[] = [];
  raiz.traverse((objeto) => {
    if (!(objeto instanceof Mesh)) {
      return;
    }
    const antes = objeto.material as Material | Material[];
    const materiais = Array.isArray(antes) ? antes : [antes];
    if (
      (adesivos?.semOriginais || qual.lisa) &&
      materiais.every((material) => ['logos', 'numero'].includes(papelDo(material) ?? ''))
    ) {
      objeto.visible = false;
      return;
    }
    const depois = materiais.map((material) => pintado(material, qual, adesivos ?? undefined));
    if (depois.every((material, i) => material === materiais[i])) {
      return;
    }
    objeto.material = Array.isArray(antes) ? depois : (depois[0] ?? antes);
    if (!materiais.every((material) => papelDo(material) === 'rodas')) {
      objeto.geometry = malhaComLugar(objeto, raiz);
      malhas.push(objeto);
    }
  });
  medirPintados(malhas, qual, adesivos);
}
