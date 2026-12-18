/**
 * O que cada circuito tem de seu no 3D: a largura do asfalto por trecho, de
 * que lado fica o pit lane, a cor do asfalto e das zebras, onde a área de
 * escape é asfalto (e não brita) e os marcos que qualquer fã reconhece.
 *
 * Os números são aproximados, tirados de mapas e fotos dos circuitos (a pista
 * do site é desenhada a partir do traçado 2D). As frações são da volta, a
 * partir da linha de chegada. O resto das pistas segue as regras gerais.
 */

/** Lado em relação ao sentido da volta. */
export type LadoDoMarco = 'esquerda' | 'direita' | 'fora' | 'dentro';

export type Marco =
  /** Placa grande com o nome da curva, atrás do muro. */
  | { tipo: 'placa'; fracao: number; lado: LadoDoMarco; texto: string; distancia?: number }
  /** Passarela por cima da pista com uma faixa escrita. */
  | { tipo: 'passarela'; fracao: number; texto: string; cor: string }
  /** Piscina (Mônaco): água azul com borda branca. */
  | { tipo: 'piscina'; fracao: number; lado: LadoDoMarco; distancia: number }
  /** Iates parados no porto. */
  | { tipo: 'iates'; de: number; ate: number; lado: LadoDoMarco; distancia: number }
  /** O pódio de Monza, pendurado por cima da reta. */
  | { tipo: 'podio-sobre-a-pista'; fracao: number }
  /** A curva inclinada do antigo oval (a "Sopraelevata" de Monza). */
  | { tipo: 'oval-antigo'; de: number; ate: number; lado: LadoDoMarco; distancia: number };

export interface Circuito3D {
  /** Largura do asfalto (m) em pontos da volta: [fração, metros], interpolada. */
  largura: readonly (readonly [number, number])[];
  /** De que lado do carro fica o pit lane na reta dos boxes. */
  pit: 'esquerda' | 'direita';
  /** Cor base do asfalto (o grão e a borracha vão por cima). */
  asfalto: readonly [number, number, number];
  /** As duas cores da zebra. */
  zebra: readonly [string, string];
  /** Trechos com escape de asfalto pintado no lugar da brita. */
  escapeDeAsfalto?: readonly (readonly [number, number])[];
  marcos: readonly Marco[];
}

