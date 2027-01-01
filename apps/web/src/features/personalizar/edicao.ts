import {
  type AcertoDoCarro,
  type DecalqueDTO,
  type DecalquesDTO,
  MAXIMO_DE_DECALQUES,
  semDecalques,
} from '@drs/contracts';

/**
 * O que a pessoa faz na tela de pintura e adesivos, com desfazer e refazer. Só
 * conta pura, para usar com useReducer: a tela e o 3D ficam de fora.
 *
 * Arrastar manda dezenas de mudanças por segundo. As seguidas do mesmo gesto
 * (`gesto`) contam como uma só, e o desfazer volta para antes dele.
 */

/** Tudo o que a pessoa muda no carro: visual, peças, volante, acerto e nome. */
export interface Visual {
  nome: string;
  /** As peças de desempenho (e, no god mode, os números postos à mão). */
  pecas: Record<string, string>;
  /** O volante de outra equipe (null: o da própria). */
  volante: string | null;
  /** O acerto para a corrida (null: os engenheiros acertam). */
  acerto: AcertoDoCarro | null;
  pintura: string | null;
  /** O nome que a pessoa deu para a pintura dela (null: ainda sem nome). */
  nomeDaPintura: string | null;
  decalques: DecalquesDTO;
  /** Texto de kitParaTexto (null: tudo de fábrica). */
  kit: string | null;
  /** O capacete dos baús (null: o do piloto do carro). */
  capacete: string | null;
  /** Macacão, luvas e cintos (texto de trajeParaTexto; null: o de sempre). */
  traje: string | null;
}

export interface EdicaoDoVisual {
  agora: Visual;
  /** A camada escolhida, ou null. */
  escolhida: number | null;
  passado: readonly Visual[];
  futuro: readonly Visual[];
  gesto: string | null;
}

export type AcaoNoVisual =
  | { tipo: 'pintar'; pintura: string | null; gesto?: string }
  | { tipo: 'nomear'; nome: string | null }
  | {
      tipo: 'colar';
      arte: string;
      onde: Pick<DecalqueDTO, 'ponto' | 'normal'> & Partial<Pick<DecalqueDTO, 'tamanho'>>;
    }
  | { tipo: 'mexer'; mudanca: Partial<DecalqueDTO>; gesto?: string }
  | { tipo: 'escolher'; camada: number | null }
  | { tipo: 'mover'; de: number; para: number }
  | { tipo: 'apagar' }
  | { tipo: 'carro-limpo'; ligado: boolean }
  | { tipo: 'montar'; kit: string | null }
  | { tipo: 'capacete'; capacete: string | null }
  | { tipo: 'traje'; traje: string | null }
  | { tipo: 'nomear-carro'; nome: string }
  | { tipo: 'equipar'; pecas: Record<string, string> }
  | { tipo: 'volante'; volante: string | null }
  | { tipo: 'acerto'; acerto: AcertoDoCarro | null }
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
export const MEIO_DO_CARRO = 0.12;

export function comecarEdicao(
  visual: {
    nome?: string | undefined;
    pecas?: Record<string, string> | undefined;
    volante?: string | null | undefined;
    acerto?: AcertoDoCarro | null | undefined;
    pintura?: string | null;
    nomeDaPintura?: string | null | undefined;
    decalques?: DecalquesDTO | null | undefined;
    kit?: string | null | undefined;
    capacete?: string | null | undefined;
    traje?: string | null | undefined;
  } = {},
): EdicaoDoVisual {
  return {
    agora: {
      nome: visual.nome ?? '',
      pecas: visual.pecas ?? {},
      volante: visual.volante ?? null,
      acerto: visual.acerto ?? null,
      pintura: visual.pintura ?? null,
      nomeDaPintura: visual.nomeDaPintura ?? null,
      decalques: visual.decalques ?? semDecalques(),
      kit: visual.kit ?? null,
      capacete: visual.capacete ?? null,
      traje: visual.traje ?? null,
    },
    escolhida: null,
    passado: [],
    futuro: [],
    gesto: null,
  };
}

export function editarVisual(edicao: EdicaoDoVisual, acao: AcaoNoVisual): EdicaoDoVisual {
  const { agora, escolhida, passado, futuro } = edicao;
  const { decalques } = agora;
  const { camadas } = decalques;

  const guardar = (
    mudanca: Partial<Visual>,
    nova: number | null,
    gesto: string | null = null,
  ): EdicaoDoVisual => ({
    agora: { ...agora, ...mudanca },
    escolhida: nova,
    // O mesmo gesto continua: o passado já tem como estava antes dele.
    passado:
      gesto !== null && gesto === edicao.gesto ? passado : [...passado, agora].slice(-PASSOS),
    futuro: [],
    gesto,
  });

  const colar = (novas: DecalqueDTO[]): Partial<Visual> => ({
    decalques: { ...decalques, camadas: novas },
  });

  switch (acao.tipo) {
    case 'pintar':
      if (acao.pintura === agora.pintura) return edicao;
      return guardar({ pintura: acao.pintura }, escolhida, acao.gesto ?? null);
    case 'nomear':
      // Digitar o nome inteiro conta como uma mudança só.
      return acao.nome === agora.nomeDaPintura
        ? edicao
        : guardar({ nomeDaPintura: acao.nome }, escolhida, 'nome-da-pintura');
    case 'colar': {
      if (camadas.length >= MAXIMO_DE_DECALQUES) return edicao;
      const nova: DecalqueDTO = {
        arte: acao.arte,
        ...AO_COLAR,
        ...acao.onde,
        espelhado: Math.abs(acao.onde.ponto[2]) > MEIO_DO_CARRO,
      };
      return guardar(colar([...camadas, nova]), camadas.length);
    }
    case 'mexer': {
      if (escolhida === null || !camadas[escolhida]) return edicao;
      return guardar(
        colar(
          camadas.map((camada, i) => (i === escolhida ? { ...camada, ...acao.mudanca } : camada)),
        ),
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
        colar([...resto.slice(0, acao.para), saiu, ...resto.slice(acao.para)]),
        acao.para,
      );
    }
    case 'apagar':
      if (escolhida === null || !camadas[escolhida]) return edicao;
      return guardar(colar(camadas.filter((_, i) => i !== escolhida)), null);
    case 'carro-limpo':
      return guardar({ decalques: { ...decalques, semOriginais: acao.ligado } }, escolhida);
    case 'nomear-carro':
      return acao.nome === agora.nome ? edicao : guardar({ nome: acao.nome }, escolhida);
    case 'equipar':
      return guardar({ pecas: acao.pecas }, escolhida);
    case 'volante':
      return acao.volante === agora.volante
        ? edicao
        : guardar({ volante: acao.volante }, escolhida);
    case 'acerto':
      // Arrastar a barra do acerto manda várias mudanças: contam como uma.
      return guardar({ acerto: acao.acerto }, escolhida, 'acerto');
    case 'montar':
      return acao.kit === agora.kit ? edicao : guardar({ kit: acao.kit }, escolhida);
    case 'capacete':
      return acao.capacete === agora.capacete
        ? edicao
        : guardar({ capacete: acao.capacete }, escolhida);
    case 'traje':
      return acao.traje === agora.traje ? edicao : guardar({ traje: acao.traje }, escolhida);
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
