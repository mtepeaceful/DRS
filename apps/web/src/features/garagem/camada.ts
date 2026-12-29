import type { Linha, Projecao } from './projecao';

/**
 * Qual das camadas do carro recebe o adesivo, e quais pedaços de carbono estão
 * à vista. O carro tem uma peça por baixo da outra (a carenagem, o assoalho, o
 * fundo da entrada de ar): sem isto o adesivo colado na de cima aparecia também
 * na de baixo. Só números, sem three.js.
 */

/** Uma malha nas medidas do carro montado. */
export interface Superficie {
  pontos: Float32Array;
  /** Quatro por ponto: a direção (de −127 a 127) e se está à vista. */
  direcoes: Int8Array;
  indice: ArrayLike<number> | null;
}

// ---------- a camada do adesivo ----------

/** O adesivo é medido em LADO × LADO quadradinhos. */
export const LADO = 64;
/** Quantas camadas cabem num quadradinho; da sexta em diante não importa. */
const CAMADAS = 6;
/** O quadradinho recebe o adesivo sem conferir a camada (não deu para medir). */
export const SEM_MEDIDA = -9;
/** O quadradinho não é da camada em que o adesivo foi colado. */
export const FORA_DA_CAMADA = 9;
/** Superfície virada para longe do adesivo não recebe nada (o mesmo corte do shader). */
const DE_FRENTE = 0.3;
/** Quanto a peça pode fugir da inclinação dela por metro andado: uma quina, uma dobra. */
const DOBRA = 0.5;
/** Um degrau entre dois painéis, em metros. */
const DEGRAU = 0.01;
/** A que distância do ponto a peça ainda é a dele: ao colar pela lista ele chega um pouco fora. */
const PERTO = 0.25;
/** Uma fresta entre painéis, em quadradinhos, não interrompe o adesivo. */
const FRESTA = 3;

const em = (l: Linha, p: Float32Array, i: number) =>
  l[0] * (p[i] as number) + l[1] * (p[i + 1] as number) + l[2] * (p[i + 2] as number) + l[3];

/** De quantos em quantos triângulos a malha é repartida, para pular o que está longe do adesivo. */
const POR_BLOCO = 64 * 3;
const blocosDe = new WeakMap<Superficie, Float32Array>();

/** O centro e o raio de cada bloco de triângulos: medidos uma vez por malha. */
function blocosDa(superficie: Superficie, total: number) {
  let blocos = blocosDe.get(superficie);
  if (blocos) return blocos;
  const { pontos, indice } = superficie;
  blocos = new Float32Array(Math.ceil(total / POR_BLOCO) * 4);
  for (let b = 0; b * POR_BLOCO < total; b += 1) {
    const menor = [9, 9, 9];
    const maior = [-9, -9, -9];
    for (let t = b * POR_BLOCO; t < Math.min(total, (b + 1) * POR_BLOCO); t += 1) {
      const i = (indice ? (indice[t] as number) : t) * 3;
      for (let e = 0; e < 3; e += 1) {
        menor[e] = Math.min(menor[e] as number, pontos[i + e] as number);
        maior[e] = Math.max(maior[e] as number, pontos[i + e] as number);
      }
    }
    let raio = 0;
    for (let e = 0; e < 3; e += 1) {
      const [de, ate] = [menor[e] as number, maior[e] as number];
      blocos[b * 4 + e] = (de + ate) / 2;
      raio += ((ate - de) / 2) ** 2;
    }
    blocos[b * 4 + 3] = Math.sqrt(raio);
  }
  blocosDe.set(superficie, blocos);
  return blocos;
}

