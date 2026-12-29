import {
  CABECALHO,
  CAMPO,
  type CarroNaSimulacao,
  lugarDoCarro,
  relogioDoSnapshot,
  SINAL,
} from '../contrato/snapshot';

/** Quanto do passado fica guardado (s de corrida), para a repetição. */
export const HISTORICO = 240;
/** Mais velho que isto (s), só uma foto a cada `ESPACO` s fica. */
const RECENTE = 2;
const ESPACO = 0.1;
/** Sem foto nova, segue em linha reta por este tempo (s) antes de desistir. */
const EXTRAPOLA = 0.25;

interface Foto {
  t: number;
  dados: Float32Array;
}

/** As fotos da simulação em ordem, e o carro em qualquer instante entre elas. */
export class Interpolador {
  private fotos: Foto[] = [];
  private ultima = 0;
  private epoca = 0;
  /** Até onde o passado já foi raleado. */
  private raleado = -Infinity;

  /** `comprimento` da volta (m); `devolver` recebe os blocos que não servem mais. */
  constructor(
    private readonly comprimento: number,
    private readonly devolver: (bloco: ArrayBuffer) => void = () => undefined,
  ) {}

  recomecar(epoca: number) {
    this.epoca = epoca;
    for (const foto of this.fotos) this.soltar(foto);
    this.fotos = [];
    this.ultima = 0;
    this.raleado = -Infinity;
  }

  guardar(dados: Float32Array) {
    const t = relogioDoSnapshot(dados);
    const antes = this.fotos.at(-1);
    if (dados[CABECALHO.epoca] !== this.epoca || (antes && t <= antes.t)) {
      this.soltar({ t, dados });
      return;
    }
    this.fotos.push({ t, dados });
  }

  /** Joga fora o que a tela não vai mais pedir. */
  esquecer(agora: number) {
    const { fotos } = this;
    if (!fotos.length || agora - RECENTE < this.raleado + 1) return;
    const ate = agora - RECENTE;
    const ficam: Foto[] = [];
    let anterior = -Infinity;
    for (const foto of fotos) {
      const velha = foto.t < ate;
      if (foto.t < agora - HISTORICO || (velha && foto.t < anterior + ESPACO - 1e-3)) {
        this.soltar(foto);
        continue;
      }
      if (velha) anterior = foto.t;
      ficam.push(foto);
    }
    this.fotos = ficam;
    this.ultima = 0;
    this.raleado = ate;
  }

  private soltar({ dados }: Foto) {
    this.devolver(dados.buffer as ArrayBuffer);
  }

  get comeco() {
    return this.fotos[0]?.t ?? Infinity;
  }

  get fim() {
    return this.fotos.at(-1)?.t ?? -Infinity;
  }

  /** Dá para responder neste instante? */
  tem(t: number) {
    // (O relógio da foto é gravado com menos casas que o da tela.)
    return t >= this.comeco - 1e-3 && t <= this.fim + EXTRAPOLA;
  }

  /** O carro no instante `t`, ou null fora do que está guardado. */
  carroEm(carro: number, t: number): CarroNaSimulacao | null {
    if (!this.tem(t)) return null;
    const k = this.indiceDe(t);
    const a = this.fotos[k];
    const b = this.fotos[k + 1];
    if (!a) return null;
    const i = lugarDoCarro(carro);
    if (i >= a.dados.length) return null;
    return b ? this.misturar(a, b, i, t) : this.seguir(a, i, t);
  }

  /** A última foto que não passa de `t`. */
  private indiceDe(t: number) {
    const { fotos } = this;
    let k = this.ultima;
    if ((fotos[k]?.t ?? Infinity) > t) k = 0;
    // Quase sempre é a mesma foto ou a seguinte; depois de um pulo, procura pela metade.
    let passos = 0;
    while (k + 1 < fotos.length && (fotos[k + 1]?.t ?? Infinity) <= t) {
      k += 1;
      passos += 1;
      if (passos < 8) continue;
      let alto = fotos.length;
      while (alto - k > 1) {
        const meio = (k + alto) >> 1;
        if ((fotos[meio]?.t ?? Infinity) <= t) k = meio;
        else alto = meio;
      }
      break;
    }
    this.ultima = k;
    return k;
  }

