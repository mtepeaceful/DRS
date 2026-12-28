import {
  type DecalqueDTO,
  type DecalquesDTO,
  MAXIMO_DE_DECALQUES,
  semDecalques,
} from '@drs/contracts';

/**
 * O que a pessoa faz com os adesivos na garagem, com desfazer e refazer. Só
 * conta pura, para usar com useReducer: a tela e o 3D ficam de fora.
 *
 * Arrastar manda dezenas de mudanças por segundo. As seguidas do mesmo gesto
 * (`gesto`) contam como uma só, e o desfazer volta para antes dele.
 */

export interface EdicaoDosAdesivos {
  agora: DecalquesDTO;
  /** A camada escolhida, ou null. */
  escolhida: number | null;
  passado: readonly DecalquesDTO[];
  futuro: readonly DecalquesDTO[];
  gesto: string | null;
}

export type AcaoNosAdesivos =
  | { tipo: 'colar'; arte: string; onde: Pick<DecalqueDTO, 'ponto' | 'normal'> }
  | { tipo: 'mexer'; mudanca: Partial<Omit<DecalqueDTO, 'arte'>>; gesto?: string }
  | { tipo: 'escolher'; camada: number | null }
  | { tipo: 'mover'; de: number; para: number }
  | { tipo: 'apagar' }
  | { tipo: 'carro-limpo'; ligado: boolean }
  | { tipo: 'desfazer' }
  | { tipo: 'refazer' };

/** Quantos passos dá para desfazer. */
const PASSOS = 40;

/** Como um adesivo chega ao carro: já bom de ver, sem precisar ajustar nada. */
const AO_COLAR = {
  tamanho: 0.6,
  giro: 0,
  opacidade: 1,
  cor: null,
  acabamento: null,
  espelhado: true,
} as const;

/** Perto do meio do carro, os dois lados se sobrepõem: ali não se repete. */
const MEIO = 0.12;

export function comecarEdicao(decalques: DecalquesDTO | undefined): EdicaoDosAdesivos {
  return {
    agora: decalques ?? semDecalques(),
    escolhida: null,
    passado: [],
    futuro: [],
    gesto: null,
  };
}

export function editarAdesivos(
  edicao: EdicaoDosAdesivos,
  acao: AcaoNosAdesivos,
): EdicaoDosAdesivos {
  const { agora, escolhida, passado, futuro } = edicao;
  const { camadas } = agora;

  const guardar = (
    novo: DecalquesDTO,
    nova: number | null,
    gesto: string | null = null,
  ): EdicaoDosAdesivos => ({
    agora: novo,
    escolhida: nova,
    // O mesmo gesto continua: o passado já tem como estava antes dele.
    passado:
      gesto !== null && gesto === edicao.gesto ? passado : [...passado, agora].slice(-PASSOS),
    futuro: [],
    gesto,
  });

  switch (acao.tipo) {
    case 'colar': {
      if (camadas.length >= MAXIMO_DE_DECALQUES) return edicao;
      const nova: DecalqueDTO = {
        arte: acao.arte,
        ...acao.onde,
        ...AO_COLAR,
        espelhado: Math.abs(acao.onde.ponto[2]) > MEIO,
      };
      return guardar({ ...agora, camadas: [...camadas, nova] }, camadas.length);
    }
    case 'mexer': {
      if (escolhida === null || !camadas[escolhida]) return edicao;
      return guardar(
        {
          ...agora,
          camadas: camadas.map((camada, i) =>
            i === escolhida ? { ...camada, ...acao.mudanca } : camada,
          ),
        },
        escolhida,
        acao.gesto ?? null,
      );
    }
    case 'escolher':
      return { ...edicao, escolhida: acao.camada, gesto: null };
    case 'mover': {
      const saiu = camadas[acao.de];
      if (!saiu || acao.para < 0 || acao.para >= camadas.length || acao.de === acao.para) {
        return edicao;
      }
      const resto = camadas.filter((_, i) => i !== acao.de);
      return guardar(
        { ...agora, camadas: [...resto.slice(0, acao.para), saiu, ...resto.slice(acao.para)] },
        acao.para,
      );
    }
    case 'apagar':
      if (escolhida === null || !camadas[escolhida]) return edicao;
      return guardar({ ...agora, camadas: camadas.filter((_, i) => i !== escolhida) }, null);
    case 'carro-limpo':
      return guardar({ ...agora, semOriginais: acao.ligado }, escolhida);
    case 'desfazer': {
      const antes = passado.at(-1);
      if (!antes) return edicao;
      return {
        agora: antes,
        escolhida: null,
        passado: passado.slice(0, -1),
        futuro: [agora, ...futuro],
        gesto: null,
      };
    }
    case 'refazer': {
      const [depois, ...resto] = futuro;
      if (!depois) return edicao;
      return {
        agora: depois,
        escolhida: null,
        passado: [...passado, agora],
        futuro: resto,
        gesto: null,
      };
    }
  }
}