/** Todas as alturas de carroceria que cada quadradinho tem, viradas para o adesivo. */
function alturas(superficies: readonly Superficie[], { direita, cima, fora }: Projecao) {
  const achadas = new Float32Array(LADO * LADO * CAMADAS);
  /** Quanto a altura muda de um quadradinho para o seguinte, nos dois sentidos. */
  const subidas = new Float32Array(LADO * LADO * CAMADAS * 2);
  const quantas = new Uint8Array(LADO * LADO);
  const comprimento = Math.hypot(fora[0], fora[1], fora[2]);
  const corte = DE_FRENTE * 127 * 3 * comprimento;
  const u = [0, 0, 0];
  const v = [0, 0, 0];
  const w = [0, 0, 0];

  const longe = (linha: Linha, blocos: Float32Array, b: number) =>
    Math.abs(em(linha, blocos, b)) >
    0.5 + (blocos[b + 3] as number) * Math.hypot(linha[0], linha[1], linha[2]);

  for (const superficie of superficies) {
    const { pontos, direcoes, indice } = superficie;
    const total = indice ? indice.length : pontos.length / 3;
    const blocos = blocosDa(superficie, total);
    for (let t = 0; t + 2 < total; t += 3) {
      if (t % POR_BLOCO === 0) {
        const b = (t / POR_BLOCO) * 4;
        if (longe(fora, blocos, b) || longe(direita, blocos, b) || longe(cima, blocos, b)) {
          t += POR_BLOCO - 3;
          continue;
        }
      }
      let frente = 0;
      let dentro = false;
      for (let k = 0; k < 3; k += 1) {
        const i = indice ? (indice[t + k] as number) : t + k;
        w[k] = em(fora, pontos, i * 3);
        if (Math.abs(w[k] as number) < 0.5) dentro = true;
        frente +=
          (direcoes[i * 4] as number) * fora[0] +
          (direcoes[i * 4 + 1] as number) * fora[1] +
          (direcoes[i * 4 + 2] as number) * fora[2];
      }
      if (!dentro || frente < corte) continue;
      for (let k = 0; k < 3; k += 1) {
        const i = indice ? (indice[t + k] as number) : t + k;
        u[k] = (em(direita, pontos, i * 3) + 0.5) * LADO - 0.5;
        v[k] = (em(cima, pontos, i * 3) + 0.5) * LADO - 0.5;
      }
      const [u0, u1, u2] = u as [number, number, number];
      const [v0, v1, v2] = v as [number, number, number];
      const area = (u1 - u0) * (v2 - v0) - (u2 - u0) * (v1 - v0);
      if (Math.abs(area) < 1e-9) continue;
      const [w0, w1, w2] = w as [number, number, number];
      const subidaX = ((w1 - w0) * (v2 - v0) - (w2 - w0) * (v1 - v0)) / area;
      const subidaY = ((u1 - u0) * (w2 - w0) - (u2 - u0) * (w1 - w0)) / area;
      const x0 = Math.max(0, Math.ceil(Math.min(u0, u1, u2)));
      const x1 = Math.min(LADO - 1, Math.floor(Math.max(u0, u1, u2)));
      const y0 = Math.max(0, Math.ceil(Math.min(v0, v1, v2)));
      const y1 = Math.min(LADO - 1, Math.floor(Math.max(v0, v1, v2)));
      for (let y = y0; y <= y1; y += 1) {
        for (let x = x0; x <= x1; x += 1) {
          const b = ((x - u0) * (v2 - v0) - (u2 - u0) * (y - v0)) / area;
          const c = ((u1 - u0) * (y - v0) - (x - u0) * (v1 - v0)) / area;
          if (b < -1e-6 || c < -1e-6 || b + c > 1 + 1e-6) continue;
          const altura = w0 * (1 - b - c) + w1 * b + w2 * c;
          const qual = y * LADO + x;
          const n = quantas[qual] as number;
          if (Math.abs(altura) > 0.5 || n >= CAMADAS) continue;
          const onde = qual * CAMADAS + n;
          achadas[onde] = altura;
          subidas[onde * 2] = subidaX;
          subidas[onde * 2 + 1] = subidaY;
          quantas[qual] = n + 1;
        }
      }
    }
  }
  return { achadas, subidas, quantas };
}

/**
 * A altura da peça em que o adesivo foi colado, em cada quadradinho dele, na
 * medida da caixa (de −0,5 a 0,5). Sai do ponto tocado e vai andando pela
 * carroceria: chega aonde a peça chega, e nunca pula para a peça de baixo.
 */
