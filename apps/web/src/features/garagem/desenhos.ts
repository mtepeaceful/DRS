import type { Area, Camada } from './tintas';

/**
 * Os desenhos das pinturas especiais, feitos num canvas e projetados na
 * carroceria pelo shader de tinta.ts. Cada canvas cobre o carro inteiro em
 * metros: de -2,8 m (asa traseira) a +2,8 m (bico). A vista de lado vai do
 * chão a 1,4 m; a de cima, de -1,1 m a +1,1 m de largura. As camadas são
 * desenhadas em ordem, uma por cima da outra.
 */

export type Vista = 'lado' | 'cima';

const COMPRIMENTO = 5.6;
const INICIO = -2.8;
const ALTURA = 1.4;
const LARGURA = 2.2;

interface Tela {
  contexto: CanvasRenderingContext2D;
  vista: Vista;
  /** O lado esquerdo do carro: o texto é espelhado para ler direito. */
  espelho: boolean;
  /** Pixels por metro. */
  escala: number;
  sortear: () => number;
}

function sorteio(semente: number) {
  let valor = semente;
  return () => {
    valor = (valor * 16807) % 2147483647;
    return valor / 2147483647;
  };
}

export function sementeDe(texto: string) {
  let valor = 7;
  for (const letra of texto) {
    valor = (valor * 31 + letra.charCodeAt(0)) % 2147483647;
  }
  return valor || 7;
}

/** Um ponto do carro (x, e y de lado ou z de cima) em pixels do canvas. */
function px(tela: Tela, x: number, v: number): [number, number] {
  const { width, height } = tela.contexto.canvas;
  const u = ((x - INICIO) / COMPRIMENTO) * width;
  const fracao = tela.vista === 'lado' ? v / ALTURA : (v + LARGURA / 2) / LARGURA;
  return [u, (1 - fracao) * height];
}

/** O retângulo da área em pixels: esquerda, topo, largura, altura. */
function retangulo(tela: Tela, area: Area) {
  const [x0, x1] = area.x;
  const [v0, v1] =
    tela.vista === 'lado' ? (area.y ?? [0, ALTURA]) : (area.z ?? [-LARGURA / 2, LARGURA / 2]);
  const [a, b] = px(tela, x0, v1);
  const [c, d] = px(tela, x1, v0);
  return { x: a, y: b, largura: c - a, altura: d - b };
}

function recortar(tela: Tela, area: Area, desenhar: () => void) {
  const r = retangulo(tela, area);
  const { contexto } = tela;
  contexto.save();
  contexto.beginPath();
  contexto.rect(r.x, r.y, r.largura, r.altura);
  contexto.clip();
  desenhar();
  contexto.restore();
}

function escolher<T>(lista: readonly T[], sortear: () => number): T {
  return lista[Math.floor(sortear() * lista.length) % lista.length] as T;
}

// ---------- camadas ----------

function estilhacos(tela: Tela, area: Area, camada: Extract<Camada, { tipo: 'estilhacos' }>) {
  const { contexto, escala, sortear } = tela;
  const r = retangulo(tela, area);
  const metros = (r.largura * r.altura) / (escala * escala);
  const quantidade = Math.round(camada.densidade * metros);
  const [menor, maior] = camada.tamanho;

  for (let i = 0; i < quantidade; i++) {
    const x = r.x + sortear() * r.largura;
    const y = r.y + sortear() * r.altura;
    const tamanho = (menor + sortear() * (maior - menor)) * escala;
    const giro = sortear() * Math.PI;
    const pontas = sortear() < 0.55 ? 3 : 4;
    contexto.beginPath();
    for (let k = 0; k < pontas; k++) {
      const angulo = giro + (k / pontas) * Math.PI * 2 + (sortear() - 0.5) * 0.9;
      const raio = tamanho * (0.5 + sortear() * 0.7) * (k % 2 ? 0.45 : 1);
      const ponto = [x + Math.cos(angulo) * raio, y + Math.sin(angulo) * raio] as const;
      if (k === 0) {
        contexto.moveTo(...ponto);
      } else {
        contexto.lineTo(...ponto);
      }
    }
    contexto.closePath();
    contexto.globalAlpha = 0.55 + sortear() * 0.45;
    contexto.fillStyle = escolher(camada.cores, sortear);
    contexto.fill();
  }
  contexto.globalAlpha = 1;
}