export const CIRCUITOS_3D: Record<string, Circuito3D> = {
  // Mônaco: 3,3 km entre prédios e o porto; a pista tem de 8 a 10 m.
  monaco: {
    largura: [
      [0, 11],
      [0.06, 10],
      [0.12, 8.5],
      [0.3, 9],
      [0.36, 7.5],
      [0.45, 8],
      [0.5, 9.5],
      [0.62, 9.5],
      [0.66, 8],
      [0.75, 9],
      [0.85, 8],
      [0.95, 10],
      [1, 11],
    ],
    pit: 'direita',
    asfalto: [44, 44, 48],
    zebra: ['#d21f26', '#f2f0ea'],
    marcos: [
      { tipo: 'placa', fracao: 0.34, lado: 'fora', texto: 'CASINO', distancia: 10 },
      { tipo: 'placa', fracao: 0.068, lado: 'fora', texto: 'SAINTE DÉVOTE', distancia: 6 },
      { tipo: 'piscina', fracao: 0.83, lado: 'dentro', distancia: 34 },
      { tipo: 'iates', de: 0.66, ate: 0.8, lado: 'fora', distancia: 40 },
      { tipo: 'passarela', fracao: 0.2, texto: 'MONACO', cor: '#d21f26' },
    ],
  },
  // Spa: 7 km na floresta das Ardenas, pista larga (13 a 15 m), mais estreita na Eau Rouge.
  spa: {
    largura: [
      [0, 15],
      [0.03, 13],
      [0.08, 12],
      [0.15, 12],
      [0.2, 14],
      [0.31, 13],
      [0.5, 13],
      [0.86, 13],
      [0.95, 12],
      [1, 15],
    ],
    pit: 'direita',
    asfalto: [52, 52, 55],
    zebra: ['#d21f26', '#f2f0ea'],
    escapeDeAsfalto: [
      [0.01, 0.05],
      [0.13, 0.2],
      [0.3, 0.34],
      [0.93, 0.98],
    ],
    marcos: [
      { tipo: 'placa', fracao: 0.15, lado: 'esquerda', texto: 'EAU ROUGE', distancia: 8 },
      { tipo: 'placa', fracao: 0.175, lado: 'direita', texto: 'RAIDILLON', distancia: 8 },
      { tipo: 'passarela', fracao: 0.24, texto: 'KEMMEL', cor: '#1d4f91' },
      { tipo: 'placa', fracao: 0.863, lado: 'fora', texto: 'BLANCHIMONT' },
    ],
  },
  // Monza: o "templo da velocidade", 5,8 km de retas largas no parque.
  monza: {
    largura: [
      [0, 14],
      [0.1, 14],
      [0.12, 12],
      [0.18, 13],
      [0.32, 11],
      [0.4, 12],
      [0.62, 12],
      [0.84, 13],
      [0.92, 14],
      [1, 14],
    ],
    pit: 'direita',
    asfalto: [50, 51, 54],
    zebra: ['#d21f26', '#f2f0ea'],
    escapeDeAsfalto: [
      [0.1, 0.14],
      [0.82, 0.88],
    ],
    marcos: [
      { tipo: 'podio-sobre-a-pista', fracao: 0.012 },
      { tipo: 'oval-antigo', de: 0.17, ate: 0.24, lado: 'fora', distancia: 70 },
      { tipo: 'placa', fracao: 0.84, lado: 'fora', texto: 'PARABOLICA' },
      { tipo: 'placa', fracao: 0.119, lado: 'fora', texto: 'RETTIFILO' },
    ],
  },
  // Silverstone: aeródromo da Segunda Guerra, pista de 15 m e escapes de asfalto.
  silverstone: {
    largura: [
      [0, 15],
      [0.2, 15],
      [0.36, 13],
      [0.42, 15],
      [0.58, 14],
      [0.7, 14],
      [0.78, 16],
      [0.86, 15],
      [1, 15],
    ],
    pit: 'direita',
    asfalto: [56, 56, 58],
    zebra: ['#d21f26', '#f2f0ea'],
    escapeDeAsfalto: [
      [0.0, 0.08],
      [0.12, 0.2],
      [0.34, 0.42],
      [0.84, 0.97],
    ],
    marcos: [
      { tipo: 'placa', fracao: 0.58, lado: 'fora', texto: 'MAGGOTTS' },
      { tipo: 'placa', fracao: 0.66, lado: 'fora', texto: 'BECKETTS' },
      { tipo: 'placa', fracao: 0.49, lado: 'fora', texto: 'COPSE' },
      { tipo: 'passarela', fracao: 0.1, texto: 'SILVERSTONE', cor: '#1f3d7a' },
    ],
  },
  // Interlagos: 4,3 km no sentido anti-horário, boxes do lado de dentro.
  interlagos: {
    largura: [
      [0, 15],
      [0.05, 13],
      [0.12, 12],
      [0.32, 12],
      [0.46, 11],
      [0.6, 11],
      [0.7, 12],
      [0.76, 13],
      [0.9, 15],
      [1, 15],
    ],
    pit: 'esquerda',
    asfalto: [48, 49, 52],
    zebra: ['#1b8a3c', '#f5d20a'],
    escapeDeAsfalto: [[0.04, 0.1]],
    marcos: [
      { tipo: 'placa', fracao: 0.071, lado: 'fora', texto: 'S DO SENNA', distancia: 6 },
      { tipo: 'placa', fracao: 0.69, lado: 'fora', texto: 'MERGULHO' },
      { tipo: 'placa', fracao: 0.75, lado: 'fora', texto: 'JUNÇÃO' },
      { tipo: 'passarela', fracao: 0.93, texto: 'INTERLAGOS', cor: '#1b8a3c' },
    ],
  },
};

/** A largura do asfalto (m) em cada amostra da volta. Sem dados: 13 m em toda a volta. */
export function larguraPorAmostra(dados: Circuito3D | null, n: number) {
  const meia = new Float64Array(n).fill(6.5);
  if (!dados || dados.largura.length < 2) return meia;
  const pontos = dados.largura;
  for (let i = 0; i < n; i += 1) {
    const f = i / n;
    let k = 0;
    while (k < pontos.length - 2 && (pontos[k + 1]?.[0] ?? 1) < f) k += 1;
    const [fa, la] = pontos[k] ?? [0, 13];
    const [fb, lb] = pontos[k + 1] ?? [1, 13];
    const t = fb > fa ? Math.min(1, Math.max(0, (f - fa) / (fb - fa))) : 0;
    // Suave nas pontas (sem quina na borda do asfalto).
    const s = t * t * (3 - 2 * t);
    meia[i] = (la + (lb - la) * s) / 2;
  }
  return meia;
}

/** Se a amostra cai num trecho de escape de asfalto. */
export function escapeDeAsfaltoEm(dados: Circuito3D | null, fracao: number) {
  return (dados?.escapeDeAsfalto ?? []).some(([de, ate]) =>
    de <= ate ? fracao >= de && fracao <= ate : fracao >= de || fracao <= ate,
  );
}
