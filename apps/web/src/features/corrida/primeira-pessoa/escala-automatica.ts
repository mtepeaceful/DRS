// 1ª pessoa: quando baixar e quando subir a qualidade, pelo tempo de cada quadro. Só a decisão
// (sem three.js): quem mexe na resolução, na sombra e na lente é efeitos.ts.

export type Ajuste = 'baixar' | 'subir' | null;

/** Os primeiros quadros sobem texturas para a placa: não contam. */
const AQUECER = 3000;
/** Entre uma queda e outra (ms): tempo de a média assentar. */
const ENTRE_QUEDAS = 1500;
/** Com folga de verdade (tela de mais de 60 Hz), sobe depois disto. */
const COM_FOLGA = 6000;
/** Na meta certinha a tela esconde a folga: tenta subir depois disto, e cada vez menos. */
const PRIMEIRA_TENTATIVA = 15_000;
const ULTIMA_TENTATIVA = 240_000;
/** Caiu até isto depois de subir: a subida não coube. */
const NAO_COUBE = 12_000;

/**
 * Antes a resolução que caía numa hora pesada (a largada, a tempestade) nunca mais voltava: numa
 * tela de 60 Hz o quadro nunca fica mais curto que 16,7 ms, e a regra pedia menos de 13,3.
 */
export function criarEscalaAutomatica(fpsAlvo: number) {
  const meta = 1000 / fpsAlvo;
  let media = meta;
  let comeco = -1;
  let antes = 0;
  let mudou = 0;
  let subiu = -Infinity;
  let espera = PRIMEIRA_TENTATIVA;
  return {
    get media() {
      return media;
    },
    /** Uma vez por quadro. `podeSubir`: ainda há o que devolver. */
    quadro(agora: number, podeSubir: boolean): Ajuste {
      const passo = agora - antes;
      antes = agora;
      if (comeco < 0) {
        comeco = mudou = agora;
        return null;
      }
      // Aba escondida ou pausa longa: não conta.
      if (passo > 1500 || agora - comeco < AQUECER) return null;
      media += (Math.min(100, passo) - media) * 0.05;
      const desde = agora - mudou;
      if (desde < ENTRE_QUEDAS) return null;
      if (media > Math.max(meta * 1.12, 18)) {
        if (agora - subiu < NAO_COUBE) espera = Math.min(ULTIMA_TENTATIVA, espera * 2);
        subiu = -Infinity;
        mudou = agora;
        return 'baixar';
      }
      if (!podeSubir) return null;
      const folga = media < meta * 0.8 && desde > COM_FOLGA;
      const naMeta = media < meta * 1.05 && desde > espera;
      if (!folga && !naMeta) return null;
      mudou = subiu = agora;
      return 'subir';
    },
  };
}