export function camadaDoAdesivo(superficies: readonly Superficie[], projecao: Projecao) {
  const camada = new Float32Array(LADO * LADO).fill(FORA_DA_CAMADA);
  const { achadas, subidas, quantas } = alturas(superficies, projecao);
  const metros = (l: Linha) => 1 / Math.hypot(l[0], l[1], l[2]);
  const profundidade = metros(projecao.fora);
  const passoX = metros(projecao.direita) / LADO;
  const passoY = metros(projecao.cima) / LADO;

  const alturaDe = (qual: number) => (achadas[qual] as number) * profundidade;

  /** Destas alturas do quadradinho, a que menos foge do esperado: qual é e quanto foge. */
  const melhorDe = (quadradinho: number, foge: (qual: number) => number) => {
    let melhor = -1;
    let menosFoge = Number.POSITIVE_INFINITY;
    const primeira = quadradinho * CAMADAS;
    for (let k = primeira; k < primeira + (quantas[quadradinho] as number); k += 1) {
      const quanto = foge(k);
      if (quanto < menosFoge) [melhor, menosFoge] = [k, quanto];
    }
    return [melhor, menosFoge] as const;
  };

  // O ponto tocado fica no meio. Se caiu numa fresta, vale a peça vizinha.
  const meio = LADO / 2;
  let comeco = -1;
  let menor = PERTO;
  for (let y = meio - 4; y < meio + 4; y += 1) {
    for (let x = meio - 4; x < meio + 4; x += 1) {
      const longe = Math.hypot((x + 0.5 - meio) * passoX, (y + 0.5 - meio) * passoY);
      const [qual, foge] = melhorDe(y * LADO + x, (k) => Math.abs(alturaDe(k)));
      if (foge + longe < menor) [comeco, menor] = [qual, foge + longe];
    }
  }
  if (comeco === -1) return camada.fill(SEM_MEDIDA);

  const fila = [comeco];
  camada[Math.floor(comeco / CAMADAS)] = achadas[comeco] as number;
  for (let i = 0; i < fila.length; i += 1) {
    const daqui = fila[i] as number;
    const quadradinho = Math.floor(daqui / CAMADAS);
    const x = quadradinho % LADO;
    const y = (quadradinho - x) / LADO;
    for (const [dx, dy] of VIZINHOS) {
      for (let salto = 1; salto <= FRESTA; salto += 1) {
        const nx = x + dx * salto;
        const ny = y + dy * salto;
        if (nx < 0 || ny < 0 || nx >= LADO || ny >= LADO) break;
        const vizinho = ny * LADO + nx;
        if (camada[vizinho] !== FORA_DA_CAMADA) break;
        // Seguindo a inclinação das duas pontas chega-se na altura da mesma peça.
        // A peça de baixo fica longe disso, mesmo colada na beirada da de cima.
        const [qual, foge] = melhorDe(vizinho, (k) => {
          const subida =
            ((subidas[daqui * 2] as number) + (subidas[k * 2] as number)) * dx +
            ((subidas[daqui * 2 + 1] as number) + (subidas[k * 2 + 1] as number)) * dy;
          return Math.abs(alturaDe(k) - alturaDe(daqui) - (subida / 2) * salto * profundidade);
        });
        const andou = Math.hypot(dx * salto * passoX, dy * salto * passoY);
        if (foge <= Math.min(andou, 0.05) * DOBRA + DEGRAU) {
          camada[vizinho] = achadas[qual] as number;
          fila.push(qual);
          break;
        }
      }
    }
  }

  // Alarga um pouco: a beirada da peça passa do meio do último quadradinho.
  for (let volta = 0; volta < 2; volta += 1) {
    const antes = camada.slice();
    for (let y = 0; y < LADO; y += 1) {
      for (let x = 0; x < LADO; x += 1) {
        if (antes[y * LADO + x] !== FORA_DA_CAMADA) continue;
        let soma = 0;
        let achou = 0;
        for (const [dx, dy] of VIZINHOS) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= LADO || ny >= LADO) continue;
          const valor = antes[ny * LADO + nx] as number;
          if (valor === FORA_DA_CAMADA) continue;
          soma += valor;
          achou += 1;
        }
        if (achou) camada[y * LADO + x] = soma / achou;
      }
    }
  }
  return camada;
}

const VIZINHOS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
] as const;

// ---------- o carbono à vista ----------

/** A malha que mede a silhueta do carro, em metros. */
const PONTO = 0.02;
const COMPRIDO = 340;
const LARGO = 110;
const ALTO = 70;
/** O quanto uma peça pode ficar para dentro e ainda ser a de fora. */
const POR_CIMA = 0.02;

const coluna = (x: number) => Math.round((x + 3.4) / PONTO);

/** Só a carenagem de cima: assoalho, asas, braços da suspensão e cockpit ficam como são. */
function naCarenagem(x: number, y: number, z: number) {
  const lado = Math.abs(z);
  if (y < 0.36 || x > 2.1 || x < -1.75) return false;
  if ((x > 1.2 && lado > 0.2) || (x < -1.2 && lado > 0.22)) return false;
  return !(x > 0.05 && x < 1.05 && lado < 0.24 && y < 0.78);
}

