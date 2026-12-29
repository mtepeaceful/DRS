/**
 * O desenho de cada capacete, aberto como um mapa: na horizontal, a volta da
 * cabeça (o meio é a frente); na vertical, do alto (0) até a borda de baixo (1).
 * Desenhos nossos, nas cores de cada piloto, sem patrocinador.
 */
export type Pincel = CanvasRenderingContext2D;

/** Até onde o casco desce a partir do alto da cabeça (rad). */
export const FIM_DO_CASCO = 2.45;

/** A altura (0 a 1) em cada ângulo; o ângulo é em graus a partir da frente, de 0 a 180. */
type Altura = number | ((graus: number) => number);
type Ponto = readonly [graus: number, altura: number];

export interface Folha {
  g: Pincel;
  l: number;
  a: number;
}

const em = (altura: Altura, graus: number) =>
  typeof altura === 'number' ? altura : altura(Math.abs(graus));

export function fundo({ g, l, a }: Folha, cor: string) {
  g.fillStyle = cor;
  g.fillRect(0, 0, l, a);
}

/** Uma faixa em volta da cabeça, igual dos dois lados. */
export function faixa({ g, l, a }: Folha, cor: string, de: Altura, ate: Altura) {
  const passos = 72;
  const x = (i: number) => (i / passos) * l;
  const graus = (i: number) => (i / passos) * 360 - 180;
  g.fillStyle = cor;
  g.beginPath();
  for (let i = 0; i <= passos; i += 1) g.lineTo(x(i), em(de, graus(i)) * a);
  for (let i = passos; i >= 0; i -= 1) g.lineTo(x(i), em(ate, graus(i)) * a);
  g.fill();
}

/** Uma forma de cada lado, dada por pontos (graus a partir da frente, altura). */
export function forma({ g, l, a }: Folha, cor: string, pontos: readonly Ponto[], lados = [1, -1]) {
  g.fillStyle = cor;
  for (const lado of lados) {
    g.beginPath();
    for (const [graus, altura] of pontos) g.lineTo((0.5 + (lado * graus) / 360) * l, altura * a);
    g.fill();
  }
}

/** A faixa reta que passa por cima da cabeça, da testa à nuca. `largura` em raios da cabeça. */
export function listra(
  folha: Folha,
  cor: string,
  largura: number,
  { frente = 1, tras = 1, meio = 0 } = {},
) {
  const { g, l, a } = folha;
  g.fillStyle = cor;
  for (const [centro, ate] of [
    [0.5, frente],
    [0, tras],
    [1, tras],
  ] as const) {
    const lados = [meio + largura, meio - largura].map((z) =>
      Array.from({ length: 41 }, (_, i): [number, number] => {
        const y = (i / 40) * ate;
        const seno = Math.max(1e-3, Math.sin(y * FIM_DO_CASCO));
        const giro = Math.asin(Math.max(-1, Math.min(1, z / seno))) / (Math.PI * 2);
        return [(centro + (centro === 0.5 ? giro : -giro)) * l, y * a];
      }),
    );
    g.beginPath();
    for (const [x, y] of lados[0] ?? []) g.lineTo(x, y);
    for (const [x, y] of [...(lados[1] ?? [])].reverse()) g.lineTo(x, y);
    g.fill();
  }
}