function estrela(contexto: CanvasRenderingContext2D, x: number, y: number, raio: number, giro = 0) {
  contexto.beginPath();
  for (let k = 0; k < 10; k++) {
    const angulo = giro - Math.PI / 2 + (k * Math.PI) / 5;
    const r = k % 2 ? raio * 0.42 : raio;
    contexto.lineTo(x + Math.cos(angulo) * r, y + Math.sin(angulo) * r);
  }
  contexto.closePath();
  contexto.fill();
}

function estrelas(tela: Tela, area: Area, camada: Extract<Camada, { tipo: 'estrelas' }>) {
  const { contexto, escala, sortear } = tela;
  const r = retangulo(tela, area);
  const raio = (camada.tamanho * escala) / 2;
  contexto.fillStyle = camada.cor;
  if (camada.arranjo === 'fila') {
    // Em fila ao longo do carro, como as sete estrelas do capacete.
    const passo = r.largura / camada.quantidade;
    for (let i = 0; i < camada.quantidade; i++) {
      estrela(contexto, r.x + passo * (i + 0.5), r.y + r.altura / 2, raio);
    }
    return;
  }
  if (camada.arranjo === 'grade') {
    // Fileiras desencontradas, como na bandeira.
    const passo = raio * 2.6;
    let fileira = 0;
    for (let y = r.y + passo / 2; y < r.y + r.altura; y += passo * 0.8, fileira++) {
      for (let x = r.x + passo / 2 + (fileira % 2) * (passo / 2); x < r.x + r.largura; x += passo) {
        estrela(contexto, x, y, raio);
      }
    }
    return;
  }
  for (let i = 0; i < camada.quantidade; i++) {
    const tamanho = raio * (0.6 + sortear() * 0.8);
    estrela(
      contexto,
      r.x + sortear() * r.largura,
      r.y + sortear() * r.altura,
      tamanho,
      (sortear() - 0.5) * 0.5,
    );
  }
}

function listras(tela: Tela, area: Area, camada: Extract<Camada, { tipo: 'listras' }>) {
  const { contexto, escala } = tela;
  const r = retangulo(tela, area);
  const largura = camada.largura * escala;
  const angulo = ((camada.angulo ?? 0) * Math.PI) / 180;
  const diagonal = Math.hypot(r.largura, r.altura);
  contexto.save();
  contexto.translate(r.x + r.largura / 2, r.y + r.altura / 2);
  contexto.rotate(angulo);
  let k = 0;
  for (let y = -diagonal; y < diagonal; y += largura, k++) {
    contexto.fillStyle = camada.cores[k % camada.cores.length] ?? '#ffffff';
    contexto.fillRect(-diagonal, y, diagonal * 2, largura + 0.5);
  }
  contexto.restore();
}

function hexagono(contexto: CanvasRenderingContext2D, x: number, y: number, raio: number) {
  contexto.beginPath();
  for (let k = 0; k < 6; k++) {
    const angulo = (Math.PI / 3) * k;
    contexto.lineTo(x + Math.cos(angulo) * raio, y + Math.sin(angulo) * raio);
  }
  contexto.closePath();
}

function hexagonos(tela: Tela, area: Area, camada: Extract<Camada, { tipo: 'hexagonos' }>) {
  const { contexto, escala, sortear } = tela;
  const r = retangulo(tela, area);
  const raio = (camada.tamanho * escala) / 2;
  const passoX = raio * 1.5;
  const passoY = raio * Math.sqrt(3);
  contexto.lineWidth = Math.max(1, raio * 0.12);
  let coluna = 0;
  for (let x = r.x; x < r.x + r.largura + raio; x += passoX, coluna++) {
    for (let y = r.y + (coluna % 2) * (passoY / 2); y < r.y + r.altura + raio; y += passoY) {
      hexagono(contexto, x, y, raio * 0.94);
      const cor = escolher(camada.cores, sortear);
      if (sortear() < camada.preenchidos) {
        contexto.fillStyle = cor;
        contexto.fill();
      } else {
        contexto.strokeStyle = cor;
        contexto.stroke();
      }
    }
  }
}

