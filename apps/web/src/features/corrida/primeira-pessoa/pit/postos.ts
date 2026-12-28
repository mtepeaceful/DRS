// Pit stop em 3D: as 22 pessoas, onde cada uma fica e o caminho da garagem até lá.
import { giro, lerp, rumoPara, suave } from './contas';
import { EQUIPE_ENTRA, EQUIPE_VOLTA } from './tempo';
import { CANTOS, type ColegaNoBox, type Posto, type RodaNoBox } from './tipos';

/** A ordem é fixa: é a dos esqueletos, das malhas e das listas. */
export const POSTOS: readonly Posto[] = [
  ...(['pistola', 'tira', 'poe'] as const).flatMap((funcao) =>
    CANTOS.map((canto, roda) => ({
      id: `${funcao}-${canto}`,
      funcao,
      roda,
      lado: canto.endsWith('D') ? (1 as const) : (-1 as const),
    })),
  ),
  { id: 'macaco-frente', funcao: 'macaco-frente', lado: 0 },
  { id: 'macaco-tras', funcao: 'macaco-tras', lado: 0 },
  { id: 'estabiliza-D', funcao: 'estabiliza', lado: 1 },
  { id: 'estabiliza-E', funcao: 'estabiliza', lado: -1 },
  { id: 'asa-D', funcao: 'asa', lado: 1 },
  { id: 'asa-E', funcao: 'asa', lado: -1 },
  { id: 'reserva-frente', funcao: 'reserva', lado: 0 },
  { id: 'reserva-tras', funcao: 'reserva', lado: 0 },
  { id: 'chefe', funcao: 'chefe', lado: 0 },
  { id: 'vigia', funcao: 'vigia', lado: 0 },
];
export const indiceDo = (id: string) => POSTOS.findIndex((p) => p.id === id);

export interface OndeEsta {
  x: number;
  z: number;
  rumo: number;
}

/** Quem não encosta no carro só entra quando há espaço até a garagem. */
export const cabeNoBox = (p: Posto, fundo: number) =>
  fundo >= 5 || !['reserva', 'chefe', 'vigia'].includes(p.funcao);

/** Onde cada um espera o carro (e para onde olha). */
export function lugarDoPosto(
  p: Posto,
  rodas: readonly RodaNoBox[],
  garagem: 1 | -1,
  saida: OndeEsta,
) {
  const por = (x: number, z: number, olhaX: number, olhaZ: number) => {
    saida.x = x;
    saida.z = z;
    saida.rumo = rumoPara(olhaX - x, olhaZ - z);
    return saida;
  };
  const r = p.roda === undefined ? undefined : rodas[p.roda];
  if (r) {
    const s = Math.sign(r.z);
    const z = Math.abs(r.z);
    if (p.funcao === 'pistola') return por(r.x, s * (z + 1.12), r.x, 0);
    // Quem tira fica atrás da roda; quem põe, na frente: a velha e a nova andam para o mesmo
    // lado ao mesmo tempo e não se cruzam.
    if (p.funcao === 'tira') return por(r.x - 1.1, s * (z + 0.72), r.x, r.z);
    return por(r.x + 0.95, s * (z + 1.24), r.x, r.z);
  }
  const frente = p.id.endsWith('frente');
  switch (p.funcao) {
    case 'macaco-frente':
      return por(4.52, 0, 0, 0);
    case 'macaco-tras':
      // O carro passa por ali: espera do lado da garagem e entra atrás dele.
      return por(-4.64, garagem * 2.8, 0, garagem * 0.85);
    case 'estabiliza':
      return por(-0.1, p.lado * 1.42, -0.1, 0);
    case 'asa':
      return por(3.32, p.lado * 1.3, 2.72, p.lado * 0.62);
    case 'reserva':
      // Fora do caminho do macaco da frente, que sai para este lado.
      return por(frente ? 5.2 : -5.6, garagem * (frente ? 4.45 : 3.6), 0, 0);
    case 'chefe':
      return por(3, garagem * 3.7, 0, 0);
    default:
      return por(-3, garagem * 4.2, -12, 0);
  }
}

