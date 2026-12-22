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

const fabrica = ({ hora, chuva, marca, fotos }: Condicao, ceu: CeuDeFoto): PerfilDosEfeitos => ({
  acerto: fotos ? ACERTO_DO_CEU[ceu] : 'neutro',
  acertoDaChuva: 'tempestade',
  // De dia o céu é mais claro que as luzes e virava névoa branca: o brilho fica para a noite.
  // O limiar acima de 1 deixa passar só o que tem luz própria (lâmpada, brasa, luz de chuva).
  brilho: { ligado: hora === 'noite', forca: 0.35, raio: 0.45, limiar: 1.15 },
  raiosDeSol: hora === 'entardecer' && !chuva ? 0.35 : 0,
  spray: 1,
  pingos: 1,
  poeira: 1,
  gotasNaLente: 1,
  poeiraNoRastro: marca === 'deserto' ? 0.8 : marca === 'dunas' ? 0.5 : 0,
  reflexoDasLuzes: 1,
});

/** O que cada circuito tem de seu (só o que muda da fábrica). */
export const EFEITOS_POR_CIRCUITO: AjustesPorCircuito<PerfilDosEfeitos> = {
  // Floresta: a água fica presa entre as árvores e o spray não some.
  spa: { spray: 1.25, pingos: 1.15 },
  suzuka: { spray: 1.1, pingos: 1.15 },
  interlagos: { spray: 1.15, pingos: 1.2 },
  // Reta comprida: muita água levantada.
  monza: { spray: 1.15 },
  silverstone: { spray: 1.1 },
  // Rua estreita e lenta, cercada de muro.
  monaco: { spray: 0.8, poeira: 0.6 },
  // Chuva tropical: pingo grosso.
  marina_bay: { pingos: 1.25, gotasNaLente: 1.2, reflexoDasLuzes: 1.2 },
  miami: { pingos: 1.2 },
  shanghai: { spray: 1.1 },
  // Areia em volta da pista inteira.
  bahrain: { poeiraNoRastro: 1, poeira: 1.3 },
  losail: { poeiraNoRastro: 0.8, poeira: 1.3 },
  jeddah: { poeiraNoRastro: 0.6 },
  yas_marina: { poeiraNoRastro: 0.35 },
  vegas: { poeiraNoRastro: 0.25 },
  // Vento do mar jogando a areia das dunas na pista.
  zandvoort: { poeiraNoRastro: 0.6, poeira: 1.2 },
  // Pistas pouco usadas no resto do ano: poeira fora da linha.
  hungaroring: { poeiraNoRastro: 0.35, poeira: 1.2 },
  rodriguez: { poeiraNoRastro: 0.3 },
  baku: { poeiraNoRastro: 0.2 },
};

/** O acerto de cor de fábrica segue o céu que a atmosfera escolheu. */
export const efeitosDe = (condicao: Condicao, ceu: CeuDeFoto) =>
  comAjustes(fabrica(condicao, ceu), EFEITOS_POR_CIRCUITO, condicao);
