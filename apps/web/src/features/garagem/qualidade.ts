/**
 * Resolução do palco 3D.
 *
 * Num aparelho forte o carro é desenhado com o dobro de pixels mesmo num
 * monitor comum (supersampling): logos pequenos, cabos e bordas finas deixam
 * de serrilhar. Para o custo não explodir num palco grande (tela cheia), a
 * resolução respeita um orçamento de pixels desenhados.
 */
export const ORCAMENTO_DE_PIXELS = 4_200_000;

/** Degraus de quando o aparelho não segura o carro girando liso. */
export const DEGRAUS = [
  { fator: 1, efeitosAoMexer: true },
  { fator: 0.75, efeitosAoMexer: true },
  { fator: 0, efeitosAoMexer: true },
  { fator: 0, efeitosAoMexer: false },
] as const;

export const ULTIMO_DEGRAU = DEGRAUS.length - 1;

export interface Aparelho {
  /** window.devicePixelRatio */
  densidade: number;
  /** nivelDo3d() === "maximo": sobra GPU para os efeitos e o supersampling. */
  forte: boolean;
  /** Desenho por software: sempre 1x, sem efeitos. */
  leve: boolean;
}

/** A resolução cheia (a da imagem parada) para um palco deste tamanho. */
export function resolucaoCheia(largura: number, altura: number, aparelho: Aparelho) {
  if (aparelho.leve) {
    return 1;
  }

  const nativa = Math.min(Math.max(aparelho.densidade, 1), 2);
  const desejada = aparelho.forte ? 2 : nativa;
  const area = Math.max(largura * altura, 1);
  const cabe = Math.sqrt(ORCAMENTO_DE_PIXELS / area);

  return Math.max(1, Math.min(desejada, cabe));
}

/** Nitidez extra do nível médio com o carro parado (só o quadro parado pesa). */
export const NITIDEZ_PARADA_DO_MEDIO = 1.5;

/**
 * A resolução com o carro parado. No médio, sobe para 1,5x mesmo num monitor
 * comum: parado, o palco só desenha um quadro, então o custo é de um quadro
 * só, e bordas finas (halo, barbatana, faixas) deixam de serrilhar. Girando,
 * volta para a cheia.
 */
export function resolucaoParada(largura: number, altura: number, aparelho: Aparelho) {
  const cheia = resolucaoCheia(largura, altura, aparelho);
  if (aparelho.leve || aparelho.forte) {
    return cheia;
  }
  const cabe = Math.sqrt(ORCAMENTO_DE_PIXELS / Math.max(largura * altura, 1));
  return Math.max(cheia, Math.min(NITIDEZ_PARADA_DO_MEDIO, cabe));
}

/**
 * A resolução com o carro em movimento, num degrau: o 1º desce um quarto, o
 * 2º vai a 1x (o mínimo). Parado, o palco volta para a cheia.
 */
export function resolucaoNoDegrau(cheia: number, degrau: number) {
  const fator = DEGRAUS[Math.min(Math.max(degrau, 0), ULTIMO_DEGRAU)]?.fator ?? 1;
  return Math.max(1, cheia * fator);
}
