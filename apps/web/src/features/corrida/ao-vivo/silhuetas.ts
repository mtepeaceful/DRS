import type { VehicleSpec } from '@drs/contracts';
import type { Paleta } from '../../garagem/paleta';
import type { PecasVisiveis } from './pecasVisiveis';
import { DESENHO_POR_METRO, ESCALA_DO_CARRO, type Medidas2d, medidas2d } from './veiculo2d';

/**
 * O veículo visto de cima, desenhado em código com as medidas da ficha e as
 * cores da garagem. É o que aparece enquanto a foto do 3D não chega e nos
 * veículos que ainda não têm modelo.
 */

/** Verde da asa ativa aberta (o mesmo da zona do DRS antiga). */
export const VERDE_DA_ASA = '#00d278';

export interface Silhueta {
  x: number;
  y: number;
  direcao: number;
  tamanho?: number;
  /** Ângulo das rodas da frente. */
  esterco?: number;
  veiculo: VehicleSpec;
  cor: string;
  paleta?: Paleta | null;
  destaque?: 'voce' | 'rival' | null;
  pecas?: PecasVisiveis | null;
  asaAberta?: boolean;
}

/** O reflexo no alto da carroceria, pelo acabamento da pintura. */
const BRILHO: Partial<Record<Paleta['acabamento'], number>> = {
  fosco: 0.04,
  acetinado: 0.16,
  metalico: 0.42,
  cromado: 0.62,
};
const brilhoDa = (paleta: Paleta | null | undefined) =>
  (paleta && BRILHO[paleta.acabamento]) ?? 0.28;

function contornar(contexto: CanvasRenderingContext2D, destaque: Silhueta['destaque'], escala = 1) {
  contexto.lineWidth = (destaque === 'voce' ? 2.5 : 1.5) * escala;
  contexto.strokeStyle =
    destaque === 'voce' ? '#ffffff' : destaque === 'rival' ? '#00d2ff' : 'rgba(0,0,0,0.55)';
  contexto.stroke();
}

function desenharRodas(contexto: CanvasRenderingContext2D, medidas: Medidas2d, esterco: number) {
  const { comprimento, largura, rodas } = medidas;
  contexto.fillStyle = '#0d0d10';
  for (const [x0, x1, y0, y1] of rodas) {
    const [w, h] = [(x1 - x0) * comprimento, (y1 - y0) * largura];
    contexto.save();
    contexto.translate(((x0 + x1) / 2 - 0.5) * comprimento, ((y0 + y1) / 2 - 0.5) * largura);
    if (x0 > 0.5) contexto.rotate(esterco);
    contexto.beginPath();
    contexto.roundRect(-w / 2, -h / 2, w, h, Math.min(w, h) * 0.3);
    contexto.fill();
    contexto.restore();
  }
}

const COMPRIMENTO_DO_FORMULA = 44;

