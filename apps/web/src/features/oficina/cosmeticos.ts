import { type ClasseDeCosmetico, cosmeticoPorId } from '@drs/contracts';
import type { Idioma } from '../../shared/i18n/idioma';
import { tintaPorId } from '../garagem/tintas';

const CLASSES: Record<Idioma, Record<ClasseDeCosmetico, string>> = {
  pt: { pintura: 'Pintura', acabamento: 'Acabamento', decalque: 'Adesivo', skin: 'Visual' },
  en: { pintura: 'Livery', acabamento: 'Finish', decalque: 'Sticker', skin: 'Look' },
};

/** Os nomes que não são marcas: nas marcas, o id já é o nome. */
const NOMES: Record<string, { pt: string; en: string }> = {
  metalico: { pt: 'Metálico', en: 'Metallic' },
  cromado: { pt: 'Cromado', en: 'Chrome' },
  iridescente: { pt: 'Iridescente', en: 'Iridescent' },
  xadrez: { pt: 'Quadriculado', en: 'Chequered' },
  raio: { pt: 'Raio', en: 'Lightning' },
  chamas: { pt: 'Chamas', en: 'Flames' },
  coroa: { pt: 'Coroa', en: 'Crown' },
  'faixas-do-capacete': { pt: 'Faixas do capacete', en: 'Helmet stripes' },
  att: { pt: 'AT&T', en: 'AT&T' },
  okx: { pt: 'OKX', en: 'OKX' },
};

/** O nome, a classe e as cores de um cosmético que saiu do baú. */
export function cosmeticoNaTela(id: string, idioma: Idioma) {
  const nome = id.slice(id.indexOf(':') + 1);
  const classe = cosmeticoPorId(id)?.classe ?? 'pintura';
  const tinta = classe === 'pintura' ? tintaPorId(nome) : null;

  return {
    nome:
      tinta?.nome[idioma] ??
      NOMES[nome]?.[idioma] ??
      nome.charAt(0).toUpperCase() + nome.slice(1).replaceAll('-', ' '),
    classe: CLASSES[idioma][classe],
    cores: tinta?.amostra ?? null,
  };
}
