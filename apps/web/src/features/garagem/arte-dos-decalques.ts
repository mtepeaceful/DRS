/**
 * O desenho de cada adesivo num canvas: os feitos aqui saem de contas simples,
 * em branco (a cor vem da camada) ou nas cores próprias; os patrocinadores são
 * imagens de public/decalques. Fica fora de decalques.ts para a página poder
 * mostrar a miniatura sem carregar o three.js.
 */

/** O maior lado de um desenho, em pixels. */
export const LARGURA_DA_ARTE = 1000;
export const ALTURA_DA_ARTE = 500;

type Pincel = CanvasRenderingContext2D;

interface Desenhado {
  largura: number;
  altura: number;
  desenhar: (c: Pincel, largura: number, altura: number) => void;
}

const FONTE = 'italic 900 {t}px "Archivo Variable", "Arial Black", Arial, sans-serif';

function texto(palavra: string, largura: number, altura: number): Desenhado {
  return {
    largura,
    altura,
    desenhar(c) {
      c.font = FONTE.replace('{t}', String(altura));
      const medido = c.measureText(palavra).width;
      const tamanho = Math.min(altura, (altura * (largura * 0.94)) / Math.max(1, medido));
      c.font = FONTE.replace('{t}', String(Math.round(tamanho)));
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(palavra, largura / 2, altura / 2 + tamanho * 0.04);
    },
  };
}

function poligono(c: Pincel, pontos: readonly (readonly [number, number])[]) {
  c.beginPath();
  pontos.forEach(([x, y], i) => (i === 0 ? c.moveTo(x, y) : c.lineTo(x, y)));
  c.closePath();
  c.fill();
}

const FEITOS_AQUI: Record<string, Desenhado> = {
  drs: texto('DRS', 700, 260),
  listras: {
    largura: 1000,
    altura: 200,
    desenhar(c, l, a) {
      for (const [topo, grossura] of [
        [0.08, 0.42],
        [0.64, 0.22],
      ] as const) {
        poligono(c, [
          [a * 0.5 * (1 - topo), a * topo],
          [l, a * topo],
          [l - a * 0.5 * grossura, a * (topo + grossura)],
          [a * 0.5 * (1 - topo - grossura), a * (topo + grossura)],
        ]);
      }
    },
  },
  xadrez: {
    largura: 800,
    altura: 200,
    desenhar(c, l, a) {
      const lado = a / 4;
      for (let y = 0; y < 4; y += 1) {
        for (let x = 0; x < l / lado; x += 1) {
          if ((x + y) % 2 === 0) c.fillRect(x * lado, y * lado, lado, lado);
        }
      }
    },
  },
  estrela: {
    largura: 480,
    altura: 480,
    desenhar(c, l) {
      const meio = l / 2;
      poligono(
        c,
        Array.from({ length: 10 }, (_, i) => {
          const raio = i % 2 === 0 ? meio * 0.98 : meio * 0.4;
          const angulo = (i * Math.PI) / 5 - Math.PI / 2;
          return [meio + Math.cos(angulo) * raio, meio + Math.sin(angulo) * raio] as const;
        }),
      );
    },
  },
  raio: {
    largura: 800,
    altura: 260,
    desenhar(c, l, a) {
      poligono(c, [
        [0, a * 0.62],
        [l * 0.52, a * 0.06],
        [l * 0.47, a * 0.42],
        [l, a * 0.3],
        [l * 0.42, a * 0.96],
        [l * 0.48, a * 0.6],
      ]);
    },
  },
  chamas: {
    largura: 1000,
    altura: 360,
    desenhar(c, l, a) {
      const cores = c.createLinearGradient(0, 0, l, 0);
      cores.addColorStop(0, '#ffd23f');
      cores.addColorStop(0.5, '#ff7a1a');
      cores.addColorStop(1, '#e10600');
      c.fillStyle = cores;
      c.beginPath();
      c.moveTo(l, 0);
      for (const [ponta, y] of [
        [0.3, 0.08],
        [0.05, 0.4],
        [0.2, 0.68],
        [0.42, 0.94],
      ] as const) {
        c.quadraticCurveTo(l * (ponta + 0.3), a * (y - 0.06), l * ponta, a * y);
        c.quadraticCurveTo(l * (ponta + 0.34), a * (y + 0.05), l * 0.7, a * (y + 0.12));
      }
      c.lineTo(l, a);
      c.closePath();
      c.fill();
    },
  },
  coroa: {
    largura: 600,
    altura: 400,
    desenhar(c, l, a) {
      c.fillStyle = '#e8b84a';
      poligono(c, [
        [l * 0.1, a * 0.78],
        [l * 0.02, a * 0.2],
        [l * 0.28, a * 0.48],
        [l * 0.5, a * 0.04],
        [l * 0.72, a * 0.48],
        [l * 0.98, a * 0.2],
        [l * 0.9, a * 0.78],
      ]);
      c.fillRect(l * 0.1, a * 0.84, l * 0.8, a * 0.12);
    },
  },
  // As três faixas do capacete do Senna, sem nome nem logo.
  'faixas-do-capacete': {
    largura: 1000,
    altura: 240,
    desenhar(c, l, a) {
      ['#009c3b', '#ffd400', '#1d3f9e'].forEach((cor, i) => {
        c.fillStyle = cor;
        c.fillRect(0, (a * i) / 3, l, a / 3 + 1);
      });
    },
  },
};

