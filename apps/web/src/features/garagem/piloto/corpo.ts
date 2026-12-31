import type { Ponto3, VehicleSpec } from '@drs/contracts';
import {
  type BufferGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  type Material,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { montarCapacete } from './capacete';
import type { Capacete } from './capacetes';
import {
  bolha,
  type Campo,
  capsula,
  encostar,
  fecharVolta,
  fita,
  fundir,
  grade,
  prega,
  suave,
  tuboNaLinha,
} from './escultura';
import { type LugarNoCorpo, type Roupa, tecido, tecidoDoTronco } from './macacao';

/**
 * O piloto sentado no carro: capacete, macacão com as dobras de quem está
 * sentado, cintos e o apoio do pescoço. O mesmo corpo vale para a garagem e a
 * corrida. A ficha (ou lugar.ts, nos carros de 2026) diz onde fica a cabeça; o
 * resto sai dela.
 *
 * Tudo em metros do carro (frente +x, alto +y, direita +z). Os braços não são
 * daqui: saem de dentro dos `ombros` e seguram o volante (bracos.ts).
 */
export interface QuemSenta {
  cabeca: Ponto3;
  categoria: VehicleSpec['categoria'];
  capacete: { chave: string; desenho: Capacete };
  roupa: Roupa;
  /** Luvas (e botas) e cintos dos baús. */
  corDaLuva?: string | undefined;
  corDoCinto?: string | undefined;
  /** O centro do volante: no kart, os joelhos ficam dos dois lados dele. */
  volante: Ponto3;
  /** Carro de antes do apoio do pescoço (HANS): só a gola e os cintos. */
  antigo?: boolean | undefined;
  /** Num cockpit apertado, os ombros entram encolhidos (1 é a largura normal). */
  largura?: number | undefined;
  /** De longe: menos divisões na malha e pintura menor. */
  simples?: boolean | undefined;
}

export interface Corpo {
  grupo: Group;
  /** Gira com o capacete, em volta do centro da cabeça. */
  cabeca: Group;
  /** De onde saem os braços: esquerdo (z negativo) e direito. */
  ombros: readonly [Vector3, Vector3];
  macacao: MeshStandardMaterial;
  luva: MeshStandardMaterial;
}

type Tres = readonly [number, number, number];

const ESCURO = new MeshStandardMaterial({ name: 'piloto_gola', color: '#17181c', roughness: 0.9 });
const LUVA = new MeshStandardMaterial({ name: 'piloto_luva', color: '#15161a', roughness: 0.8 });
const CINTO = new MeshStandardMaterial({ name: 'piloto_cinto', color: '#1b1c21', roughness: 0.62 });
const CARBONO = new MeshPhysicalMaterial({
  name: 'piloto_apoio',
  color: '#101115',
  roughness: 0.42,
  clearcoat: 0.8,
  clearcoatRoughness: 0.15,
});
const METAL = new MeshStandardMaterial({
  name: 'piloto_metal',
  color: '#b9bdc4',
  roughness: 0.3,
  metalness: 0.9,
});

/** O mesmo material, na cor do traje: um por cor, para todos os carros. */
const tingidos = new Map<string, MeshStandardMaterial>();
function tingido(base: MeshStandardMaterial, cor: string | undefined) {
  if (!cor) return base;
  const chave = `${base.name}${cor}`;
  let material = tingidos.get(chave);
  if (!material) {
    material = base.clone();
    material.color.set(cor);
    tingidos.set(chave, material);
  }
  return material;
}

function juntar(partes: BufferGeometry[]) {
  const inteira = mergeGeometries(partes.map((g) => (g.index ? g.toNonIndexed() : g)));
  for (const parte of partes) parte.dispose();
  return inteira;
}

/** O ombro, a partir do centro da cabeça. A manga entra por aqui (bracos.ts). */
const OMBRO: Tres = [-0.05, -0.245, 0.178];
const ALTO_DO_TRONCO = -0.166;
/** A gola estica do pé até entrar por baixo do capacete: sem vão no queixo. */
const ALTURA_DA_GOLA = 1.35;
const PE_DA_GOLA = -0.196;
/** O capacete na medida dos ombros. */
const TAMANHO_DO_CAPACETE = 0.95;
/** As primeiras voltas fecham o buraco do pescoço, por dentro da gola. */
const VOLTAS_DO_PESCOCO = 3;

interface FormasDoCorpo {
  tronco: BufferGeometry;
  /** Onde cada ponto do desenho do macacão cai neste corpo. */
  lugar: LugarNoCorpo;
  gola: BufferGeometry;
  pescoco: BufferGeometry;
  cintos: BufferGeometry | null;
  carbono: BufferGeometry | null;
  metal: BufferGeometry | null;
  pernas: BufferGeometry | null;
  botas: BufferGeometry | null;
}

/** O corpo sem as dobras: onde o cinto encosta. */
function osso(quadril: Tres, noX: (k: number) => number, noY: (k: number) => number): Campo {
  const em = (k: number, x = 0, y = 0, z = 0): Tres => [noX(k) + x, noY(k) + y, z];
  const dosLados = (fazer: (lado: number) => Campo) => [fazer(1), fazer(-1)];
  return fundir(
    0.055,
    bolha(em(0.32), [0.114, 0.17, 0.158]),
    bolha(em(0.14, -0.005), [0.088, 0.1, 0.16]),
    bolha(em(0.62), [0.116, 0.17, 0.15]),
    bolha([quadril[0], quadril[1] + 0.03, 0], [0.13, 0.14, 0.172]),
    ...dosLados((z) => bolha(em(0.27, 0.05, 0, 0.075 * z), [0.058, 0.075, 0.08])),
    // A ombreira cobre a ponta da manga, e o começo do braço já aponta para o volante.
    ...dosLados((z) => bolha([OMBRO[0], OMBRO[1] + 0.006, 0.17 * z], [0.074, 0.072, 0.074])),
    ...dosLados((z) =>
      capsula([-0.045, -0.255, 0.178 * z], [-0.012, -0.29, 0.188 * z], 0.068, 0.06),
    ),
    ...dosLados((z) => capsula([-0.055, -0.175, 0.03 * z], [-0.055, -0.228, 0.145 * z], 0.052)),
  );
}

/** As dobras do pano, em metros para fora: quem senta amassa a barriga e a axila. */
function dobras(x: number, y: number, z: number, k: number) {
  const fora = Math.abs(z);
  const semente = z > 0 ? 3.1 : 17.7;
  const barriga = suave(0.38, 0.62, k) * prega(z * 5, (y + 0.5 * z * z) * 24 + x * 5, 4.2) * 0.014;
  const naAxila = Math.hypot(fora - 0.15, y + 0.33, (x - 0.03) * 0.7);
  const giro = Math.atan2(y + 0.33, 0.17 - fora);
  const axila = Math.exp(-((naAxila / 0.1) ** 2)) * prega(giro * 3.2, naAxila * 7, semente) * 0.015;
  const peito =
    suave(0.02, 0.2, k) *
    (1 - suave(0.5, 0.7, k)) *
    prega((fora * 0.9 + y * 0.55) * 17, (y - fora) * 5, semente + 5) *
    0.008;
  const ombro = suave(0.13, 0.2, fora) * prega((y * 0.8 + x * 0.6) * 22, z * 9, 8.8) * 0.007;
  return barriga + axila + peito + ombro - 0.005;
}

function esculpirTronco(
  campo: Campo,
  noX: (k: number) => number,
  fim: number,
  simples: boolean,
): Pick<FormasDoCorpo, 'tronco' | 'lugar'> {
  const [colunas, linhas] = simples ? [20, 14] : [112, 88];
  const alturaDe = (j: number) =>
    ALTO_DO_TRONCO +
    (fim - ALTO_DO_TRONCO) *
      (Math.max(0, j - VOLTAS_DO_PESCOCO) / (linhas - VOLTAS_DO_PESCOCO)) ** 1.55;
  const kEm = (y: number) => Math.min(1, Math.max(0, (y + 0.17) / (fim + 0.17)));
  // O capacete também faz sombra no peito.
  const comACabeca = fundir(0.01, campo, bolha([0, 0, 0], [0.14, 0.135, 0.125]));

  const pontos: Tres[] = [];
  const cores: number[] = [];
  for (let j = 0; j <= linhas; j += 1)
    for (let i = 0; i <= colunas; i += 1) {
      const a = (i / colunas) * Math.PI * 2 - Math.PI;
      const y = alturaDe(j);
      const k = kEm(y);
      const o: Tres = [noX(k), y, 0];
      const d: Tres = [Math.cos(a), 0, Math.sin(a)];
      const r = encostar(campo, o, d);
      const relevo = dobras(o[0] + d[0] * r, y, d[2] * r, k) * (r > 0.04 ? 1 : 0);
      const dentro = 1 - Math.min(1, j / VOLTAS_DO_PESCOCO);
      const raio = (r + relevo) * (1 - dentro) + 0.066 * dentro;
      const p: Tres = [o[0] + d[0] * raio, y - 0.004 * dentro, d[2] * raio];
      pontos.push(p);
      // Quanto céu cada ponto vê: menos nos vales e debaixo do queixo.
      let luz = 1 + Math.min(0, relevo) * 60;
      for (const passo of [0.03, 0.07, 0.12])
        luz -=
          Math.max(
            0,
            passo - comACabeca(p[0] + d[0] * passo, y + 0.5 * passo, p[2] + d[2] * passo),
          ) * 1.9;
      cores.push(...new Array<number>(3).fill(Math.min(1, Math.max(0.28, luz))));
    }
  const em = (i: number, j: number) => pontos[j * (colunas + 1) + i] ?? ([0, 0, 0] as const);
  const tronco = grade(colunas, linhas, em, (i, j) => [i / colunas, (alturaDe(j) - fim) * 1]);
  fecharVolta(tronco, colunas, linhas);
  const doDesenho = Array.from({ length: pontos.length }, (_, n) => [
    (n % (colunas + 1)) / colunas,
    Math.floor(n / (colunas + 1)) / linhas,
  ]);
  tronco.setAttribute('uv1', new Float32BufferAttribute(doDesenho.flat(), 2));
  tronco.setAttribute('color', new Float32BufferAttribute(cores, 3));

  const lugar: LugarNoCorpo = (u, v) => {
    const i = Math.min(colunas - 1, Math.floor(u * colunas));
    const j = Math.min(linhas - 1, Math.floor(v * linhas));
    const s = u * colunas - i;
    const t = v * linhas - j;
    const [a, b, c, d] = [em(i, j), em(i + 1, j), em(i, j + 1), em(i + 1, j + 1)];
    const misturar = (n: 0 | 1 | 2) =>
      (a[n] * (1 - s) + b[n] * s) * (1 - t) + (c[n] * (1 - s) + d[n] * s) * t;
    return [misturar(0), misturar(1), misturar(2)];
  };
  return { tronco, lugar };
}

/** O anel da gola, dobrado para fora, um pouco aberto na frente. */
function fazerGola(simples: boolean) {
  const colunas = simples ? 14 : 48;
  const perfil = [
    [0.086, -0.196],
    [0.08, -0.165],
    [0.077, -0.138],
    [0.0735, -0.133],
    [0.07, -0.138],
    [0.069, -0.165],
  ] as const;
  const linhas = perfil.length - 1;
  return fecharVolta(
    grade(
      colunas,
      linhas,
      (i, j) => {
        const a = (i / colunas) * Math.PI * 2 - Math.PI;
        const [r, y] = perfil[j] ?? [0, 0];
        const frente = Math.max(0, Math.cos(a)) ** 6;
        const solto = 1 + 0.05 * (prega(a * 2.2, y * 20, 1.5) - 0.4);
        return [
          -0.03 + Math.cos(a) * r * solto * 1.04,
          PE_DA_GOLA + (y - PE_DA_GOLA) * ALTURA_DA_GOLA - 0.014 * frente,
          Math.sin(a) * r * solto,
        ];
      },
      (i, j) => [(i / colunas) * 0.5, (j / linhas) * 0.08],
    ),
    colunas,
    linhas,
  );
}

const fazerPescoco = (simples: boolean) =>
  tuboNaLinha(
    [-0.21, -0.17, -0.13, -0.09, -0.06].map((y) => new Vector3(-0.045 - (y + 0.21) * -0.12, y, 0)),
    simples ? 10 : 28,
    (t, a) => 0.064 - 0.004 * t + (simples ? 0 : 0.003 * prega(a * 1.5, t * 7, 2)),
  );

/** Os cintos de seis pontas, o fecho e o apoio do pescoço, deitados no corpo. */
function amarrar(campo: Campo, quadril: Tres, antigo: boolean, simples: boolean) {
  const passos = simples ? 8 : 40;
  const [px, py] = [-0.02, -0.33];
  // Do fecho, na barriga, por cima do peito e do ombro até sumir nas costas.
  const fecho = -1.02;
  const noPeito =
    (de: number, ate: number, meio: (t: number) => number, meia: number, lado: number) =>
    (t: number, borda: number): readonly [Tres, Tres] => {
      const a = de + (ate - de) * t;
      const z = meio(t) * lado - borda * meia;
      return [
        [px, py, z],
        [Math.cos(a), Math.sin(a), 0],
      ];
    };
  const cintos: BufferGeometry[] = [];
  const carbono: BufferGeometry[] = [];
  const metal: BufferGeometry[] = [];
  const apoio = antigo ? 0 : 0.012;
  for (const lado of [1, -1]) {
    cintos.push(
      fita(
        campo,
        passos,
        noPeito(fecho, 2.3, (t) => 0.022 + 0.066 * suave(0, 0.55, t), 0.0245, lado),
        // Por cima do apoio do pescoço, onde ele existe.
        (t) => 0.004 + apoio * suave(0.36, 0.46, t),
        0.0032,
      ),
      // O da cintura: do fecho para o lado do quadril.
      fita(
        campo,
        simples ? 5 : 22,
        (t, borda) => {
          const a = (0.1 + 1.75 * t) * lado;
          const y = quadril[1] + 0.105 - 0.02 * t + borda * 0.0245 * lado;
          return [
            [quadril[0] - 0.03, y, 0],
            [Math.cos(a), 0, Math.sin(a)],
          ];
        },
        () => 0.005,
        0.0032,
      ),
    );
    // A fivela de regular, no meio do peito.
    metal.push(
      fita(
        campo,
        simples ? 1 : 4,
        noPeito(-0.42, -0.3, () => 0.066, 0.029, lado),
        () => 0.006,
        0.006,
      ),
    );
    if (antigo) continue;
    // As pernas do apoio, debaixo do cinto.
    carbono.push(
      fita(
        campo,
        simples ? 5 : 24,
        noPeito(0.12, 1.75, (t) => 0.078 + 0.012 * t, 0.031, lado),
        (t) => 0.002 + 0.003 * suave(0.7, 1, t),
        0.0105,
      ),
    );
    // A tira que segura o capacete no apoio.
    cintos.push(
      tuboNaLinha(
        new CatmullRomCurve3([
          new Vector3(-0.012, -0.062, 0.128 * lado),
          new Vector3(-0.075, -0.098, 0.118 * lado),
          new Vector3(-0.128, -0.128, 0.07 * lado),
        ]).getPoints(simples ? 2 : 8),
        simples ? 4 : 8,
        (_, a) => 0.0022 + 0.004 * Math.abs(Math.cos(a)),
      ),
    );
  }
  if (!antigo) {
    // A gola do apoio, em pé atrás do capacete.
    const colunas = simples ? 10 : 40;
    const cortes = [
      [0, 0],
      [0, 1],
      [0.5, 1.06],
      [1, 1],
      [1, 0],
    ] as const;
    carbono.push(
      grade(colunas, cortes.length - 1, (i, j) => {
        const u = (i / colunas) * 2 - 1;
        const b = u * 1.72;
        const [dentro, alto] = cortes[j] ?? [0, 0];
        const pe = -0.206 + 0.02 * Math.cos(b);
        const altura = 0.022 + 0.066 * (1 - Math.abs(u) ** 2.6);
        const r = 0.125 - dentro * 0.011 - alto * 0.012;
        return [-0.03 - Math.cos(b) * r, pe + altura * alto, -Math.sin(b) * r * 0.92];
      }),
    );
  }
  const direcao: Tres = [Math.cos(fecho), Math.sin(fecho), 0];
  const r = encostar(campo, [px, py, 0], direcao) + 0.012;
  const disco = (raio: number, alto: number, sobe: number) =>
    new CylinderGeometry(raio * 0.9, raio, alto, simples ? 10 : 32)
      .rotateZ(fecho - Math.PI / 2)
      .translate(px + direcao[0] * (r + sobe), py + direcao[1] * (r + sobe), 0);
  metal.push(disco(0.031, 0.016, 0), disco(0.021, 0.008, 0.011));
  return {
    cintos: juntar(cintos),
    carbono: carbono.length ? juntar(carbono) : null,
    metal: juntar(metal),
  };
}

/** A grossura da bota, do cano à ponta. */
const BOTA = [0.05, 0.049, 0.047, 0.043, 0.041, 0.034, 0.006];

/** No kart, sem carroceria em volta, as pernas aparecem. */
function fazerPernas(quadril: Tres, pega: Tres, chao: number, simples: boolean) {
  const passos = simples ? 8 : 48;
  const pernas: BufferGeometry[] = [];
  const botas: BufferGeometry[] = [];
  for (const lado of [1, -1]) {
    const joelho = new Vector3(pega[0] + 0.03, pega[1] - 0.17, 0.215 * lado);
    const tornozelo = new Vector3(pega[0] + 0.39, chao + 0.13, 0.17 * lado);
    const linha = new CatmullRomCurve3(
      [
        new Vector3(quadril[0] - 0.02, quadril[1] + 0.01, 0.085 * lado),
        new Vector3(quadril[0], quadril[1], 0.1 * lado).lerp(joelho, 0.5).setY(quadril[1] + 0.05),
        joelho,
        joelho
          .clone()
          .lerp(tornozelo, 0.5)
          .add(new Vector3(0.01, 0.01, 0)),
        tornozelo,
      ],
      false,
      'centripetal',
    ).getPoints(passos);
    pernas.push(
      tuboNaLinha(linha, simples ? 9 : 40, (t, a) => {
        const coxa = 0.09 - 0.026 * suave(0, 0.46, t);
        const canela = 0.012 * Math.exp(-(((t - 0.68) / 0.12) ** 2)) - 0.018 * suave(0.6, 1, t);
        const noJoelho = Math.exp(-(((t - 0.47) / 0.1) ** 2));
        const amassado = 0.35 + noJoelho + suave(0.82, 1, t);
        const relevo = simples
          ? 0
          : (prega(t * 26 + Math.cos(a) * 1.2, a * 0.9 + lado, 6.1) - 0.35) * 0.0075 * amassado;
        return coxa + canela + 0.005 * noJoelho * Math.cos(a) + relevo;
      }),
    );
    const cano = tornozelo.clone().lerp(linha[passos - 4] as Vector3, 0.9);
    botas.push(
      tuboNaLinha(
        [
          cano,
          tornozelo.clone().add(new Vector3(0.004, -0.02, 0)),
          tornozelo.clone().add(new Vector3(0.022, -0.052, 0)),
          tornozelo.clone().add(new Vector3(0.062, -0.042, 0)),
          tornozelo.clone().add(new Vector3(0.105, -0.004, 0)),
          tornozelo.clone().add(new Vector3(0.14, 0.034, 0)),
          tornozelo.clone().add(new Vector3(0.152, 0.048, 0)),
        ],
        simples ? 8 : 24,
        (t, a) => (BOTA[Math.round(t * 6)] ?? 0) * (1 - 0.18 * Math.abs(Math.cos(a))),
      ),
    );
  }
  return { pernas: juntar(pernas), botas: juntar(botas) };
}

/** Do pescoço para baixo, tudo medido a partir do centro da cabeça. */
function formasDoCorpo(
  altura: number,
  pega: Tres,
  kart: boolean,
  antigo: boolean,
  simples: boolean,
): FormasDoCorpo {
  // No monoposto ele vai deitado, com o quadril bem à frente; no kart, sentado.
  const quadril: Tres = [kart ? 0.13 : 0.3, 0.2 - altura, 0];
  const noX = (k: number) => quadril[0] * k ** 1.3 - 0.04 * (1 - k);
  const noY = (k: number) => -0.17 + (quadril[1] + 0.17) * k;
  const campo = osso(quadril, noX, noY);
  return {
    ...esculpirTronco(campo, noX, quadril[1], simples),
    gola: fazerGola(simples),
    pescoco: fazerPescoco(simples),
    ...(kart
      ? { cintos: null, carbono: null, metal: null }
      : amarrar(campo, quadril, antigo, simples)),
    ...(kart ? fazerPernas(quadril, pega, -altura, simples) : { pernas: null, botas: null }),
  };
}

/** A forma muda só com o lugar da cabeça e do volante: os dois carros da equipe usam a mesma. */
const prontas = new Map<string, FormasDoCorpo>();

export function sentarPiloto({
  cabeca: [x, y, z],
  categoria,
  capacete,
  roupa,
  corDaLuva,
  corDoCinto,
  volante,
  antigo = false,
  largura = 1,
  simples = false,
}: QuemSenta): Corpo {
  const grupo = new Group();
  grupo.name = 'piloto';
  const macacao = tecido(roupa.macacao);

  const pega: Tres = [volante[0] - x, volante[1] - y, volante[2] - z];
  const kart = categoria === 'KART';
  // Nos carros mais altos as pernas esticam no assoalho: o corpo é o mesmo.
  const altura = kart ? y : Math.min(y, 0.82);
  const chave =
    [altura, ...(kart ? pega : [])].map((n) => n.toFixed(3)).join() + [kart, antigo, simples];
  let formas = prontas.get(chave);
  if (!formas) {
    formas = formasDoCorpo(altura, pega, kart, antigo, simples);
    prontas.set(chave, formas);
  }

  const luva = tingido(LUVA, corDaLuva);
  const corpo = new Group();
  corpo.name = 'corpo';
  corpo.position.set(x, y, z);
  corpo.scale.z = largura;
  const vestir = (nome: string, forma: BufferGeometry | null, material: Material) => {
    if (!forma) return;
    const malha = new Mesh(forma, material);
    malha.name = nome;
    corpo.add(malha);
  };
  const postura = kart ? 'kart' : 'formula';
  vestir('tronco', formas.tronco, tecidoDoTronco(roupa, postura, formas.lugar, simples));
  vestir('gola', formas.gola, tecido(roupa.detalhe));
  vestir('pescoco', formas.pescoco, ESCURO);
  vestir('cintos', formas.cintos, tingido(CINTO, corDoCinto));
  vestir('apoio', formas.carbono, CARBONO);
  vestir('fivelas', formas.metal, METAL);
  vestir('pernas', formas.pernas, macacao);
  vestir('botas', formas.botas, luva);
  const cabeca = montarCapacete(capacete.chave, capacete.desenho, simples);
  cabeca.name = 'cabeca';
  cabeca.position.set(x, y, z);
  cabeca.scale.setScalar(TAMANHO_DO_CAPACETE);
  grupo.add(corpo, cabeca);
  // Formas e materiais são os mesmos em todos os carros: não são liberados com um deles.
  grupo.traverse((objeto) => {
    objeto.userData.compartilhado = true;
  });
  const [paraTras, abaixo, aoLado] = OMBRO;
  return {
    grupo,
    cabeca,
    ombros: [
      new Vector3(x + paraTras, y + abaixo, z - aoLado * largura),
      new Vector3(x + paraTras, y + abaixo, z + aoLado * largura),
    ],
    macacao,
    luva,
  };
}

/** A altura do centro da cabeça de quem está em pé (uns 1,75 m de piloto). */
const CABECA_EM_PE = 1.62;

/** Pernas e braços soltos, medidos a partir do centro da cabeça. */
function membrosEmPe(simples: boolean) {
  const passos = simples ? 8 : 40;
  const gomos = simples ? 9 : 32;
  const chao = -CABECA_EM_PE;
  const [pernas, botas, bracos, maos]: BufferGeometry[][] = [[], [], [], []];
  const curva = (...pontos: Tres[]) =>
    new CatmullRomCurve3(
      pontos.map((p) => new Vector3(...p)),
      false,
      'centripetal',
    ).getPoints(passos);
  for (const lado of [1, -1]) {
    pernas?.push(
      tuboNaLinha(
        curva(
          [-0.02, -0.56, 0.085 * lado],
          [0, -0.84, 0.105 * lado],
          [0.012, -1.1, 0.12 * lado],
          [0, -1.32, 0.13 * lado],
          [-0.005, chao + 0.11, 0.135 * lado],
        ),
        gomos,
        (t) => 0.088 - 0.042 * suave(0, 1, t) + 0.006 * Math.exp(-(((t - 0.5) / 0.08) ** 2)),
      ),
    );
    botas?.push(
      tuboNaLinha(
        curva(
          [-0.008, chao + 0.15, 0.135 * lado],
          [-0.006, chao + 0.075, 0.136 * lado],
          [0.045, chao + 0.05, 0.14 * lado],
          [0.13, chao + 0.038, 0.147 * lado],
          [0.175, chao + 0.035, 0.15 * lado],
        ),
        gomos,
        (t) => 0.055 - 0.02 * suave(0.4, 0.92, t) - 0.03 * suave(0.92, 1, t),
      ),
    );
    bracos?.push(
      tuboNaLinha(
        curva(
          [-0.05, -0.245, 0.16 * lado],
          [-0.052, -0.34, 0.228 * lado],
          [-0.055, -0.54, 0.262 * lado],
          [-0.02, -0.7, 0.268 * lado],
          [0.008, -0.8, 0.268 * lado],
        ),
        gomos,
        (t) => 0.064 - 0.028 * suave(0, 1, t),
      ),
    );
    maos?.push(
      tuboNaLinha(
        curva(
          [0.006, -0.78, 0.268 * lado],
          [0.018, -0.835, 0.266 * lado],
          [0.028, -0.885, 0.262 * lado],
          [0.032, -0.92, 0.258 * lado],
        ),
        gomos,
        (t) => 0.036 + 0.01 * Math.sin(Math.PI * t) - 0.022 * suave(0.75, 1, t),
      ),
    );
  }
  return {
    pernas: juntar(pernas ?? []),
    botas: juntar(botas ?? []),
    bracos: juntar(bracos ?? []),
    maos: juntar(maos ?? []),
  };
}

const emPeProntas = new Map<boolean, ReturnType<typeof formasEmPe>>();

function formasEmPe(simples: boolean) {
  const quadril: Tres = [0, -0.62, 0];
  const noX = (k: number) => -0.04 * (1 - k);
  const noY = (k: number) => -0.17 + (quadril[1] + 0.17) * k;
  return {
    ...esculpirTronco(osso(quadril, noX, noY), noX, quadril[1], simples),
    gola: fazerGola(simples),
    pescoco: fazerPescoco(simples),
    ...membrosEmPe(simples),
  };
}

/** O piloto em pé, fora do carro (perfil): os pés em y 0, virado para +x. */
export function pilotoEmPe({
  capacete,
  roupa,
  corDaLuva,
  simples = false,
}: Pick<QuemSenta, 'capacete' | 'roupa' | 'corDaLuva' | 'simples'>): Group {
  let formas = emPeProntas.get(simples);
  if (!formas) {
    formas = formasEmPe(simples);
    emPeProntas.set(simples, formas);
  }
  const grupo = new Group();
  grupo.name = 'piloto-em-pe';
  const corpo = new Group();
  corpo.position.y = CABECA_EM_PE;
  const macacao = tecido(roupa.macacao);
  const luva = tingido(LUVA, corDaLuva);
  const vestir = (forma: BufferGeometry, material: Material) => {
    const malha = new Mesh(forma, material);
    malha.castShadow = true;
    corpo.add(malha);
  };
  vestir(formas.tronco, tecidoDoTronco(roupa, 'kart', formas.lugar, simples));
  vestir(formas.gola, tecido(roupa.detalhe));
  vestir(formas.pescoco, ESCURO);
  vestir(formas.pernas, macacao);
  vestir(formas.bracos, macacao);
  vestir(formas.botas, luva);
  vestir(formas.maos, luva);
  const cabeca = montarCapacete(capacete.chave, capacete.desenho, simples);
  cabeca.position.y = CABECA_EM_PE;
  cabeca.scale.setScalar(TAMANHO_DO_CAPACETE);
  grupo.add(corpo, cabeca);
  grupo.traverse((objeto) => {
    objeto.userData.compartilhado = true;
  });
  return grupo;
}
