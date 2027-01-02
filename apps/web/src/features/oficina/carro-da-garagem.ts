import {
  ANO_PADRAO,
  type Atributo,
  ATRIBUTOS_DA_PROGRESSAO,
  atributosComEvolucoes,
  carroEscalado,
  type CarroMontadoDTO,
  type CarteiraDTO,
  chaveDaPeca,
  ehCarroDeBau,
  type IdDaCategoria,
  type InventarioDTO,
  notaGeral,
  oficinaDe,
  pecaGratis,
  pedidoDaMaestria,
  type Rank,
  raridadeDaPeca,
  type Raridade,
} from '@drs/contracts';
import { atributos, categoria, disponibilidade, type Peca } from '../montagem/catalogo';
import { montagemDoCarro, type useMeusCarros } from '../montagem/meus-carros';
import type { Idioma } from '../../shared/i18n/idioma';

/** O carro de quem ainda não guardou nenhum. */
const CARRO_INICIAL: CarroMontadoDTO = {
  versao: 1,
  nome: 'McLaren',
  base: { ano: ANO_PADRAO, equipe: 'mclaren' },
  pecas: {},
  pintura: null,
  volante: null,
};

type CarroLido = NonNullable<ReturnType<typeof montagemDoCarro>>;

export interface CarroDaGaragem {
  vaga: number;
  carro: CarroMontadoDTO;
  lido: CarroLido;
  guardado: boolean;
  /** Ainda não está numa vaga, mas é o que corre: o carro da liga (o Kart da escola). */
  daEscola?: boolean;
}

/**
 * O carro que está em Peças: o escolhido, o exposto no perfil ou o primeiro.
 * Sem nenhum, o que corre na liga da pessoa; na F1, o de teste.
 */
export function carroDaGaragem(
  { vagas, exposto }: Pick<ReturnType<typeof useMeusCarros>, 'vagas' | 'exposto'>,
  escolhida: number | null = null,
  rank?: Rank,
): CarroDaGaragem {
  const vaga =
    escolhida !== null && vagas[escolhida]
      ? escolhida
      : (exposto ?? Math.max(0, vagas.findIndex(Boolean)));
  const carro = vagas[vaga];
  const lido = carro && montagemDoCarro(carro);

  if (carro && lido) return { vaga, carro, lido, guardado: true };

  const daLiga = rank ? carroEscalado({ vagas: [], exposto: null }, rank) : null;
  const inicial = daLiga ?? CARRO_INICIAL;
  return {
    vaga: Math.max(0, vagas.indexOf(null)),
    carro: inicial,
    lido: montagemDoCarro(inicial) as CarroLido,
    guardado: false,
    daEscola: daLiga !== null,
  };
}

export type NumerosDoCarro = Record<Atributo, number> & { nota: number };

function numeros(
  { carro, lido }: CarroDaGaragem,
  montagem: CarroLido['montagem'],
  inventario: InventarioDTO | null,
): NumerosDoCarro {
  const valores = atributosComEvolucoes(
    atributos(lido.equipe, montagem, carro.godMode === true, lido.ajustes),
    montagem,
    inventario,
  );
  const inteiros = Object.fromEntries(
    Object.entries(valores).map(([id, valor]) => [id, Math.round(valor)]),
  ) as Record<Atributo, number>;

  return { ...inteiros, nota: notaGeral(valores) };
}

export interface PecaNaTela {
  chave: string;
  categoria: IdDaCategoria;
  peca: Peca;
  /** Sem a peça: undefined. */
  nivel: number | undefined;
  noCarro: boolean;
  /** A maior raridade que a pessoa tem e a que corre. */
  raridade: Raridade;
  /** O que o próximo nível pede (null sem a peça ou no máximo). */
  pedido: ReturnType<typeof pedidoDaMaestria>;
  /** Tem cartas e créditos para subir agora. */
  podeMelhorar: boolean;
  /** Por que a peça não entra neste carro (null: entra). */
  motivo: string | null;
}

/** As peças de uma categoria, prontas para virar cartas. */
export function pecasDaCategoria(
  idDaCategoria: IdDaCategoria,
  { carro, lido }: CarroDaGaragem,
  carteira: CarteiraDTO | null,
  idioma: Idioma,
): PecaNaTela[] {
  const inventario = carteira?.inventario ?? null;
  const oficina = oficinaDe(inventario);

  return categoria(idDaCategoria)
    .pecas.filter((peca) => !pecaGratis(peca))
    .map((peca) => {
      const chave = chaveDaPeca(idDaCategoria, peca.id);
      const pedido = inventario ? pedidoDaMaestria(inventario, chave) : null;
      const livre =
        carro.godMode || carteira?.godMode || ehCarroDeBau(carro.carro)
          ? ({ liberada: true } as const)
          : disponibilidade(lido.equipe, peca, idioma);
      return {
        chave,
        categoria: idDaCategoria,
        peca,
        nivel: inventario?.pecas[chave],
        noCarro: lido.montagem[idDaCategoria] === peca.id,
        raridade: raridadeDaPeca(oficina, chave),
        pedido,
        podeMelhorar:
          pedido !== null &&
          (carteira?.godMode === true ||
            (pedido.faltam === 0 && (carteira?.creditos ?? 0) >= pedido.creditos)),
        motivo: livre.liberada ? null : livre.motivo,
      };
    });
}

/** Os números de hoje e os de depois da peça escolhida (no carro, ou um nível acima). */
export function comparar(
  garagem: CarroDaGaragem,
  escolhida: PecaNaTela | undefined,
  inventario: InventarioDTO | null,
) {
  const atuais = numeros(garagem, garagem.lido.montagem, inventario);
  if (!escolhida) return { atuais, depois: atuais };

  const { chave, categoria: id, peca, nivel, noCarro } = escolhida;
  const doNivel = nivel === undefined ? 1 : noCarro && escolhida.pedido ? nivel + 1 : nivel;
  const base = inventario ?? { pecas: {}, bases: [] };

  return {
    atuais,
    depois: numeros(
      garagem,
      { ...garagem.lido.montagem, [id]: peca.id },
      { ...base, pecas: { ...base.pecas, [chave]: doNivel } },
    ),
  };
}

/** Quanto muda cada atributo que aparece na tela, do maior ganho para a maior perda. */
export function mudancas(atuais: NumerosDoCarro, depois: NumerosDoCarro) {
  return ATRIBUTOS_DA_PROGRESSAO.map((id) => ({ id, valor: depois[id] - atuais[id] }))
    .filter(({ valor }) => valor !== 0)
    .sort((a, b) => b.valor - a.valor);
}

/** O carro com a peça posta (ou com a de série, para tirar). */
export function comAPeca(carro: CarroMontadoDTO, id: IdDaCategoria, peca: string | null) {
  const pecas = Object.fromEntries(Object.entries(carro.pecas).filter(([chave]) => chave !== id));
  return { ...carro, pecas: peca === null ? pecas : { ...pecas, [id]: peca } };
}
