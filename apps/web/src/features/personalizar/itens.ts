import {
  ACABAMENTOS_DA_SUA_PINTURA,
  ancoraDe,
  type Colecao,
  COSMETICOS,
  cosmeticoPorId,
  type DecalqueDTO,
  type Raridade,
  RARIDADES,
  type SlotDeDecalque,
  temCosmetico,
  type VehicleSpec,
  VEICULOS,
} from '@drs/contracts';
import type { Idioma } from '../../shared/i18n/idioma';
import { cosmeticoNaTela } from '../oficina/cosmeticos';

/** Um cosmético pronto para virar carta. */
export interface ItemNaTela {
  /** O id do cosmético: `classe:nome`. */
  id: string;
  /** O nome depois dos dois-pontos. */
  chave: string;
  nome: string;
  raridade: Raridade;
  gratis: boolean;
  tem: boolean;
  /** Não sai em baú: chega com o nível do VIP. */
  vip: boolean;
}

function itemNaTela(
  id: string,
  colecao: Colecao | null,
  tudo: boolean,
  idioma: Idioma,
): ItemNaTela {
  const item = cosmeticoPorId(id);
  return {
    id,
    chave: id.slice(id.indexOf(':') + 1),
    nome: cosmeticoNaTela(id, idioma).nome,
    raridade: item?.raridade ?? 'comum',
    gratis: item?.gratis === true,
    tem: tudo || temCosmetico(colecao, id),
    vip: item?.vip === true,
  };
}

/** Primeiro o que a pessoa tem; depois, do mais comum ao mais raro. */
function porPosse(a: ItemNaTela, b: ItemNaTela) {
  return (
    Number(b.tem) - Number(a.tem) || RARIDADES.indexOf(a.raridade) - RARIDADES.indexOf(b.raridade)
  );
}

/** Todos os itens de aparência, separados por onde aparecem na tela. */
export function itensDaTela(colecao: Colecao | null, tudo: boolean, idioma: Idioma) {
  const lista = COSMETICOS.map(({ id }) => itemNaTela(id, colecao, tudo, idioma));
  const da = (classe: string) => lista.filter(({ id }) => id.startsWith(`${classe}:`));
  const deBau = lista.filter(({ gratis }) => !gratis);

  return {
    brilhos: ACABAMENTOS_DA_SUA_PINTURA.map((nome) =>
      itemNaTela(`acabamento:${nome}`, colecao, tudo, idioma),
    ).sort((a, b) => Number(b.gratis) - Number(a.gratis)),
    pinturas: da('pintura').sort(porPosse),
    adesivos: da('decalque').sort(porPosse),
    capacetes: da('capacete').sort(porPosse),
    traje: {
      macacao: da('macacao').sort(porPosse),
      luva: da('luva').sort(porPosse),
      cinto: da('cinto').sort(porPosse),
    },
    colecao: [...deBau].sort(porPosse),
    ganhos: deBau.filter(({ tem }) => tem).length,
  };
}

/** Os lugares prontos do carro, na ordem em que os adesivos novos chegam. */
const LUGARES: readonly SlotDeDecalque[] = [
  'sidepod',
  'engine_cover',
  'nose',
  'front_panel',
  'rear_bumper',
  'rear_wing',
  'front_wing',
];
/** Mais perto que isto (em metros), o lugar já está ocupado. */
const PERTO = 0.3;
/** O maior lado de um adesivo ao chegar, em metros. */
const TAMANHO_AO_CHEGAR = 0.6;

/** Onde o próximo adesivo chega: o primeiro lugar pronto ainda livre. */
export function lugarLivre(
  camadas: readonly DecalqueDTO[],
  spec: VehicleSpec = VEICULOS['f1-2026'],
): Pick<DecalqueDTO, 'ponto' | 'normal' | 'tamanho'> {
  const lugares = LUGARES.flatMap((slot) => ancoraDe(spec, slot) ?? []);
  const livre =
    lugares.find(({ ponto: [x, y, z] }) =>
      camadas.every(
        ({ ponto: [cx, cy, cz] }) => Math.hypot(cx - x, cy - y, Math.abs(cz) - Math.abs(z)) > PERTO,
      ),
    ) ?? lugares[0];
  if (!livre) return { ponto: [0, 0.5, 0.5], normal: [0, 0, 1], tamanho: TAMANHO_AO_CHEGAR };

  return {
    ponto: [...livre.ponto],
    normal: [...livre.normal],
    tamanho: Math.min(TAMANHO_AO_CHEGAR, livre.tamanhoMaximo),
  };
}
