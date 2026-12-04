import type { CSSProperties } from 'react';

/**
 * Onde está a cabeça em cada retrato, medido à mão sobre a foto inteira.
 * x e y: centro da cabeça; altura: do alto da cabeça (ou do boné) ao queixo;
 * proporcao: largura ÷ altura da foto. Tudo em fração da foto (0 a 1).
 */
export interface Foco {
  x: number;
  y: number;
  altura: number;
  proporcao: number;
}

function foco(x: number, y: number, altura: number, largura: number, alturaDaFoto: number): Foco {
  return { x, y, altura, proporcao: largura / alturaDaFoto };
}

// Chave: nome do arquivo no Wikimedia Commons, com espaços.
const FOCOS: Record<string, Foco> = {
  // Grid de 2026
  'Alex Albon at the Melbourne Walk during the 2026 Australian Grand Prix (028A8626) (cropped).jpg':
    foco(0.45, 0.32, 0.48, 1492, 1990),
  '2026-08-23 Motorsport, Formel 1, Großer Preis der Niederlande 2026 STP 3010 (cropped2).jpg':
    foco(0.55, 0.225, 0.39, 1795, 2546),
  'Arvid Lindblad at the Red Bull Fan Zone – Crown Riverwalk, Melbourne (028A7869) (cropped).jpg':
    foco(0.5, 0.28, 0.53, 3590, 5035),
  'Carlos Sainz at the 83rd Venice FILM festival-9 (cropped).jpg': foco(0.5, 0.32, 0.3, 1805, 2351),
  'Charles Leclerc at the 2026 Cannes Film Festival (cropped).jpg': foco(
    0.52,
    0.275,
    0.39,
    1504,
    2007,
  ),
  'Alonso-68 (24710447098).jpg': foco(0.48, 0.195, 0.27, 3456, 5184),
  'Franco Colapinto at the Melbourne Walk during the 2026 Australian Grand Prix (028A8698) cropped.jpg':
    foco(0.48, 0.265, 0.43, 2463, 3696),
  'Gabriel Bortoleto at the Melbourne Walk during the 2026 Australian Grand Prix (028A8581) cropped.jpg':
    foco(0.5, 0.275, 0.39, 1899, 2849),
  'KingsLeonSilverstne040724 (28 of 112) (53838006028) (cropped).jpg': foco(
    0.5,
    0.195,
    0.35,
    1331,
    1599,
  ),
  'Isack Hadjar at the Melbourne Walk during the 2026 Australian Grand Prix (028A8753) (cropped).jpg':
    foco(0.48, 0.26, 0.48, 2533, 3419),
  '2025 Japan GP - Aston Martin - Lance Stroll - Fanzone Stage (cropped).jpg': foco(
    0.47,
    0.175,
    0.31,
    1539,
    1944,
  ),
  '2024-08-25 Motorsport, Formel 1, Großer Preis der Niederlande 2024 STP 3968 by Stepro (cropped2).jpg':
    foco(0.5, 0.22, 0.4, 1234, 1521),
  '2025 Japan GP - Ferrari - Lewis Hamilton - Fanzone Stage (cropped).jpg': foco(
    0.52,
    0.175,
    0.31,
    1068,
    1678,
  ),
  'Liam Lawson at the Red Bull Fan Zone – Crown Riverwalk, Melbourne (028A7795).jpg': foco(
    0.45,
    0.335,
    0.57,
    3542,
    5313,
  ),
  '2024-08-25 Motorsport, Formel 1, Großer Preis der Niederlande 2024 STP 3973 by Stepro (medium crop).jpg':
    foco(0.5, 0.21, 0.32, 1728, 2282),
  '2026 Chinese GP - Nico Hulkenberg (cropped).jpg': foco(0.48, 0.35, 0.6, 600, 900),
  '2025 Japan GP - Haas - Oliver Bearman - Thursday (cropped).jpg': foco(
    0.45,
    0.21,
    0.38,
    1428,
    2218,
  ),
  '2026 Chinese GP - Oscar Piastri (cropped) (cropped).jpg': foco(0.48, 0.225, 0.35, 1589, 2118),
  'Pierre Gasly 2017 Malaysia.jpg': foco(0.62, 0.25, 0.4, 800, 1067),
  'Rafael Câmara in 2022.jpg': foco(0.45, 0.335, 0.57, 1024, 1156),
  'Sergio Pérez 2019 (cropped).jpg': foco(0.55, 0.265, 0.43, 475, 634),
  'Valtteri Bottas at the 2026 Adelaide Motorsport Festival (028A7556).jpg': foco(
    0.5,
    0.36,
    0.58,
    3865,
    5797,
  ),
  // Fichas da história em que o rosto foge do alto da foto
  'Nico Rosberg obtuvo el segundo lugar.jpg': foco(0.6, 0.5, 0.26, 640, 960),
  'Token2049 JensonButton 08102026.jpg': foco(0.48, 0.35, 0.24, 4213, 5904),
  'F12019 Schloss Gabelhofen (22) (cropped).jpg': foco(0.45, 0.285, 0.53, 641, 816),
  'Emerson Fittipaldi in 2020 (cropped).JPG': foco(0.5, 0.335, 0.53, 687, 964),
};

const ZOOM_MAXIMO = 2.5;

function limitar(valor: number, minimo: number, maximo: number) {
  return Math.min(Math.max(valor, minimo), maximo);
}

function porcentagem(valor: number) {
  return `${Number((valor * 100).toFixed(2))}%`;
}

export function focoDaFoto(pagina: string): Foco | undefined {
  const arquivo = pagina.split('/File:')[1];

  if (!arquivo) {
    return undefined;
  }

  try {
    return FOCOS[decodeURIComponent(arquivo).replaceAll('_', ' ')];
  } catch {
    return undefined;
  }
}

/**
 * Posiciona a foto dentro de um quadro de proporção conhecida (largura ÷ altura) para que a cabeça
 * fique centrada e ocupe cerca de `cabeca` da altura do quadro, sem deixar sobra nas bordas.
 * O quadro precisa de `position: relative` e `overflow: hidden`.
 */
export function enquadrar(foco: Foco, quadro: number, cabeca: number): CSSProperties {
  // Fração da foto que aparece no quadro em "cover", antes do zoom.
  const visivelX = foco.proporcao > quadro ? quadro / foco.proporcao : 1;
  const visivelY = foco.proporcao > quadro ? 1 : foco.proporcao / quadro;
  const zoom = limitar(cabeca / (foco.altura / visivelY), 1, ZOOM_MAXIMO);
  const larguraVisivel = visivelX / zoom;
  const alturaVisivel = visivelY / zoom;
  const esquerda = limitar(foco.x - larguraVisivel / 2, 0, 1 - larguraVisivel);
  const topo = limitar(foco.y - alturaVisivel / 2, 0, 1 - alturaVisivel);

  return {
    position: 'absolute',
    maxWidth: 'none',
    width: porcentagem(1 / larguraVisivel),
    height: porcentagem(1 / alturaVisivel),
    left: porcentagem(-esquerda / larguraVisivel),
    top: porcentagem(-topo / alturaVisivel),
  };
}
