import { type ClasseDeCosmetico, cosmeticoPorId } from '@drs/contracts';
import type { Idioma } from '../../shared/i18n/idioma';
import { tintaPorId } from '../garagem/tintas';
import { NOMES_DOS_BRILHOS } from '../personalizar/textos';

const CLASSES: Record<Idioma, Record<ClasseDeCosmetico, string>> = {
  pt: {
    pintura: 'Pintura',
    acabamento: 'Brilho',
    decalque: 'Adesivo',
    skin: 'Visual',
    capacete: 'Capacete',
    macacao: 'Macacão',
    luva: 'Luvas',
    cinto: 'Cinto',
  },
  en: {
    pintura: 'Livery',
    acabamento: 'Finish',
    decalque: 'Sticker',
    skin: 'Look',
    capacete: 'Helmet',
    macacao: 'Suit',
    luva: 'Gloves',
    cinto: 'Belt',
  },
};

/** Os nomes que não são marcas: nas marcas, o id já é o nome. */
const NOMES: Record<string, { pt: string; en: string }> = {
  listras: { pt: 'Listras', en: 'Stripes' },
  estrela: { pt: 'Estrela', en: 'Star' },
  drs: { pt: 'DRS', en: 'DRS' },
  xadrez: { pt: 'Quadriculado', en: 'Chequered' },
  raio: { pt: 'Raio', en: 'Lightning' },
  chamas: { pt: 'Chamas', en: 'Flames' },
  coroa: { pt: 'Coroa', en: 'Crown' },
  'faixas-do-capacete': { pt: 'Faixas do Senna', en: 'Senna stripes' },
  bandeirada: { pt: 'Bandeirada', en: 'Checkered flag' },
  neon: { pt: 'Neon', en: 'Neon' },
  camuflado: { pt: 'Camuflado', en: 'Camo' },
  retro: { pt: 'Retrô', en: 'Retro' },
  brasil: { pt: 'Brasil', en: 'Brazil' },
  tubarao: { pt: 'Tubarão', en: 'Shark' },
  circuito: { pt: 'Circuito', en: 'Circuit' },
  caveira: { pt: 'Caveira', en: 'Skull' },
  dragao: { pt: 'Dragão', en: 'Dragon' },
  galaxia: { pt: 'Galáxia', en: 'Galaxy' },
  cromado: { pt: 'Cromado', en: 'Chrome' },
  ouro: { pt: 'Ouro', en: 'Gold' },
  senna: { pt: 'Ayrton Senna', en: 'Ayrton Senna' },
  vermelho: { pt: 'Vermelho', en: 'Red' },
  vermelha: { pt: 'Vermelhas', en: 'Red' },
  azul: { pt: 'Azul', en: 'Blue' },
  amarelo: { pt: 'Amarelo', en: 'Yellow' },
  branca: { pt: 'Brancas', en: 'White' },
  noturno: { pt: 'Noturno', en: 'Night' },
  artico: { pt: 'Ártico', en: 'Arctic' },
  'por-do-sol': { pt: 'Pôr do sol', en: 'Sunset' },
  carbono: { pt: 'Carbono', en: 'Carbon' },
  att: { pt: 'AT&T', en: 'AT&T' },
  okx: { pt: 'OKX', en: 'OKX' },
  vip: { pt: 'VIP', en: 'VIP' },
};

/** O nome e a classe de um cosmético que saiu do baú. */
export function cosmeticoNaTela(id: string, idioma: Idioma) {
  const nome = id.slice(id.indexOf(':') + 1);
  const classe = cosmeticoPorId(id)?.classe ?? 'pintura';
  const tinta = classe === 'pintura' ? tintaPorId(nome) : null;
  const brilho =
    classe === 'acabamento'
      ? (NOMES_DOS_BRILHOS[idioma] as Partial<Record<string, string>>)[nome]
      : undefined;
  const numero = /^numero-(\d+)$/.exec(nome)?.[1];

  return {
    nome:
      tinta?.nome[idioma] ??
      brilho ??
      (numero && `${idioma === 'en' ? 'Number' : 'Número'} ${numero}`) ??
      NOMES[nome]?.[idioma] ??
      nome.charAt(0).toUpperCase() + nome.slice(1).replaceAll('-', ' '),
    classe: CLASSES[idioma][classe],
  };
}
