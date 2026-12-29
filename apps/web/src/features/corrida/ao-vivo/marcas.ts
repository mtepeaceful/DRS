import { acontecimentosAte, type TemposDaCorrida, tiraDaCorrida } from './acontecimentos';
import { posicaoNoRelogio } from './relogio';

/** O ponto da pista onde um carro ficou, para marcar no mapa e rever num toque. */
export interface MarcaDeAcidente {
  /** O id do acontecimento. */
  id: string;
  carro: number;
  progresso: number;
}

/** Onde cada batida (ou quebra na pista) aconteceu, até `t`. */
export function marcasAte(corrida: TemposDaCorrida, t: number): MarcaDeAcidente[] {
  const { voltas, tempoDaVolta, mapa } = corrida;
  return acontecimentosAte(corrida, t).flatMap(({ id, evento, em }) =>
    evento.carro !== undefined && tiraDaCorrida(evento) && evento.situacao !== 'box'
      ? [
          {
            id,
            carro: evento.carro,
            progresso: posicaoNoRelogio(voltas, evento.carro, em, tempoDaVolta, mapa).progresso,
          },
        ]
      : [],
  );
}

/** Um X vermelho com contorno escuro, do mesmo tamanho na tela em qualquer zoom. */
export function desenharMarca(
  contexto: CanvasRenderingContext2D,
  x: number,
  y: number,
  raio: number,
) {
  contexto.lineCap = 'round';
  for (const [cor, espessura] of [
    ['#0a0a0b', 0.95],
    ['#ff3b30', 0.5],
  ] as const) {
    contexto.strokeStyle = cor;
    contexto.lineWidth = raio * espessura;
    contexto.beginPath();
    contexto.moveTo(x - raio, y - raio);
    contexto.lineTo(x + raio, y + raio);
    contexto.moveTo(x + raio, y - raio);
    contexto.lineTo(x - raio, y + raio);
    contexto.stroke();
  }
}
