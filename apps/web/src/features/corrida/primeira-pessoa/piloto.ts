// 1ª pessoa: O piloto escolhe o lado na pista.
/* eslint-disable @typescript-eslint/no-non-null-assertion -- tabelas numéricas da pista e das malhas: os índices são sempre válidos */
import { ladoDoMotor, pesoDoLado } from '../ao-vivo/lado-da-curva';
import { type QuadroDaCorrida } from '../ao-vivo/quadro';
import type { PosicaoNaTela } from '../ao-vivo/relogio';
import { CHUVA, LINHA_LISA, MEIA, N, PASSO, curvaLisa, em, linhaEm, meia, q } from './contexto';

export const PILOTO = q.get('piloto') !== '0';

// ---------- piloto: escolhe o lado na pista ----------
// O 2D diz ONDE o carro está na volta (isso não muda). O lado e a atitude são do piloto:
// cada um tem o seu jeito, na chuva foge da borracha, atrás de outro sai do vácuo para o lado
// de dentro da próxima curva, e quem está na frente fecha a porta.
export const DENTRO = new Int8Array(N); // lado de dentro (+1/−1) da próxima curva forte, olhando 250 m
export const CURVA_PERTO = new Float32Array(N); // metros até a próxima curva forte
{
  const olhar = Math.round(250 / PASSO);
  for (let i = 0; i < N; i += 1) {
    let melhor = 0,
      ondeM = 0;
    for (let j = 0; j < olhar; j += 1) {
      const c = Math.abs(em(curvaLisa, i + j));
      if (c > melhor + 1e-9) {
        melhor = c;
        ondeM = j;
      }
      if (melhor > 0.01 && c < melhor * 0.5) break;
    }
    const l = em(LINHA_LISA, i + ondeM);
    DENTRO[i] = melhor > 0.006 && Math.abs(l) > 0.3 ? (l > 0 ? 1 : -1) : 0;
    CURVA_PERTO[i] = melhor > 0.006 ? ondeM * PASSO : 999;
  }
}
export const idx = (s: number) => ((Math.round(s / PASSO) % N) + N) % N;
/** Até onde o carro vai de lado sem sair do asfalto (onde a linha ideal pisa na zebra, até ela). */
export const limiteDoLado = (i: number) => Math.max(meia(i) - 1.3, Math.abs(em(LINHA_LISA, i)));
const dentroDaPista = (i: number, d: number) =>
  Math.max(-limiteDoLado(i), Math.min(limiteDoLado(i), d));
/** Lado que o piloto quer (m a partir da linha ideal). `frente`/`atras`: rival mais perto (m e lado). */
export function ladoDoPiloto(
  k: number,
  s: number,
  lado2D: number,
  frente?: { d: number; lado: number },
  atras?: { d: number; lado: number; azul?: boolean },
  /** O motor já decide ataque e defesa nesta corrida: aqui fica só o jeito do piloto. */
  soJeito = false,
) {
  const i = idx(s);
  const linha = linhaEm(s);
  // Jeito de cada piloto: um pouco mais aberto ou fechado, mudando devagar pela volta.
  let alvo = lado2D + Math.sin(s / 170 + k * 1.7) * 0.28 + Math.sin(s / 61 + k * 2.9) * 0.12;
  // Chuva: a borracha da linha seca escorrega, o piloto procura asfalto limpo por fora dela.
  if (CHUVA) alvo += -0.45 * linha + Math.sin(s / 90 + k) * 0.35;
  if (soJeito) return dentroDaPista(i, linha + alvo) - linha;
  const reta = Math.abs(em(curvaLisa, i)) < 0.004;
  // Ataque: até 40 m atrás de alguém, sai do ar sujo para o lado de dentro da próxima curva.
  if (frente && frente.d < 40 && reta && DENTRO[i]) {
    // Por dentro se cabe; se o da frente já fechou a porta, vai por fora.
    const dentro = DENTRO[i]!;
    const espacoDentro = meia(i) - dentro * frente.lado;
    const quer = frente.lado + (espacoDentro > 3.6 ? dentro : -dentro) * 2.6;
    const forca = Math.min(1, (40 - frente.d) / 20);
    alvo += (quer - linha - alvo) * forca;
  }
  // Bandeira azul: quem vem atrás está uma volta na frente. O retardatário sai da linha
  // (para o lado de fora da próxima curva) e deixa passar na primeira chance, sem brigar.
  if (atras?.azul && atras.d < 70) {
    const fora = DENTRO[i] ? -DENTRO[i]! : -(Math.sign(linha) || 1);
    const quer = fora * (meia(i) * 0.55);
    alvo += (quer - linha - alvo) * Math.min(1, (70 - atras.d) / 35);
  } else if (atras && atras.d < 25 && reta && DENTRO[i] && CURVA_PERTO[i]! < 220) {
    // Defesa: alguém a menos de 25 m atrás e curva chegando → fecha o lado de dentro.
    const quer = DENTRO[i]! * (meia(i) * 0.45);
    alvo += (quer - linha - alvo) * Math.min(1, (25 - atras.d) / 12) * 0.7;
  }
  return dentroDaPista(i, linha + alvo) - linha;
}

/** Lado na pista: a mesma regra do 2D (desenhar.ts): colado no da frente, sai para o lado oposto. */
export const COLADO = 0.008;
export const DESVIO = (10 / 40) * MEIA * 2; // 10 de 40 de largura no 2D → metros
/** O meio da vaga do grid a partir do meio da pista (a marca vai de 1,2 a 4,6 m). */
export const LADO_DA_VAGA_3D = 2.9;
/** O lado que o motor mandou (m a partir da linha ideal): ataque por dentro, defesa, troco. */
export function ladoPeloMotor(posicao: PosicaoNaTela, s: number) {
  const L = ladoDoMotor({ N, curvaLisa }, posicao);
  const peso = pesoDoLado(L);
  if (!peso) return 0;
  return (L * (meia(idx(s)) - 1.4) - linhaEm(s)) * peso;
}
export function ladosDoQuadro(Q: QuadroDaCorrida, noPit: Set<number>) {
  const lados = new Map<number, number>();
  const naPista = Q.posicoes
    .map((posicao, indice) => ({ indice, posicao }))
    .filter(({ indice, posicao }) => posicao.ativo && !posicao.noBox && !noPit.has(indice))
    .sort((a, b) => b.posicao.progresso - a.posicao.progresso);
  let anterior = 0;
  naPista.forEach(({ indice, posicao }, i) => {
    const frente = naPista[i - 1];
    const d = frente ? frente.posicao.progresso - posicao.progresso : Infinity;
    const perto = Math.max(0, 1 - d / COLADO);
    const lado = perto > 0 ? (anterior >= 0 ? -1 : 1) : 0;
    lados.set(indice, lado * perto * DESVIO);
    anterior = perto > 0 ? lado : 0;
  });
  return lados;
}