/** Um fórmula: asas, corpo que afina até o bico, cockpit com halo. Medido no F1 (44 × 24). */
function desenharFormula(contexto: CanvasRenderingContext2D, silhueta: Silhueta) {
  const { cor, paleta, destaque, pecas, asaAberta } = silhueta;
  const tras = pecas?.asaTraseira ?? 0;
  const frente = pecas?.asaDianteira ?? 0;

  // Rodas: um pouco para fora do lugar real, para o corpo não as esconder.
  contexto.fillStyle = '#0d0d10';
  for (const [rx, ry] of [
    [-12, -10],
    [-12, 10],
    [10, -9],
    [10, 9],
  ] as const) {
    contexto.beginPath();
    contexto.roundRect(rx - 5, ry - 3.5, 10, 7, 2.5);
    contexto.fill();
  }

  // Sidepod largo (refrigeração): sai para fora do corpo.
  if (pecas?.sidepod === 1) {
    contexto.fillStyle = cor;
    contexto.beginPath();
    contexto.ellipse(-3, -6.5, 8, 3.2, 0, 0, Math.PI * 2);
    contexto.ellipse(-3, 6.5, 8, 3.2, 0, 0, Math.PI * 2);
    contexto.fill();
  }

  // Asa traseira e dianteira: mais grossas com mais carga (proposta 4).
  const cordaTras = 6 + 2 * tras;
  const cordaFrente = 5 + 1.5 * frente;
  contexto.fillStyle = '#1b1b20';
  contexto.beginPath();
  contexto.roundRect(-22, -10, cordaTras, 20, 2);
  contexto.roundRect(22 - cordaFrente, -12, cordaFrente, 24, 2);
  contexto.fill();
  contexto.fillStyle = cor;
  contexto.fillRect(-21, -10, 2 + Math.max(0, tras) * 2, 20);
  contexto.fillRect(19 - Math.max(0, frente) * 1.5, -12, 2 + Math.max(0, frente) * 1.5, 24);
  if (asaAberta) {
    contexto.strokeStyle = VERDE_DA_ASA;
    contexto.lineWidth = 1.4;
    contexto.beginPath();
    contexto.roundRect(-22.5, -10.5, cordaTras + 1, 21, 2);
    contexto.stroke();
  }

  // Corpo: largo atrás, afinando até o bico.
  contexto.beginPath();
  contexto.moveTo(-18, -5);
  contexto.quadraticCurveTo(-6, -9, 4, -6);
  contexto.lineTo(19, -2);
  contexto.quadraticCurveTo(22, 0, 19, 2);
  contexto.lineTo(4, 6);
  contexto.quadraticCurveTo(-6, 9, -18, 5);
  contexto.closePath();
  contexto.fillStyle = cor;
  contexto.fill();
  contornar(contexto, destaque);

  // Faixa de brilho no meio e cockpit com o halo.
  if (paleta) {
    contexto.fillStyle = paleta.secundaria;
    contexto.fillRect(-14, -2.2, 30, 4.4);
  }
  contexto.fillStyle = `rgba(255,255,255,${brilhoDa(paleta)})`;
  contexto.fillRect(-14, -1.2, 30, 2.4);
  contexto.fillStyle = '#0a0a0b';
  contexto.beginPath();
  contexto.ellipse(-3, 0, 4.5, 3.2, 0, 0, Math.PI * 2);
  contexto.fill();
  contexto.strokeStyle = 'rgba(255,255,255,0.6)';
  contexto.lineWidth = 1.2;
  contexto.beginPath();
  contexto.arc(-3, 0, 3.4, -Math.PI * 0.6, Math.PI * 0.6);
  contexto.stroke();
}

