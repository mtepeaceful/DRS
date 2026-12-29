// Onde o assoalho raspa no chão a cada volta. Sem three.js: só a conta, para testar.

export interface PistaParaRaspar {
  comprimento: number;
  kmhEm: (s: number) => number;
  alturaEm: (s: number) => number;
}

const PASSO = 10;
/** Pontos por volta: sempre há algum, em qualquer pista. */
export const RASPADAS_POR_VOLTA = 5;

/** Quanto a pista sobe dos dois lados de s (m): o fundo de uma descida ou ondulação. */
export const compressaoEm = (alturaEm: (s: number) => number, s: number) =>
  alturaEm(s - 12) + alturaEm(s + 12) - 2 * alturaEm(s);

/**
 * Os melhores lugares da pista para raspar: rápido, no fundo de uma compressão ou no fim da
 * reta, quando o carro mergulha na freada. São fixos: o jogador aprende onde eles ficam.
 */
export function pontosDeRaspada({ comprimento, kmhEm, alturaEm }: PistaParaRaspar): number[] {
  const candidatos: { s: number; nota: number }[] = [];
  for (let s = 0; s < comprimento; s += PASSO) {
    const kmh = kmhEm(s);
    if (kmh < 200) continue;
    const fundo = Math.min(1, Math.max(0, compressaoEm(alturaEm, s) / 0.15));
    const freada = Math.min(1, Math.max(0, (kmh - kmhEm(s + 50)) / 60));
    candidatos.push({ s, nota: (kmh - 200) / 130 + fundo * 1.2 + freada * 0.6 });
  }
  candidatos.sort((a, b) => b.nota - a.nota);
  const longe = comprimento / (RASPADAS_POR_VOLTA + 4);
  const pontos: number[] = [];
  for (const { s } of candidatos) {
    if (pontos.length === RASPADAS_POR_VOLTA) break;
    const livre = pontos.every((p) => {
      const d = Math.abs(p - s);
      return Math.min(d, comprimento - d) >= longe;
    });
    if (livre) pontos.push(s);
  }
  return pontos.sort((a, b) => a - b);
}

/** O ponto em que o carro está passando (os 60 m depois dele), ou -1. */
export function pontoAqui(pontos: readonly number[], s: number, comprimento: number) {
  return pontos.findIndex((p) => (((s - p) % comprimento) + comprimento) % comprimento < 60);
}
