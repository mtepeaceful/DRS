// O perfil visual de um circuito: tudo o que muda a cara de uma pista no 3D (superfície, céu,
// luz, ar, partículas e lente) num lugar só, em números e cores. Aqui ficam só os tipos: não
// importa three nem toca na cena, então serve para testes e para qualquer módulo.
import type { DadosDoCenario, HoraDaCorrida } from '../../ao-vivo/cenario';

/** Em que condição a corrida começa: é daqui que saem os valores de fábrica. */
export interface Condicao {
  /** O id do circuito (spa, monaco…). */
  id: string;
  hora: HoraDaCorrida;
  /** Se a corrida já começa com chuva. */
  chuva: boolean;
  /** O tipo de lugar (floresta, rua, deserto…), do cenário do 2D. */
  marca: DadosDoCenario['marca'];
  /** Céu e texturas de foto (Alto e Ultra). */
  fotos: boolean;
}

export type CeuDeFoto = 'sol' | 'nublado' | 'entardecer' | 'tempestade' | 'noite';
export type Acerto =
  | 'neutro'
  | 'transmissao'
  | 'nublado'
  | 'dourado'
  | 'tempestade'
  | 'noite'
  | 'cinema'
  | 'preto-e-branco';

/** Asfalto, água na pista e pintura (dono: materiais). */
export interface PerfilDaSuperficie {
  /**
   * Quanto da luz o asfalto seco devolve (0 a 1). Recapeado há pouco ~0,06; gasto de sol e
   * de uso ~0,09.
   */
  refletancia: number;
  /** O contraste do grão do asfalto (0 = liso, 1 = o da foto). */
  grao: number;
  /** Quanto sobra do brilho do sol raspando no asfalto seco (1 = inteiro). */
  brilhoDoSol: number;
  /** O mesmo com a pista molhada: à noite são os refletores, que virariam um espelho branco. */
  brilhoMolhado: number;
  /** Quanto o asfalto espelha o céu: seco, e o que a pista molhada soma. */
  reflexoSeco: number;
  reflexoMolhado: number;
  /** Quanto a pista molhada escurece (0 a 1) e a aspereza dela (0 = espelho). */
  escurecerMolhado: number;
  asperezaMolhada: number;
  pocas: {
    /** O corte do ruído em que a poça começa e em que está cheia: menor = mais poças. */
    comeca: number;
    cheia: number;
    aspereza: number;
    escurecer: number;
  };
  /** Força (0 a 1) da borracha na linha do carro e das marcas de freada. */
  borracha: number;
  freadas: number;
  /** Remendos de recapeamento: o contraste deles e quanto da pista cobrem (0 a 1). */
  remendos: number;
  areaDeRemendos: number;
  trincas: number;
  /** Bolinhas de borracha fora da linha do carro (0 a 1). */
  pedacosDeBorracha: number;
  /** Poeira ou areia nas beiradas da pista e nos escapes (0 a 1), e a cor dela. */
  poeira: number;
  corDaPoeira: string;
  /** A pintura da área de escape (faixa verde depois da zebra). */
  corDaFaixaDeEscape: string;
  /** As duas cores das faixas pintadas no escape de asfalto. */
  coresDoEscape: readonly [string, string];
}

/** Céu, sol, luz do céu, reflexos e ar (dono: atmosfera). */
export interface PerfilDaAtmosfera {
  /** O céu de foto do começo da corrida e o que entra quando a tempestade chega. */
  ceu: CeuDeFoto;
  ceuDaChuva: CeuDeFoto;
  /**
   * Gira o céu de foto (e o sol dele) em volta da pista, em graus: muda de que lado vem a luz
   * na reta e nas curvas. No céu gerado quem manda é `sol.azimute`.
   */
  giroDoCeu: number;
  /** Onde o sol fica no céu gerado (graus); no céu de foto quem manda é a foto. */
  sol: { elevacao: number; azimute: number };
  nuvens: { cobertura: number; densidade: number; altura: number; inicio: number };
  /** O ar do céu gerado (three/Sky). */
  ar: { turbidez: number; rayleigh: number; mie: number };
  nevoa: {
    densidade: number;
    densidadeNaChuva: number;
    /** A cor do horizonte no céu gerado; no de foto vem da foto. */
    cor: string;
    corNaChuva: string;
    /** Pinta o ar por cima da cor do horizonte (branco = igual): poeira, maresia, poluição. */
    tom: string;
    /** Névoa mais grossa perto do chão. */
    baixa: number;
    /** O sol clareando o ar na direção dele. */
    corDoSol: string;
    forcaDoSol: number;
  };
  /** Reflexos do céu gerado (no de foto vem da escala da foto). */
  reflexos: number;
  /** Multiplicam a luz de fábrica: 1 = igual. É por aqui que se acerta uma pista. */
  ajuste: { sol: number; ceu: number; reflexos: number; exposicao: number };
  /**
   * Com a tempestade fechada (na largada ou chegando no meio): multiplicam o sol e a luz do céu
   * de chuva. `brilho` é o do próprio céu, que é uma foto de dia: à noite ele apaga.
   */
  tempestade: { sol: number; ceu: number; brilho: number };
}

/** Pós-processamento e partículas (dono: efeitos). */
export interface PerfilDosEfeitos {
  /** O acerto de cor do começo e o que entra com a tempestade. */
  acerto: Acerto;
  acertoDaChuva: Acerto;
  brilho: { ligado: boolean; forca: number; raio: number; limiar: number };
  /** Raios de sol na lente (0 = desligado). */
  raiosDeSol: number;
  /** Multiplicam as partículas de fábrica: 1 = igual, 0 = nada. */
  spray: number;
  pingos: number;
  poeira: number;
  gotasNaLente: number;
  /** A poeira fina que os carros levantam da pista seca (0 = nada; deserto ~1). */
  poeiraNoRastro: number;
  /** A luz de chuva dos carros espelhada no asfalto molhado (1 = de fábrica). */
  reflexoDasLuzes: number;
}

export interface PerfilVisual {
  superficie: PerfilDaSuperficie;
  atmosfera: PerfilDaAtmosfera;
  efeitos: PerfilDosEfeitos;
}

type Parcial<T> = {
  [K in keyof T]?: T[K] extends object ? Parcial<T[K]> : T[K];
};
/**
 * O acerto de um circuito por cima dos valores de fábrica: só o que muda. `chuva`, `noite` e
 * `entardecer` valem só naquela condição e ganham do resto.
 */
export type Ajuste<T> = Parcial<T> & {
  chuva?: Parcial<T>;
  noite?: Parcial<T>;
  entardecer?: Parcial<T>;
};
export type AjustesPorCircuito<T> = Readonly<Record<string, Ajuste<T>>>;