function circuito(tela: Tela, area: Area, camada: Extract<Camada, { tipo: 'circuito' }>) {
  const { contexto, escala, sortear } = tela;
  const r = retangulo(tela, area);
  const passo = 0.035 * escala;
  const metros = (r.largura * r.altura) / (escala * escala);
  const trilhas = Math.round(camada.densidade * metros);
  contexto.lineWidth = Math.max(1, 0.006 * escala);
  contexto.lineCap = 'round';
  for (let i = 0; i < trilhas; i++) {
    let x = r.x + Math.round((sortear() * r.largura) / passo) * passo;
    let y = r.y + Math.round((sortear() * r.altura) / passo) * passo;
    const cor = escolher(camada.cores, sortear);
    contexto.strokeStyle = cor;
    contexto.fillStyle = cor;
    contexto.beginPath();
    contexto.moveTo(x, y);
    let direcao = Math.floor(sortear() * 8);
    const segmentos = 2 + Math.floor(sortear() * 4);
    for (let s = 0; s < segmentos; s++) {
      const angulo = (direcao * Math.PI) / 4;
      const tamanho = passo * (1 + Math.floor(sortear() * 5));
      x += Math.round(Math.cos(angulo)) * tamanho;
      y += Math.round(Math.sin(angulo)) * tamanho;
      contexto.lineTo(x, y);
      direcao = (direcao + (sortear() < 0.5 ? 1 : 7)) % 8;
    }
    contexto.stroke();
    contexto.beginPath();
    contexto.arc(x, y, contexto.lineWidth * 1.6, 0, Math.PI * 2);
    contexto.fill();
  }
}

function planta(tela: Tela, area: Area, camada: Extract<Camada, { tipo: 'planta' }>) {
  const { contexto, escala, sortear } = tela;
  const r = retangulo(tela, area);
  contexto.strokeStyle = camada.cor;
  contexto.fillStyle = camada.cor;
  // Grade fina de papel milimetrado.
  contexto.globalAlpha = 0.35;
  contexto.lineWidth = 1;
  const grade = 0.1 * escala;
  contexto.beginPath();
  for (let x = r.x; x < r.x + r.largura; x += grade) {
    contexto.moveTo(x, r.y);
    contexto.lineTo(x, r.y + r.altura);
  }
  for (let y = r.y; y < r.y + r.altura; y += grade) {
    contexto.moveTo(r.x, y);
    contexto.lineTo(r.x + r.largura, y);
  }
  contexto.stroke();
  // Peças desenhadas: círculos com eixo, retângulos e cotas.
  contexto.globalAlpha = 0.9;
  contexto.lineWidth = Math.max(1, 0.005 * escala);
  const pecas = Math.round(((r.largura * r.altura) / (escala * escala)) * camada.densidade);
  for (let i = 0; i < pecas; i++) {
    const x = r.x + sortear() * r.largura;
    const y = r.y + sortear() * r.altura;
    const tamanho = (0.04 + sortear() * 0.14) * escala;
    contexto.beginPath();
    if (sortear() < 0.45) {
      contexto.arc(x, y, tamanho, 0, Math.PI * 2);
      contexto.moveTo(x - tamanho * 1.3, y);
      contexto.lineTo(x + tamanho * 1.3, y);
      contexto.moveTo(x, y - tamanho * 1.3);
      contexto.lineTo(x, y + tamanho * 1.3);
    } else if (sortear() < 0.6) {
      contexto.rect(x, y, tamanho * 2, tamanho * 0.8);
    } else {
      // Cota: linha com marcas nas pontas.
      const fim = x + tamanho * 3;
      contexto.moveTo(x, y);
      contexto.lineTo(fim, y);
      contexto.moveTo(x, y - tamanho * 0.3);
      contexto.lineTo(x, y + tamanho * 0.3);
      contexto.moveTo(fim, y - tamanho * 0.3);
      contexto.lineTo(fim, y + tamanho * 0.3);
    }
    contexto.stroke();
  }
  contexto.globalAlpha = 1;
}

