// 1ª pessoa: o que cada nível de gráfico liga (leve, médio, alto, ultra).
import { NIVEL, q } from './contexto';
import type { NivelDaCorrida } from './nivel-da-corrida';

export interface Qualidade {
  nivel: NivelDaCorrida;
  /** Altura do quadro desenhado (px): 720p, 1080p, 1440p, 4K. */
  alturaAlvo: number;
  /** Maior escala de pixel (tela × escala); a resolução se ajusta sozinha abaixo dela. */
  escalaMaxima: number;
  /** Quadros por segundo que o ajuste automático tenta segurar. */
  fpsAlvo: 30 | 60;
  /** Sombra: tamanho do mapa e raio (m) do quadro dela, puxado para a frente da câmera. */
  mapaDaSombra: number;
  alcanceDaSombra: number;
  /** Lado das texturas do asfalto (px). */
  texturaDoAsfalto: number;
  anisotropia: number;
  msaa: number;
  /** Oclusão de ambiente (sombra de contato em tudo). */
  oclusao: boolean;
  /** Reflexo ao vivo (pista e carros): a cada quantos quadros refaz (0 = só o céu). */
  reflexoAoVivo: number;
  /** Ar com profundidade, raios de sol, calor no ar. */
  atmosfera: boolean;
  /** Rivais na pista e até onde (m) eles aparecem na frente. */
  rivais: number;
  verFrente: number;
  /** Carro completo (o da garagem) para quem chega perto da câmera. */
  completoPerto: boolean;
  /** Refletores de verdade (luzes que acendem a pista e os carros) perto da câmera. */
  luzesDeNoite: number;
  /** Cenário: árvores 3D, público animado, tufos de grama e pedrinhas. */
  arvores3d: boolean;
  publico3d: boolean;
  tufos: number;
  pedrinhas: number;
  /** Efeitos do carro: disco em brasa, faísca, luz de chuva. */
  efeitosDoCarro: boolean;
  /** Céu de foto (HDR), texturas fotográficas e árvores de verdade (arquivos CC0). */
  fotos: boolean;
  /** Paredões de floresta: fileiras de árvores atrás do muro (quantas fileiras). */
  fileirasDeArvores: number;
}

const TABELA: Record<NivelDaCorrida, Qualidade> = {
  leve: {
    nivel: 'leve',
    alturaAlvo: 720,
    escalaMaxima: 0.75,
    fpsAlvo: 30,
    mapaDaSombra: 1024,
    alcanceDaSombra: 22,
    texturaDoAsfalto: 256,
    anisotropia: 4,
    msaa: 0,
    oclusao: false,
    reflexoAoVivo: 0,
    atmosfera: false,
    rivais: 8,
    verFrente: 300,
    completoPerto: false,
    luzesDeNoite: 0,
    arvores3d: false,
    publico3d: false,
    tufos: 0,
    pedrinhas: 0,
    efeitosDoCarro: false,
    fotos: false,
    fileirasDeArvores: 0,
  },
  medio: {
    nivel: 'medio',
    alturaAlvo: 1080,
    escalaMaxima: 1.5,
    fpsAlvo: 60,
    mapaDaSombra: 2048,
    alcanceDaSombra: 45,
    texturaDoAsfalto: 512,
    anisotropia: 16,
    msaa: 4,
    oclusao: false,
    reflexoAoVivo: 0,
    atmosfera: true,
    rivais: 21,
    verFrente: 800,
    completoPerto: false,
    luzesDeNoite: 4,
    arvores3d: true,
    publico3d: true,
    tufos: 6000,
    pedrinhas: 4000,
    efeitosDoCarro: true,
    fotos: false,
    fileirasDeArvores: 2,
  },
  alto: {
    nivel: 'alto',
    alturaAlvo: 1440,
    escalaMaxima: 1.5,
    fpsAlvo: 60,
    mapaDaSombra: 4096,
    alcanceDaSombra: 90,
    texturaDoAsfalto: 1024,
    anisotropia: 16,
    msaa: 4,
    oclusao: false,
    reflexoAoVivo: 0,
    atmosfera: true,
    rivais: 21,
    verFrente: 1200,
    completoPerto: false,
    luzesDeNoite: 6,
    arvores3d: true,
    publico3d: true,
    tufos: 8000,
    pedrinhas: 6000,
    efeitosDoCarro: true,
    fotos: true,
    fileirasDeArvores: 4,
  },
  ultra: {
    nivel: 'ultra',
    alturaAlvo: 2160,
    escalaMaxima: 2,
    fpsAlvo: 60,
    mapaDaSombra: 4096,
    alcanceDaSombra: 140,
    texturaDoAsfalto: 2048,
    anisotropia: 16,
    msaa: 4,
    oclusao: false,
    reflexoAoVivo: 0,
    atmosfera: true,
    rivais: 21,
    verFrente: 1600,
    completoPerto: false,
    luzesDeNoite: 8,
    arvores3d: true,
    publico3d: true,
    tufos: 14000,
    pedrinhas: 10000,
    efeitosDoCarro: true,
    fotos: true,
    fileirasDeArvores: 6,
  },
};

export const QUALIDADE: Qualidade = { ...TABELA[NIVEL] };
// Para testar uma peça de cada vez: ?alcanceDaSombra=22, ?oclusao=0, ?reflexo=0...
for (const chave of Object.keys(QUALIDADE) as (keyof Qualidade)[]) {
  const v = q.get(chave);
  if (v === null || chave === 'nivel') continue;
  const atual = QUALIDADE[chave];
  (QUALIDADE as unknown as Record<string, unknown>)[chave] =
    typeof atual === 'boolean' ? v === '1' : Number(v);
}

/** A meta de quadros: em tela de toque, 30 em qualquer nível (gasta metade e não esquenta). */
export const FPS_ALVO =
  QUALIDADE.fpsAlvo === 30 || matchMedia('(pointer: coarse)').matches ? 30 : QUALIDADE.fpsAlvo;

/** Escala de pixel inicial: a altura alvo do nível, sem passar do teto dele. */
export function escalaInicial(alturaDaTela: number) {
  if (QUALIDADE.nivel === 'medio') return Math.min(devicePixelRatio, QUALIDADE.escalaMaxima);
  if (QUALIDADE.nivel === 'leve') return QUALIDADE.escalaMaxima;
  return Math.max(
    Math.min(devicePixelRatio, 1),
    Math.min(QUALIDADE.escalaMaxima, QUALIDADE.alturaAlvo / Math.max(1, alturaDaTela)),
  );
}
