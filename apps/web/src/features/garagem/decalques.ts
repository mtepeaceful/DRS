import {
  type DecalqueDTO,
  type DecalquesDTO,
  MAXIMO_DE_DECALQUES,
  semDecalques,
} from '@drs/contracts';
import { CanvasTexture, Color, NoColorSpace, Vector4 } from 'three';
import { arteDoDecalque, LARGURA_DA_ARTE } from './arte-dos-decalques';
import { ANISOTROPIA } from './materiais';
import { doOutroLado, type Linha, projetar } from './projecao';
import { ACABAMENTOS } from './tintas';

/**
 * Os adesivos de um carro, prontos para o shader de tinta.ts. Os desenhos vão
 * todos para uma textura só, e o lugar de cada um para uma lista de números.
 * Arrastar, girar ou mudar o tamanho troca só os números: não refaz malha,
 * material nem textura, e o carro acompanha o dedo.
 */

const COLUNAS = 2;
const LINHAS = MAXIMO_DE_DECALQUES / COLUNAS;
/** A folga em volta do desenho evita que um vaze no vizinho visto de longe. */
const FOLGA = 12;
const LARGURA = LARGURA_DA_ARTE + FOLGA * 2;
const ALTURA = 512;
const DESENHO = ALTURA - FOLGA * 2;

/** Cada camada ocupa dois lugares: o lado em que está e o outro (espelhado). */
const LADOS = 2;
const LUGARES = MAXIMO_DE_DECALQUES * LADOS;

const vetores = (quantos: number) => Array.from({ length: quantos }, () => new Vector4());

export interface Adesivos {
  /** Os números e a textura que os materiais do carro leem. */
  uniformes: Record<string, { value: unknown }> & { uAdesivosNoCarroLiso: { value: number } };
  id: string;
  semOriginais: boolean;
  /**
   * Passa a mostrar estes adesivos. A promessa termina quando um desenho novo
   * acabou de chegar (true) ou na hora, se não faltava nada (false).
   */
  atualizar: (decalques: DecalquesDTO) => Promise<boolean>;
  liberar: () => void;
}

let criados = 0;

export function criarAdesivos(inicial: DecalquesDTO = semDecalques()): Adesivos {
  const tela = document.createElement('canvas');
  tela.width = LARGURA * COLUNAS;
  tela.height = ALTURA * LINHAS;
  const contexto = tela.getContext('2d');

  // A cor é lida sem conversão e com o alfa já multiplicado: a borda do
  // adesivo fica lisa, sem o fio preto do fundo transparente. O shader converte.
  const textura = new CanvasTexture(tela);
  textura.colorSpace = NoColorSpace;
  textura.premultiplyAlpha = true;
  textura.anisotropy = ANISOTROPIA;

  const direita = vetores(LUGARES);
  const cima = vetores(LUGARES);
  const fora = vetores(LUGARES);
  const caixas = vetores(MAXIMO_DE_DECALQUES);
  const cores = vetores(MAXIMO_DE_DECALQUES);
  const acabamentos = vetores(MAXIMO_DE_DECALQUES);

  const adesivos: Adesivos = {
    id: `adesivos-${++criados}`,
    semOriginais: inicial.semOriginais,
    uniformes: {
      uAdesivos: { value: textura },
      uAdesivosNoCarroLiso: { value: inicial.semOriginais ? 1 : 0 },
      uAdesivoDireita: { value: direita },
      uAdesivoCima: { value: cima },
      uAdesivoFora: { value: fora },
      uAdesivoCaixa: { value: caixas },
      uAdesivoCor: { value: cores },
      uAdesivoAcabamento: { value: acabamentos },
    },
    atualizar,
    liberar: () => textura.dispose(),
  };

  /** Que desenho está em cada quadrado da textura, e a proporção dele. */
  const quadrados: ({ arte: string; proporcao: number } | null)[] = Array.from(
    { length: MAXIMO_DE_DECALQUES },
    () => null,
  );
  let vez = 0;

  /** Reaproveita o quadrado de uma arte que já está na textura. */
  function quadradoDa(arte: string) {
    return quadrados.findIndex((quadrado) => quadrado?.arte === arte);
  }

  async function desenhar(arte: string, emUso: ReadonlySet<string>) {
    const imagem = await arteDoDecalque(arte);
    if (quadradoDa(arte) !== -1) return;
    const livre = quadrados.findIndex((quadrado) => !quadrado || !emUso.has(quadrado.arte));
    if (livre === -1 || !contexto) return;

    const escala = Math.min(LARGURA_DA_ARTE / imagem.width, DESENHO / imagem.height);
    const [largura, altura] = [imagem.width * escala, imagem.height * escala];
    const x = (livre % COLUNAS) * LARGURA;
    const y = Math.floor(livre / COLUNAS) * ALTURA;
    contexto.clearRect(x, y, LARGURA, ALTURA);
    contexto.imageSmoothingQuality = 'high';
    contexto.drawImage(
      imagem,
      x + (LARGURA - largura) / 2,
      y + (ALTURA - altura) / 2,
      largura,
      altura,
    );
    quadrados[livre] = { arte, proporcao: imagem.width / imagem.height };
    textura.needsUpdate = true;
  }

  function apagar(indice: number) {
    for (let lado = 0; lado < LADOS; lado += 1) {
      fora[indice * LADOS + lado]?.set(0, 0, 0, 9);
    }
  }

  function posicionar(indice: number, decalque: DecalqueDTO) {
    const onde = quadradoDa(decalque.arte);
    const quadrado = quadrados[onde];
    apagar(indice);
    if (!quadrado) return;

    const { proporcao } = quadrado;
    const por = (vetor: Vector4 | undefined, linha: Linha) => vetor?.set(...linha);
    const lados = decalque.espelhado ? [decalque, doOutroLado(decalque)] : [decalque];
    lados.forEach((lado, i) => {
      const projecao = projetar(lado, proporcao);
      por(direita[indice * LADOS + i], projecao.direita);
      por(cima[indice * LADOS + i], projecao.cima);
      por(fora[indice * LADOS + i], projecao.fora);
    });

    // O pedaço da textura, com o v de baixo para cima.
    const escala = Math.min(LARGURA_DA_ARTE, DESENHO * proporcao);
    const largura = escala / tela.width;
    const altura = escala / proporcao / tela.height;
    const centroX = ((onde % COLUNAS) + 0.5) / COLUNAS;
    const centroY = 1 - (Math.floor(onde / COLUNAS) + 0.5) / LINHAS;
    caixas[indice]?.set(centroX, centroY, largura, altura);

    const cor = new Color(decalque.cor ?? '#ffffff');
    cores[indice]?.set(cor.r, cor.g, cor.b, decalque.opacidade);
    const acabamento =
      decalque.acabamento && decalque.acabamento !== 'padrao'
        ? ACABAMENTOS[decalque.acabamento]
        : null;
    acabamentos[indice]?.set(
      acabamento?.metal ?? -1,
      acabamento?.aspereza ?? 0,
      acabamento?.verniz ?? 0,
      decalque.cor ? 1 : 0,
    );
  }

  async function atualizar({ camadas, semOriginais }: DecalquesDTO) {
    adesivos.semOriginais = semOriginais;
    adesivos.uniformes.uAdesivosNoCarroLiso.value = semOriginais ? 1 : 0;
    const minha = ++vez;
    const mostrar = () => {
      for (let i = 0; i < MAXIMO_DE_DECALQUES; i += 1) {
        const camada = camadas[i];
        if (camada) posicionar(i, camada);
        else apagar(i);
      }
    };
    mostrar();

    const emUso = new Set(camadas.map(({ arte }) => arte));
    const faltam = [...emUso].filter((arte) => quadradoDa(arte) === -1);
    if (faltam.length === 0) return false;

    // Um desenho que não chegou não segura os outros.
    await Promise.allSettled(faltam.map((arte) => desenhar(arte, emUso)));
    if (minha !== vez) return false;
    mostrar();
    return true;
  }

  void atualizar(inicial);
  return adesivos;
}