/** Um kart, em metros a partir do meio dele: carenagens baixas e o piloto à mostra. */
function desenharKart(contexto: CanvasRenderingContext2D, silhueta: Silhueta) {
  const { cor, paleta, destaque, veiculo } = silhueta;
  const { dimensoes, rodas } = veiculo;
  const ponta = dimensoes.comprimento / 2;
  const lado = dimensoes.largura / 2;
  // Da ficha (zero entre os eixos) para o desenho (zero no meio do comprimento).
  const eixo = (x: number) => x + ponta - dimensoes.frente;
  const [dianteiro, traseiro] = [eixo(rodas.dianteira.x), eixo(rodas.traseira.x)];
  const detalhes = paleta?.detalhes ?? '#16161a';
  const secundaria = paleta?.secundaria ?? '#f2f2f2';
  const caixa = (x0: number, x1: number, y0: number, y1: number, raio: number) => {
    contexto.beginPath();
    contexto.roundRect(x0, y0, x1 - x0, y1 - y0, raio);
  };

  // Assoalho, eixo traseiro e para-choque de trás.
  contexto.fillStyle = '#2a2b30';
  caixa(traseiro - 0.1, dianteiro + 0.2, -lado * 0.42, lado * 0.42, 0.08);
  contexto.fill();
  contexto.fillRect(traseiro - 0.025, -rodas.traseira.z, 0.05, rodas.traseira.z * 2);
  contexto.fillStyle = detalhes;
  caixa(-ponta, -ponta + 0.13, -lado * 0.86, lado * 0.86, 0.06);
  contexto.fill();

  // Laterais entre as rodas: a cor principal com o friso da segunda cor.
  for (const y of [-1, 1]) {
    const [dentro, fora] = [y * lado * 0.55, y * lado * 0.95];
    contexto.fillStyle = cor;
    caixa(
      traseiro + rodas.traseira.raio + 0.04,
      dianteiro - rodas.dianteira.raio - 0.04,
      Math.min(dentro, fora),
      Math.max(dentro, fora),
      0.07,
    );
    contexto.fill();
    contexto.fillStyle = secundaria;
    contexto.fillRect(traseiro + rodas.traseira.raio + 0.1, y * lado * 0.75 - 0.03, 0.44, 0.06);
  }

  // Carenagem da frente, em curva.
  contexto.beginPath();
  contexto.moveTo(ponta - 0.22, -lado * 0.86);
  contexto.lineTo(ponta - 0.12, -lado * 0.86);
  contexto.quadraticCurveTo(ponta, -lado * 0.6, ponta, 0);
  contexto.quadraticCurveTo(ponta, lado * 0.6, ponta - 0.12, lado * 0.86);
  contexto.lineTo(ponta - 0.22, lado * 0.86);
  contexto.quadraticCurveTo(ponta - 0.24, lado * 0.3, ponta - 0.36, lado * 0.2);
  contexto.lineTo(ponta - 0.36, -lado * 0.2);
  contexto.quadraticCurveTo(ponta - 0.24, -lado * 0.3, ponta - 0.22, -lado * 0.86);
  contexto.closePath();
  contexto.fillStyle = cor;
  contexto.fill();
  contornar(contexto, destaque, 0.35 / DESENHO_POR_METRO);
  contexto.fillStyle = `rgba(255,255,255,${brilhoDa(paleta)})`;
  contexto.fillRect(ponta - 0.13, -lado * 0.45, 0.04, lado * 0.9);

  // Painel do número, volante, motor e banco.
  contexto.fillStyle = secundaria;
  caixa(dianteiro - 0.17, dianteiro + 0.05, -0.13, 0.13, 0.04);
  contexto.fill();
  contexto.fillStyle = '#44464d';
  caixa(traseiro + 0.02, traseiro + 0.32, lado * 0.32, lado * 0.62, 0.04);
  contexto.fill();
  contexto.fillStyle = '#0a0a0b';
  caixa(traseiro + 0.02, traseiro + 0.42, -0.2, 0.2, 0.14);
  contexto.fill();
  contexto.lineWidth = 0.035;
  contexto.strokeStyle = '#0a0a0b';
  contexto.beginPath();
  contexto.ellipse(dianteiro - 0.24, 0, 0.05, 0.14, 0, 0, Math.PI * 2);
  contexto.stroke();

  // O piloto: braços até o volante e o capacete nas cores do carro.
  const cabeca = traseiro + 0.24;
  contexto.lineWidth = 0.09;
  contexto.strokeStyle = detalhes;
  contexto.lineCap = 'round';
  for (const y of [-1, 1]) {
    contexto.beginPath();
    contexto.moveTo(cabeca, y * 0.19);
    contexto.lineTo(dianteiro - 0.25, y * 0.12);
    contexto.stroke();
  }
  contexto.fillStyle = cor;
  contexto.beginPath();
  contexto.arc(cabeca, 0, 0.14, 0, Math.PI * 2);
  contexto.fill();
  contexto.fillStyle = secundaria;
  contexto.fillRect(cabeca - 0.13, -0.03, 0.2, 0.06);
  contexto.fillStyle = '#0a0a0b';
  caixa(cabeca + 0.06, cabeca + 0.12, -0.09, 0.09, 0.03);
  contexto.fill();
}

/** Desenha o veículo da ficha, com a frente para `direcao`. */
export function desenharSilhueta(contexto: CanvasRenderingContext2D, silhueta: Silhueta) {
  const { x, y, direcao, tamanho = ESCALA_DO_CARRO, esterco = 0, veiculo } = silhueta;
  const medidas = medidas2d(veiculo);
  const proporcao = medidas.comprimento / COMPRIMENTO_DO_FORMULA;
  contexto.save();
  contexto.translate(x, y);
  contexto.rotate(direcao);
  contexto.scale(tamanho, tamanho);

  // Sombra.
  contexto.fillStyle = 'rgba(0,0,0,0.45)';
  contexto.beginPath();
  contexto.ellipse(
    proporcao,
    3 * proporcao,
    medidas.comprimento / 2,
    Math.max(medidas.largura / 2, medidas.comprimento / 4),
    0,
    0,
    Math.PI * 2,
  );
  contexto.fill();

  if (veiculo.categoria === 'KART') {
    desenharRodas(contexto, medidas, esterco);
    contexto.scale(DESENHO_POR_METRO, DESENHO_POR_METRO);
    desenharKart(contexto, silhueta);
  } else {
    // F4, F3 e F2 são o mesmo desenho, do tamanho de cada um.
    contexto.scale(proporcao, proporcao);
    desenharFormula(contexto, silhueta);
  }
  contexto.restore();
}