/**
 * Anota, na quarta casa das direções, o que é carenagem à vista (127) e o que
 * não é (0). A pintura do carro inteiro cobre o carbono à vista; sem isso
 * sobravam pedaços pretos no meio da pintura.
 */
export function marcarCarenagem(todas: readonly Superficie[], marcar: readonly Superficie[]) {
  const deCima = new Float32Array(COMPRIDO * LARGO).fill(-9);
  const lados = [
    new Float32Array(COMPRIDO * ALTO).fill(-9),
    new Float32Array(COMPRIDO * ALTO).fill(-9),
  ] as const;

  const riscar = (
    mapa: Float32Array,
    altura: number,
    a: readonly [number, number, number],
    b: readonly [number, number, number],
    c: readonly [number, number, number],
  ) => {
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
    if (Math.abs(area) < 1e-9) return;
    const x0 = Math.max(0, Math.ceil(Math.min(a[0], b[0], c[0])));
    const x1 = Math.min(COMPRIDO - 1, Math.floor(Math.max(a[0], b[0], c[0])));
    const y0 = Math.max(0, Math.ceil(Math.min(a[1], b[1], c[1])));
    const y1 = Math.min(altura - 1, Math.floor(Math.max(a[1], b[1], c[1])));
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        const q = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / area;
        const r = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / area;
        if (q < -1e-6 || r < -1e-6 || q + r > 1 + 1e-6) continue;
        const valor = a[2] * (1 - q - r) + b[2] * q + c[2] * r;
        const onde = y * COMPRIDO + x;
        if (valor > (mapa[onde] as number)) mapa[onde] = valor;
      }
    }
  };

  for (const { pontos, indice } of todas) {
    const total = indice ? indice.length : pontos.length / 3;
    for (let t = 0; t + 2 < total; t += 3) {
      const cantos = [0, 1, 2].map((k) => {
        const i = (indice ? (indice[t + k] as number) : t + k) * 3;
        return [pontos[i], pontos[i + 1], pontos[i + 2]] as [number, number, number];
      }) as [[number, number, number], [number, number, number], [number, number, number]];
      const vista = (como: (p: [number, number, number]) => [number, number, number]) =>
        cantos.map(como) as typeof cantos;
      riscar(deCima, LARGO, ...vista(([x, y, z]) => [(x + 3.4) / PONTO, z / PONTO + LARGO / 2, y]));
      const meio = (cantos[0][2] + cantos[1][2] + cantos[2][2]) / 3;
      const sinal = meio >= 0 ? 1 : -1;
      riscar(
        lados[sinal > 0 ? 0 : 1],
        ALTO,
        ...vista(([x, y, z]) => [(x + 3.4) / PONTO, y / PONTO, z * sinal]),
      );
    }
  }

  /** O ponto mais de fora em volta: a malha é grossa e a carroceria, curva. */
  const deFora = (mapa: Float32Array, altura: number, x: number, y: number) => {
    let menor = Number.POSITIVE_INFINITY;
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        const [nx, ny] = [x + dx, y + dy];
        if (nx < 0 || ny < 0 || nx >= COMPRIDO || ny >= altura) continue;
        menor = Math.min(menor, mapa[ny * COMPRIDO + nx] as number);
      }
    }
    return menor;
  };

  for (const { pontos, direcoes } of marcar) {
    for (let i = 0; i < pontos.length / 3; i += 1) {
      const x = pontos[i * 3] as number;
      const y = pontos[i * 3 + 1] as number;
      const z = pontos[i * 3 + 2] as number;
      let aVista = 0;
      if (naCarenagem(x, y, z)) {
        const cima = (direcoes[i * 4 + 1] as number) / 127;
        const sinal = z >= 0 ? 1 : -1;
        const lado = ((direcoes[i * 4 + 2] as number) / 127) * sinal;
        const c = coluna(x);
        const porCima =
          cima > 0.25 &&
          y >= deFora(deCima, LARGO, c, Math.round(z / PONTO + LARGO / 2)) - POR_CIMA;
        const peloLado =
          lado > 0.25 &&
          z * sinal >= deFora(lados[sinal > 0 ? 0 : 1], ALTO, c, Math.round(y / PONTO)) - POR_CIMA;
        if (porCima || peloLado) aVista = 127;
      }
      direcoes[i * 4 + 3] = aVista;
    }
  }
}