function unionJack(tela: Tela, area: Area) {
  const { contexto } = tela;
  const r = retangulo(tela, area);
  const azul = '#012169';
  const vermelho = '#c8102e';
  const branco = '#ffffff';
  const espessura = r.altura / 5;
  contexto.fillStyle = azul;
  contexto.fillRect(r.x, r.y, r.largura, r.altura);
  const diagonal = (largura: number, cor: string) => {
    contexto.strokeStyle = cor;
    contexto.lineWidth = largura;
    contexto.beginPath();
    contexto.moveTo(r.x, r.y);
    contexto.lineTo(r.x + r.largura, r.y + r.altura);
    contexto.moveTo(r.x + r.largura, r.y);
    contexto.lineTo(r.x, r.y + r.altura);
    contexto.stroke();
  };
  diagonal(espessura * 1.2, branco);
  diagonal(espessura * 0.45, vermelho);
  contexto.fillStyle = branco;
  contexto.fillRect(r.x, r.y + r.altura / 2 - espessura, r.largura, espessura * 2);
  contexto.fillRect(r.x + r.largura / 2 - espessura, r.y, espessura * 2, r.altura);
  contexto.fillStyle = vermelho;
  contexto.fillRect(r.x, r.y + r.altura / 2 - espessura * 0.6, r.largura, espessura * 1.2);
  contexto.fillRect(r.x + r.largura / 2 - espessura * 0.6, r.y, espessura * 1.2, r.altura);
}

function pinceladas(tela: Tela, area: Area, camada: Extract<Camada, { tipo: 'pinceladas' }>) {
  const { contexto, escala, sortear } = tela;
  const r = retangulo(tela, area);
  contexto.fillStyle = camada.cor;
  for (let i = 0; i < camada.quantidade; i++) {
    // Um traço de pincel: começa grosso e afina, com uma curva só.
    const x0 = r.x + sortear() * r.largura;
    const y0 = r.y + sortear() * r.altura;
    const comprimento = (0.25 + sortear() * 0.6) * escala;
    const angulo = (sortear() - 0.5) * 1.6;
    const curva = (sortear() - 0.5) * comprimento * 0.8;
    const grossura = (0.03 + sortear() * 0.06) * escala;
    const x1 = x0 + Math.cos(angulo) * comprimento;
    const y1 = y0 + Math.sin(angulo) * comprimento;
    const cx = (x0 + x1) / 2 - Math.sin(angulo) * curva;
    const cy = (y0 + y1) / 2 + Math.cos(angulo) * curva;
    const passos = 40;
    for (let k = 0; k <= passos; k++) {
      const t = k / passos;
      const x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1;
      const y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * y1;
      const raio = grossura * (1 - t * 0.85) * (0.85 + sortear() * 0.3);
      contexto.beginPath();
      contexto.arc(x, y, raio, 0, Math.PI * 2);
      contexto.fill();
    }
  }
}