/** Um pé de quem anda. Distâncias a partir da porta; o chão não escorrega embaixo dele. */
export interface PeNoCaminho {
  /** De onde saiu e para onde vai (m até o posto) e quanto já andou de um para o outro (0 a 1). */
  de: number;
  ate: number;
  k: number;
  /** Os dois lugares no chão, no meio do caminho (o pé fica ao lado). */
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}
export interface Caminho extends OndeEsta {
  /** 0 = no posto, 1 = andando. */
  andando: number;
  /** Metros andados (para os passos). */
  andou: number;
  /** Quanto falta até o posto (0 = está nele) e o caminho inteiro (m). */
  falta?: number;
  longe?: number;
  /** De 0 (parado) a 1 (no ritmo), e em que ponto da passada (rad). */
  ritmo?: number;
  fase?: number;
  /** Voltando para a garagem, e o rumo do caminho (o do corpo vira aos poucos). */
  volta?: boolean;
  rumoDoCaminho?: number;
  /** Esquerdo e direito. */
  pes?: readonly [PeNoCaminho, PeNoCaminho];
}

const PORTA = { x: 0, z: 0 };
/** Um passo (m): na ida com pressa, na volta andando. */
const PASSO = { ida: 0.86, volta: 0.76 };
const VELOCIDADE = { ida: 2.5, volta: 2.1 };
/** Quanto leva para pegar o ritmo e para parar (s). */
const EMBALA = 0.45;

/** Metros andados em `t`: embala, segue no ritmo e freia até parar em `longe`. */
function andado(t: number, longe: number, v: number) {
  const dura = longe / v + EMBALA;
  if (t <= 0) return 0;
  if (t >= dura) return longe;
  const e = Math.min(t, dura - t);
  const rampa = e < EMBALA ? (v * e * e) / (2 * EMBALA) : v * (e - EMBALA / 2);
  return t < dura / 2 ? rampa : longe - rampa;
}
/**
 * Quanto a pessoa saiu do lugar dela durante a parada: a volta começa de onde ela ficou. Tem de
 * bater com o fim de cada função em pessoas.ts.
 */
function ondeFicou(p: Posto, garagem: 1 | -1, colega: ColegaNoBox | undefined, saida: Ponto2) {
  const por = (x: number, z: number) => {
    saida.x = x;
    saida.z = z;
  };
  switch (p.funcao) {
    case 'tira':
      return por(-0.32, p.lado * 0.17);
    case 'poe':
      return por(0, p.lado * 0.2);
    case 'macaco-frente':
      return por(1.13, garagem * 2.52);
    case 'macaco-tras':
      return colega && colega.chega > 0 ? por(0, 0) : por(0.77, garagem * -2.8);
    case 'estabiliza':
      return por(0, p.lado * 0.1);
    case 'asa':
      return por(0, p.lado * 0.25);
    default:
      return por(0, 0);
  }
}
/** O colega está no box: quem fica na frente do carro espera do lado. */
const FORA_DA_FRENTE = { x: 0.88, z: 2.62 };
interface Ponto2 {
  x: number;
  z: number;
}
const desvio: Ponto2 = { x: 0, z: 0 };

/**
 * Dentro da garagem a equipe espera em três fileiras, na ordem em que vai ficar no box: quem cruza
 * para o lado de lá na frente, quem fica do lado de cá, e os macacos e o chefe. Saem nessa ordem e
 * voltam na contrária: os caminhos não se cruzam e ninguém passa por dentro de ninguém.
 */
const DO_LADO = [
  'tira-T',
  'pistola-T',
  'poe-T',
  'estabiliza-',
  'tira-F',
  'pistola-F',
  'poe-F',
  'asa-',
];
const DE_FORA = [
  'reserva-tras',
  'macaco-tras',
  'vigia',
  'chefe',
  'macaco-frente',
  'reserva-frente',
];
const ENTRE_ELES = 0.66;
interface Vaga {
  fileira: number;
  x: number;
}
const vagas = (garagem: 1 | -1): readonly Vaga[] =>
  POSTOS.map(({ id, lado }) => {
    const lugar = DE_FORA.indexOf(id);
    if (lugar >= 0) return { fileira: 2, x: (lugar - 2.5) * ENTRE_ELES * 1.3 };
    const fileira = lado === garagem ? 1 : 0;
    return {
      fileira,
      x:
        (DO_LADO.indexOf(id.slice(0, -1)) - 3.5 + (fileira ? 0.25 : -0.25)) * ENTRE_ELES +
        (id.startsWith('asa') ? 0.4 : 0),
    };
  });
const VAGAS = { 1: vagas(1), [-1]: vagas(-1) } as Record<1 | -1, readonly Vaga[]>;
const NO_MEIO: Vaga = { fileira: 0, x: 0 };
/** Entre uma fileira e a outra (s), na ida e na volta. */
const FILEIRA = { ida: 0.85, volta: 0.75 };

