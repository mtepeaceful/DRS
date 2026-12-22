import type { CorridaContadaDTO } from '@drs/contracts';

/** Uma mensagem da direção de prova, como ela saiu na transmissão. */
export interface MensagemDaProva {
  instante: Date;
  volta: number | null;
  categoria: string;
  bandeira: string | null;
  numero: number | null;
  texto: string;
}

export interface CorridaBruta {
  resultado: {
    numero: number;
    posicao: number | null;
    voltas: number;
    situacao: CorridaContadaDTO['pilotos'][number]['situacao'];
  }[];
  pilotos: { numero: number; nome: string; sigla: string; equipe: string; cor: string }[];
  stints: {
    numero: number;
    ordem: number;
    composto: string;
    de: number;
    ate: number;
    idade: number;
  }[];
  paradas: { numero: number; volta: number; parado: number | null; noPitLane: number | null }[];
  mensagens: MensagemDaProva[];
  clima: {
    ar: number;
    pista: number;
    umidade: number;
    vento: number;
    chovendo: boolean;
  }[];
  voltas: {
    numero: number;
    volta: number;
    setores: [number | null, number | null, number | null];
    /** Velocidade no radar, em km/h. */
    velocidade: number | null;
  }[];
}

export interface FonteDaCorridaContada {
  /** A corrida disputada perto dessa data; null se a fonte não tiver. */
  buscar(ano: number, data: Date): Promise<CorridaBruta | null>;
}