/** Um texto de cada lado do casco. */
export function lateral(
  { g, l, a }: Folha,
  texto: string,
  cor: string,
  { graus = 115, altura = 0.62, tamanho = 0.2, contorno = '' } = {},
) {
  g.font = `italic 900 ${Math.round(a * tamanho)}px "Arial Black", Arial, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (const lado of [1, -1]) {
    const x = (0.5 + (lado * graus) / 360) * l;
    if (contorno) {
      g.lineWidth = a * 0.022;
      g.strokeStyle = contorno;
      g.strokeText(texto, x, altura * a);
    }
    g.fillStyle = cor;
    g.fillText(texto, x, altura * a);
  }
}

export function estrela(
  { g, l, a }: Folha,
  cor: string,
  graus: number,
  altura: number,
  raio: number,
) {
  g.fillStyle = cor;
  g.beginPath();
  // Perto do alto o mapa estica para os lados: a estrela é desenhada mais larga.
  const estica = 1 / Math.max(0.35, Math.sin(altura * FIM_DO_CASCO));
  for (let i = 0; i < 10; i += 1) {
    const r = (i % 2 ? 0.42 : 1) * raio * a;
    const w = (i / 10) * Math.PI * 2 - Math.PI / 2;
    g.lineTo((0.5 + graus / 360) * l + Math.cos(w) * r * estica, altura * a + Math.sin(w) * r);
  }
  g.fill();
}

/** Sorteio que dá sempre o mesmo desenho. */
export function sorteio(semente: number) {
  let s = semente;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

/** Manchas soltas (nuvens, camuflagem, brilho de galáxia). */
export function manchas(
  { g, l, a }: Folha,
  cores: readonly string[],
  quantas: number,
  raio: number,
  { semente = 7, borrada = false } = {},
) {
  const r = sorteio(semente);
  for (let i = 0; i < quantas; i += 1) {
    const cor = cores[i % cores.length] ?? '#ffffff';
    const [x, y, t] = [r() * l, r() * a, (0.5 + r()) * raio * a];
    for (const volta of [-l, 0, l]) {
      if (borrada) {
        const luz = g.createRadialGradient(x + volta, y, 0, x + volta, y, t);
        luz.addColorStop(0, cor);
        luz.addColorStop(1, `${cor}00`);
        g.fillStyle = luz;
      } else g.fillStyle = cor;
      g.beginPath();
      const inicio = i * 1.7;
      for (let k = 0; k < 14; k += 1) {
        const w = (k / 14) * Math.PI * 2;
        const raioAqui = borrada ? t : t * (0.7 + 0.3 * Math.sin(w * 3 + inicio));
        g.lineTo(x + volta + Math.cos(w) * raioAqui * 1.3, y + Math.sin(w) * raioAqui);
      }
      g.fill();
    }
  }
}

/** Linhas onduladas, uma dentro da outra. */
export function ondas({ g, l, a }: Folha, cor: string, linhas: number, grossura: number) {
  g.strokeStyle = cor;
  g.lineWidth = grossura * a;
  g.lineJoin = 'round';
  for (let i = 0; i < linhas; i += 1) {
    g.beginPath();
    for (let x = 0; x <= l; x += l / 160) {
      const w = (x / l) * Math.PI * 2;
      const onda = Math.sin(w * 5 + i * 1.9) * 0.035 + Math.sin(w * 9 - i * 2.6) * 0.022;
      g.lineTo(x, ((i + 0.5) / linhas + onda) * a);
    }
    g.stroke();
  }
}

/** Traços finos e quebrados, como circuito impresso ou raio. */
export function tracos(
  { g, l, a }: Folha,
  cor: string,
  quantos: number,
  grossura: number,
  semente = 3,
) {
  const r = sorteio(semente);
  g.strokeStyle = cor;
  g.lineWidth = grossura * a;
  for (let i = 0; i < quantos; i += 1) {
    let [x, y] = [r() * l, r() * a];
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 0; k < 5; k += 1) {
      x += (r() - 0.35) * 0.09 * l;
      y += (r() - 0.5) * 0.2 * a;
      g.lineTo(x, y);
    }
    g.stroke();
  }
}

/** Línguas de fogo subindo da frente para trás. */
export function chamas(folha: Folha, cor: string, base: number, altura: number, linguas = 9) {
  faixa(
    folha,
    cor,
    (graus) => base - altura * Math.abs(Math.sin((graus / 180) * Math.PI * linguas * 0.5)) ** 0.7,
    1,
  );
}

/** Quadradinhos de bandeirada entre duas alturas. */
export function xadrez({ g, l, a }: Folha, cor: string, de: number, ate: number, linhas: number) {
  const colunas = 36;
  const h = ((ate - de) * a) / linhas;
  g.fillStyle = cor;
  for (let j = 0; j < linhas; j += 1)
    for (let i = j % 2; i < colunas; i += 2)
      g.fillRect((i / colunas) * l, de * a + j * h, l / colunas, h);
}
