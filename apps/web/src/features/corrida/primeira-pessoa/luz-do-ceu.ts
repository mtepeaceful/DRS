// 1ª pessoa: a luz que sai do céu de foto (o HDR que vira reflexo e luz de preenchimento).
import * as THREE from 'three';

const { fromHalfFloat, toHalfFloat } = THREE.DataUtils;
/** Quanto a grama e o asfalto em volta devolvem da luz que cai neles. */
const CHAO_DEVOLVE: readonly [number, number, number] = [0.15, 0.165, 0.13];

/**
 * Prepara o HDR antes de virar reflexo, no próprio arranjo (RGBA em meio ponto flutuante):
 * - corta o disco do sol: quem ilumina com ele é a luz do sol, que faz sombra. Somado aqui,
 *   clareava as sombras e deixava a cena chapada;
 * - pinta a metade de baixo com a luz que o chão devolve (a foto só tem uma cor lisa ali).
 * `solNoChao` é a luz do sol que chega no chão, na mesma medida do céu depois da escala.
 */
export function prepararLuzDoCeu(
  dados: Uint16Array,
  largura: number,
  altura: number,
  { escala, teto, solNoChao }: { escala: number; teto: number; solNoChao: readonly number[] },
) {
  const maximo = toHalfFloat(teto / escala);
  const soma = [0, 0, 0];
  let peso = 0;
  const meio = altura / 2;
  for (let y = 0; y < meio; y += 1) {
    const lat = (0.5 - (y + 0.5) / altura) * Math.PI;
    const p = Math.cos(lat) * Math.sin(lat);
    peso += p * largura;
    for (let k = y * largura * 4; k < (y + 1) * largura * 4; k += 4)
      for (let c = 0; c < 3; c += 1) {
        // Meio ponto flutuante positivo compara como número inteiro.
        const v = Math.min(dados[k + c] ?? 0, maximo);
        dados[k + c] = v;
        soma[c] = (soma[c] ?? 0) + fromHalfFloat(v) * p;
      }
  }
  const chao = CHAO_DEVOLVE.map((a, c) =>
    toHalfFloat(a * ((soma[c] ?? 0) / peso + (solNoChao[c] ?? 0) / escala)),
  );
  for (let k = meio * largura * 4; k < dados.length; k += 4)
    for (let c = 0; c < 3; c += 1) dados[k + c] = chao[c] ?? 0;
}