function bordado(tela: Tela, area: Area, camada: Extract<Camada, { tipo: 'bordado' }>) {
  const { contexto, escala, sortear } = tela;
  const r = retangulo(tela, area);
  contexto.strokeStyle = camada.cor;
  contexto.fillStyle = camada.cor;
  contexto.lineWidth = Math.max(1, 0.006 * escala);
  contexto.lineCap = 'round';
  const passo = camada.tamanho * escala;
  // Volutas em espelho, como o bordado de uma bota de caubói.
  for (let x = r.x + passo / 2; x < r.x + r.largura; x += passo) {
    for (let y = r.y + passo / 2; y < r.y + r.altura; y += passo) {
      for (const lado of [-1, 1]) {
        contexto.beginPath();
        for (let k = 0; k <= 60; k++) {
          const t = k / 60;
          const angulo = t * Math.PI * 3;
          const raio = passo * 0.42 * (1 - t * 0.8);
          contexto.lineTo(x + lado * Math.cos(angulo) * raio, y + Math.sin(angulo) * raio * 0.8);
        }
        contexto.stroke();
      }
      // Pontinhos de costura entre as volutas.
      for (let k = 0; k < 6; k++) {
        contexto.beginPath();
        contexto.arc(
          x + (sortear() - 0.5) * passo * 0.9,
          y + passo * 0.45,
          contexto.lineWidth * 0.9,
          0,
          Math.PI * 2,
        );
        contexto.fill();
      }
    }
  }
}

function faixa(tela: Tela, area: Area, camada: Extract<Camada, { tipo: 'faixa' }>) {
  const r = retangulo(tela, area);
  tela.contexto.fillStyle = camada.cor;
  tela.contexto.fillRect(r.x, r.y, r.largura, r.altura);
}

function texto(tela: Tela, area: Area, camada: Extract<Camada, { tipo: 'texto' }>) {
  const { contexto } = tela;
  const r = retangulo(tela, area);
  contexto.save();
  contexto.translate(r.x + r.largura / 2, r.y + r.altura / 2);
  if (tela.espelho && tela.vista === 'lado') {
    contexto.scale(-1, 1);
  }
  if (tela.vista === 'cima') {
    // De cima, o texto corre ao longo do carro, lido de trás para a frente.
    contexto.rotate(0);
  }
  let tamanho = r.altura;
  contexto.font = `${camada.italico ? 'italic ' : ''}900 ${tamanho}px "Arial Black", Arial, sans-serif`;
  const medida = contexto.measureText(camada.texto).width;
  if (medida > r.largura) {
    tamanho *= r.largura / medida;
    contexto.font = `${camada.italico ? 'italic ' : ''}900 ${tamanho}px "Arial Black", Arial, sans-serif`;
  }
  contexto.textAlign = 'center';
  contexto.textBaseline = 'middle';
  contexto.fillStyle = camada.cor;
  contexto.fillText(camada.texto, 0, tamanho * 0.04);
  contexto.restore();
}

function ondas(tela: Tela, area: Area, camada: Extract<Camada, { tipo: 'ondas' }>) {
  const { contexto, escala, sortear } = tela;
  const r = retangulo(tela, area);
  contexto.lineWidth = camada.grossura * escala;
  contexto.lineCap = 'round';
  for (let i = 0; i < camada.quantidade; i++) {
    const y0 = r.y + sortear() * r.altura;
    const amplitude = (0.03 + sortear() * 0.12) * escala;
    const comprimento = (0.8 + sortear() * 1.6) * escala;
    const fase = sortear() * Math.PI * 2;
    contexto.strokeStyle = escolher(camada.cores, sortear);
    contexto.beginPath();
    for (let x = r.x; x <= r.x + r.largura; x += 4) {
      const y = y0 + Math.sin(((x - r.x) / comprimento) * Math.PI * 2 + fase) * amplitude;
      contexto.lineTo(x, y);
    }
    contexto.stroke();
  }
}

function arcoIris(tela: Tela, area: Area) {
  const { contexto } = tela;
  const r = retangulo(tela, area);
  const gradiente = contexto.createLinearGradient(r.x, r.y, r.x, r.y + r.altura);
  const cores = ['#ff3b6b', '#ff9f1c', '#ffe14d', '#3ddc84', '#2bb3ff', '#7b5cff'];
  cores.forEach((cor, i) => gradiente.addColorStop(i / (cores.length - 1), cor));
  contexto.fillStyle = gradiente;
  contexto.fillRect(r.x, r.y, r.largura, r.altura);
}