/** O trecho do shader que cola os adesivos em `diffuseColor`. */
export const CABECALHO_DOS_ADESIVOS = /* glsl */ `
uniform sampler2D uAdesivos;
uniform vec4 uAdesivoDireita[${LUGARES}];
uniform vec4 uAdesivoCima[${LUGARES}];
uniform vec4 uAdesivoFora[${LUGARES}];
uniform vec4 uAdesivoCaixa[${MAXIMO_DE_DECALQUES}];
uniform vec4 uAdesivoCor[${MAXIMO_DE_DECALQUES}];
uniform vec4 uAdesivoAcabamento[${MAXIMO_DE_DECALQUES}];
/** Metal, aspereza, verniz e o quanto o acabamento do adesivo vale aqui. */
vec4 adesivoAcabamento = vec4(0.0);

vec3 colarAdesivos(vec3 base) {
  vec3 cor = base;
  vec3 normal = normalize(vTintaNormal);
  vec4 aqui = vec4(vTintaCarro, 1.0);
  vec3 passoX = dFdx(vTintaCarro);
  vec3 passoY = dFdy(vTintaCarro);
  for (int i = 0; i < ${LUGARES}; i++) {
    vec4 fora = uAdesivoFora[i];
    if (abs(dot(fora, aqui)) > 0.5) continue;
    vec2 lugar = vec2(dot(uAdesivoDireita[i], aqui), dot(uAdesivoCima[i], aqui));
    if (max(abs(lugar.x), abs(lugar.y)) > 0.5) continue;
    // Onde a carroceria vira de lado o desenho esticaria: ali ele acaba.
    float deFrente = smoothstep(0.34, 0.46, dot(normal, normalize(fora.xyz)));
    if (deFrente <= 0.0) continue;
    int camada = i / ${LADOS};
    vec4 caixa = uAdesivoCaixa[camada];
    // O passo é calculado antes do desvio: sem isso a borda do adesivo pisca.
    vec2 emX = vec2(dot(uAdesivoDireita[i].xyz, passoX), dot(uAdesivoCima[i].xyz, passoX));
    vec2 emY = vec2(dot(uAdesivoDireita[i].xyz, passoY), dot(uAdesivoCima[i].xyz, passoY));
    vec4 desenho = textureGrad(uAdesivos, caixa.xy + lugar * caixa.zw, emX * caixa.zw, emY * caixa.zw);
    if (desenho.a < 0.004) continue;
    vec4 pedida = uAdesivoCor[camada];
    vec4 acabamento = uAdesivoAcabamento[camada];
    vec3 tinta = acabamento.w > 0.5
      ? pedida.rgb
      : sRGBTransferEOTF(vec4(desenho.rgb / desenho.a, 1.0)).rgb;
    float quanto = desenho.a * pedida.a * deFrente;
    cor = mix(cor, tinta, quanto);
    adesivoAcabamento = mix(
      adesivoAcabamento,
      vec4(max(acabamento.xyz, 0.0), acabamento.x < 0.0 ? 0.0 : 1.0),
      quanto
    );
  }
  return cor;
}`;
