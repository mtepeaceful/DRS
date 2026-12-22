// O perfil dos efeitos: acerto de cor, brilho, raios de sol e partículas.
import { comAjustes } from './juntar';
import type { Acerto, AjustesPorCircuito, CeuDeFoto, Condicao, PerfilDosEfeitos } from './tipos';

export const ACERTO_DO_CEU: Readonly<Record<CeuDeFoto, Acerto>> = {
  sol: 'transmissao',
  nublado: 'nublado',
  entardecer: 'dourado',
  tempestade: 'tempestade',
  noite: 'noite',
};

const fabrica = ({ hora, chuva, fotos }: Condicao, ceu: CeuDeFoto): PerfilDosEfeitos => ({
  acerto: fotos ? ACERTO_DO_CEU[ceu] : 'neutro',
  acertoDaChuva: 'tempestade',
  // De dia o céu claro virava névoa branca: o brilho fica para a noite.
  brilho:
    hora === 'noite'
      ? { ligado: true, forca: 0.28, raio: 0.5, limiar: 0.9 }
      : { ligado: false, forca: 0.22, raio: 0.5, limiar: 0.92 },
  raiosDeSol: hora === 'entardecer' && !chuva ? 0.35 : 0,
  spray: 1,
  pingos: 1,
  poeira: 1,
  gotasNaLente: 1,
});

/** O que cada circuito tem de seu (só o que muda da fábrica). */
export const EFEITOS_POR_CIRCUITO: AjustesPorCircuito<PerfilDosEfeitos> = {};

/** O acerto de cor de fábrica segue o céu que a atmosfera escolheu. */
export const efeitosDe = (condicao: Condicao, ceu: CeuDeFoto) =>
  comAjustes(fabrica(condicao, ceu), EFEITOS_POR_CIRCUITO, condicao);