function xadrez(tela: Tela, area: Area, camada: Extract<Camada, { tipo: 'xadrez' }>) {
  const { contexto, escala } = tela;
  const r = retangulo(tela, area);
  const lado = camada.tamanho * escala;
  for (let i = 0; i * lado < r.largura; i++) {
    for (let j = 0; j * lado < r.altura; j++) {
      contexto.fillStyle = camada.cores[(i + j) % 2] ?? '#ffffff';
      contexto.fillRect(r.x + i * lado, r.y + j * lado, lado + 0.5, lado + 0.5);
    }
  }
}

function rosetas(tela: Tela, area: Area, camada: Extract<Camada, { tipo: 'rosetas' }>) {
  const { contexto, escala } = tela;
  const r = retangulo(tela, area);
  const passo = camada.tamanho * escala;
  let k = 0;
  for (let y = r.y + passo / 2; y < r.y + r.altura + passo / 2; y += passo) {
    for (let x = r.x + passo / 2; x < r.x + r.largura + passo / 2; x += passo, k++) {
      // Flor de oito pétalas dentro de um losango, como nos azulejos peranakan.
      contexto.fillStyle = camada.cores[k % camada.cores.length] ?? '#ffffff';
      for (let p = 0; p < 8; p++) {
        const angulo = (p * Math.PI) / 4;
        contexto.beginPath();
        contexto.ellipse(
          x + Math.cos(angulo) * passo * 0.2,
          y + Math.sin(angulo) * passo * 0.2,
          passo * 0.17,
          passo * 0.07,
          angulo,
          0,
          Math.PI * 2,
        );
        contexto.fill();
      }
      contexto.strokeStyle = camada.cores[(k + 1) % camada.cores.length] ?? '#ffffff';
      contexto.lineWidth = Math.max(1, passo * 0.03);
      contexto.beginPath();
      contexto.moveTo(x, y - passo * 0.48);
      contexto.lineTo(x + passo * 0.48, y);
      contexto.lineTo(x, y + passo * 0.48);
      contexto.lineTo(x - passo * 0.48, y);
      contexto.closePath();
      contexto.stroke();
    }
  }
}

function desenharCamada(tela: Tela, camada: Camada) {
  const area = camada.area ?? { x: [INICIO, INICIO + COMPRIMENTO] };
  if (camada.vista && camada.vista !== tela.vista) {
    return;
  }
  recortar(tela, area, () => {
    switch (camada.tipo) {
      case 'estilhacos':
        return estilhacos(tela, area, camada);
      case 'estrelas':
        return estrelas(tela, area, camada);
      case 'listras':
        return listras(tela, area, camada);
      case 'hexagonos':
        return hexagonos(tela, area, camada);
      case 'circuito':
        return circuito(tela, area, camada);
      case 'planta':
        return planta(tela, area, camada);
      case 'union-jack':
        return unionJack(tela, area);
      case 'pinceladas':
        return pinceladas(tela, area, camada);
      case 'bordado':
        return bordado(tela, area, camada);
      case 'faixa':
        return faixa(tela, area, camada);
      case 'texto':
        return texto(tela, area, camada);
      case 'ondas':
        return ondas(tela, area, camada);
      case 'arco-iris':
        return arcoIris(tela, area);
      case 'xadrez':
        return xadrez(tela, area, camada);
      case 'rosetas':
        return rosetas(tela, area, camada);
    }
  });
}

/** Desenha as camadas de uma pintura numa vista. */
export function desenharCamadas(
  camadas: readonly Camada[],
  vista: Vista,
  espelho: boolean,
  semente: number,
) {
  const tela = document.createElement('canvas');
  tela.width = 1536;
  tela.height = vista === 'lado' ? 384 : 600;
  const contexto = tela.getContext('2d');
  if (contexto) {
    const tela2d: Tela = {
      contexto,
      vista,
      espelho,
      escala: tela.width / COMPRIMENTO,
      // A mesma semente nos dois lados: o desenho fica igual dos dois lados.
      sortear: sorteio(semente),
    };
    for (const camada of camadas) {
      desenharCamada(tela2d, camada);
    }
  }
  return tela;
}