/** Quando a equipe sai da garagem e quando volta: com o colega no box, ela já está ali. */
export const entraEm = (colega?: ColegaNoBox) =>
  colega && colega.chega < 0 ? Math.min(EQUIPE_ENTRA, colega.chega + EQUIPE_ENTRA) : EQUIPE_ENTRA;
export const voltaEm = (saiu: number, colega?: ColegaNoBox) =>
  colega && colega.chega > 0 ? Math.max(saiu, colega.saiu) : saiu;

/** No posto, ou indo e voltando da garagem. */
export function caminhoDo(
  i: number,
  posto: OndeEsta,
  garagem: 1 | -1,
  fundo: number,
  u: number,
  saiu: number | undefined,
  saida: Caminho,
  colega?: ColegaNoBox,
) {
  const p = POSTOS[i];
  const vaga = VAGAS[garagem][i] ?? NO_MEIO;
  // Quem ficou atrás do carro volta por último, por trás de todos, e para na porta.
  const ultimo =
    p?.funcao === 'macaco-tras' && saiu !== undefined && u > saiu && !(colega && colega.chega > 0);
  const fileira = ultimo ? -0.6 : vaga.fileira;
  const volta =
    saiu === undefined
      ? -1
      : u - voltaEm(saiu, colega) - EQUIPE_VOLTA - (2 - fileira) * FILEIRA.volta;
  const indo = volta > 0;
  desvio.x = desvio.z = 0;
  if (p && indo) ondeFicou(p, garagem, colega, desvio);
  else if (p?.funcao === 'macaco-frente' && colega && colega.chega < 0) {
    desvio.x = FORA_DA_FRENTE.x;
    desvio.z = garagem * FORA_DA_FRENTE.z;
  }
  const x = posto.x + desvio.x;
  const z = posto.z + desvio.z;
  PORTA.x = ultimo ? -3.4 : vaga.x;
  // No box apertado não há garagem para trás: as fileiras se juntam.
  PORTA.z = garagem * (fundo + 0.7 + fileira * (fundo >= 5 ? 1.2 : 0.3));
  const dx = x - PORTA.x;
  const dz = z - PORTA.z;
  const longe = Math.hypot(dx, dz);
  const andou = indo
    ? andado(volta, longe, VELOCIDADE.volta)
    : andado(u - entraEm(colega) - vaga.fileira * FILEIRA.ida, longe, VELOCIDADE.ida);
  const falta = indo ? andou : longe - andou;
  const daPorta = longe - falta;
  saida.x = lerp(PORTA.x, x, daPorta / longe);
  saida.z = lerp(PORTA.z, z, daPorta / longe);
  saida.andou = andou;
  saida.falta = falta;
  saida.longe = longe;
  // Na ida os dois últimos passos já são os do posto; na volta o corpo vira nos primeiros.
  saida.andando = suave(falta / 1.1);
  saida.volta = indo;
  saida.rumoDoCaminho = indo ? rumoPara(-dx, -dz) : rumoPara(dx, dz);
  saida.rumo = giro(posto.rumo, saida.rumoDoCaminho, saida.andando);

  // A passada: um pé cravado enquanto o outro anda dois passos. Conta a partir do posto, para os
  // dois pés chegarem (ou saírem) exatamente do lugar deles.
  const passo = indo ? PASSO.volta : PASSO.ida;
  const n = falta / passo;
  saida.ritmo = Math.min(1, falta * 2, (longe - falta) * 2);
  saida.fase = n * Math.PI;
  const pes = (saida.pes ??= [
    { de: 0, ate: 0, k: 0, x0: 0, z0: 0, x1: 0, z1: 0 },
    { de: 0, ate: 0, k: 0, x0: 0, z0: 0, x1: 0, z1: 0 },
  ]);
  for (let j = 0; j < 2; j += 1) {
    const pe = pes[j as 0 | 1];
    // O pé j pisa no posto e depois a 1 + j, 3 + j... passos dali; cada pisada dura um passo.
    const w = (n + 0.5 - j) / 2;
    const m = Math.max(0, Math.floor(w));
    // O primeiro passo é meio passo, a partir dos pés juntos.
    const k = m === 0 && j === 0 ? n * 2 : (w - m) * 2;
    pe.de = m === 0 ? 0 : (m * 2 + j - 1) * passo;
    pe.ate = (m * 2 + j + 1) * passo;
    pe.k = suave(k);
    const k0 = pe.de / longe;
    const k1 = pe.ate / longe;
    pe.x0 = x - dx * k0;
    pe.z0 = z - dz * k0;
    pe.x1 = x - dx * k1;
    pe.z1 = z - dz * k1;
  }
  return saida;
}