  private distancia(dados: Float32Array, i: number) {
    return (dados[i + CAMPO.volta] ?? 0) * this.comprimento + (dados[i + CAMPO.s] ?? 0);
  }

  private misturar(a: Foto, b: Foto, i: number, t: number) {
    const dt = b.t - a.t;
    const u = Math.min(1, Math.max(0, (t - a.t) / dt));
    const p = a.dados;
    const q = b.dados;
    const reto = (campo: number) => {
      const x = p[i + campo] ?? 0;
      return x + ((q[i + campo] ?? 0) - x) * u;
    };
    const d0 = this.distancia(p, i);
    const d1 = this.distancia(q, i);
    // As velocidades viram metros da volta (por dentro ou por fora o carro anda um pouco diferente).
    const v0 = p[i + CAMPO.velocidade] ?? 0;
    const v1 = q[i + CAMPO.velocidade] ?? 0;
    const media = ((v0 + v1) / 2) * dt;
    const ajuste = media > 0.01 ? (d1 - d0) / media : 1;
    // Mudou demais para ser andando (voltou ao lugar dele): não atravessa a pista voando.
    if (ajuste > 3 || ajuste < 0) {
      const foto = u < 0.5 ? a : b;
      return this.ler(
        foto.dados,
        i,
        this.distancia(foto.dados, i),
        (campo) => foto.dados[i + campo] ?? 0,
      );
    }
    const distancia = curva(d0, d1, v0 * ajuste * dt, v1 * ajuste * dt, u);
    return this.ler(u < 0.5 ? p : q, i, distancia, (campo) =>
      campo === CAMPO.giro ? angulo(p[i + campo] ?? 0, q[i + campo] ?? 0, u) : reto(campo),
    );
  }

  private seguir(a: Foto, i: number, t: number) {
    const passou = Math.min(EXTRAPOLA, t - a.t);
    const distancia = this.distancia(a.dados, i) + (a.dados[i + CAMPO.velocidade] ?? 0) * passou;
    return this.ler(a.dados, i, distancia, (campo) => a.dados[i + campo] ?? 0);
  }

  /** `discreto`: a foto mais perto, para o que não se mistura (marcha, sinais). */
  private ler(
    discreto: Float32Array,
    i: number,
    distancia: number,
    valor: (campo: number) => number,
  ): CarroNaSimulacao {
    const { comprimento } = this;
    const sinais = discreto[i + CAMPO.sinais] ?? 0;
    const tem = (sinal: number) => (sinais & sinal) !== 0;
    return {
      distancia,
      s: ((distancia % comprimento) + comprimento) % comprimento,
      lateralOffset: valor(CAMPO.lateralOffset),
      velocidade: valor(CAMPO.velocidade),
      speed: valor(CAMPO.speed),
      velocidadeLateral: valor(CAMPO.velocidadeLateral),
      aceleracao: valor(CAMPO.aceleracao),
      aceleracaoLateral: valor(CAMPO.aceleracaoLateral),
      giro: valor(CAMPO.giro),
      throttle: valor(CAMPO.throttle),
      brake: valor(CAMPO.brake),
      gear: discreto[i + CAMPO.gear] ?? 1,
      rpm: valor(CAMPO.rpm),
      slipRatio: valor(CAMPO.slipRatio),
      slipAngle: valor(CAMPO.slipAngle),
      bateria: valor(CAMPO.bateria),
      desgaste: valor(CAMPO.desgaste),
      temperatura: valor(CAMPO.temperatura),
      ersAtivo: tem(SINAL.ersAtivo),
      ativo: tem(SINAL.ativo),
      noPit: tem(SINAL.noPit),
      paradoNoBox: tem(SINAL.paradoNoBox),
      limitador: tem(SINAL.limitador),
      errando: tem(SINAL.errando),
      ladoALado: tem(SINAL.ladoALado),
    };
  }
}

/** Liga dois pontos respeitando a velocidade em cada um (Hermite). */
function curva(a: number, b: number, va: number, vb: number, u: number) {
  const u2 = u * u;
  const u3 = u2 * u;
  return (
    (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * va + (3 * u2 - 2 * u3) * b + (u3 - u2) * vb
  );
}

/** Mistura dois ângulos pelo caminho mais curto. */
function angulo(a: number, b: number, u: number) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * u;
}