const PATROCINADORES = new Set([
  'att',
  'cisco',
  'crowdstrike',
  'etihad',
  'gate',
  'mastercard',
  'microsoft',
  'okx',
  'oracle',
  'petronas',
  'shell',
  'visa',
]);

function feitoAqui(arte: string): Desenhado | null {
  const numero = /^numero-(\d{1,2})$/.exec(arte)?.[1];
  return numero ? texto(numero, 400, 340) : (FEITOS_AQUI[arte] ?? null);
}

/** Existe um desenho para este nome. */
export function temArte(arte: string) {
  return feitoAqui(arte) !== null || PATROCINADORES.has(arte);
}

const prontas = new Map<string, Promise<HTMLCanvasElement | HTMLImageElement>>();

/** O desenho do adesivo, uma vez só por nome. */
export function arteDoDecalque(arte: string) {
  let pronta = prontas.get(arte);
  if (!pronta) {
    pronta = preparar(arte);
    prontas.set(arte, pronta);
    // Se a rede falhar, o próximo pedido tenta de novo.
    pronta.catch(() => prontas.delete(arte));
  }
  return pronta;
}

/** O endereço do desenho, para uma <img> (os feitos aqui viram uma imagem na hora). */
export async function enderecoDaArte(arte: string) {
  if (PATROCINADORES.has(arte)) return enderecoDoPatrocinador(arte);
  const desenho = await arteDoDecalque(arte);
  return desenho instanceof HTMLCanvasElement ? desenho.toDataURL() : desenho.src;
}

function enderecoDoPatrocinador(arte: string) {
  return `/decalques/${arte}.webp`;
}

async function preparar(arte: string) {
  const feito = feitoAqui(arte);
  if (feito) {
    // Sem a fonte do site carregada, o texto sairia com outra letra.
    await document.fonts?.load(FONTE.replace('{t}', '100')).catch(() => undefined);
    const tela = document.createElement('canvas');
    tela.width = feito.largura;
    tela.height = feito.altura;
    const contexto = tela.getContext('2d');
    if (contexto) {
      contexto.fillStyle = '#ffffff';
      feito.desenhar(contexto, feito.largura, feito.altura);
    }
    return tela;
  }
  if (!PATROCINADORES.has(arte)) {
    throw new Error(`Adesivo sem desenho: ${arte}.`);
  }
  const imagem = new Image();
  imagem.src = enderecoDoPatrocinador(arte);
  await imagem.decode();
  return imagem;
}
