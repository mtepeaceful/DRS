import { type Plano, ritmoDoReplay, roteiro, type Trecho } from '../primeira-pessoa/diretor';

/** De onde o replay foi pedido: diz para onde a tela volta. */
export type OrigemDoReplay = 'ao-vivo' | 'resultado';

const LENTA = 0.35;
const VOLTA = 5;

/**
 * O relógio do replay, um só para a pista de cima (2D) e para o 3D: a corrida de verdade
 * segue (ou espera) por trás com o relógio dela, que nunca é mexido aqui.
 */
export class LeitorDoReplay {
  ativo = false;
  relogio = 0;
  trecho: Trecho | null = null;
  plano: Plano | null = null;
  /** Muda a cada corte: a câmera do plano novo começa do zero. */
  corte = 0;
  pausado = false;
  lento = false;
  origem: OrigemDoReplay = 'ao-vivo';
  /** O carro em que a câmera está (o do lance, ou o outro piloto dele). */
  carro = 0;
  /** O 3D mostra o carro? (No nível leve só alguns têm modelo.) */
  naCena: (carro: number) => boolean = () => true;
  temTcam = true;

  private fila: readonly Trecho[] = [];
  private vez = 0;
  private planos: Plano[] = [];
  private readonly ouvintes = new Set<() => void>();
  private avisos = 0;

  /** Muda a cada aviso (para o React saber que tem de ler de novo). */
  readonly versao = () => this.avisos;
  readonly ouvir = (ouvinte: () => void) => {
    this.ouvintes.add(ouvinte);
    return () => void this.ouvintes.delete(ouvinte);
  };
  private avisar() {
    this.avisos += 1;
    for (const ouvinte of [...this.ouvintes]) ouvinte();
  }

  get temProximo() {
    return this.vez < this.fila.length - 1;
  }

  abrir(trechos: readonly Trecho[], origem: OrigemDoReplay = 'ao-vivo') {
    if (trechos.length === 0) return false;
    this.fila = trechos;
    this.origem = origem;
    this.ativo = true;
    this.pausado = this.lento = false;
    this.irAoTrecho(0);
    return true;
  }

  private irAoTrecho(qual: number) {
    const trecho = this.fila[qual];
    if (!trecho) {
      this.sair();
      return;
    }
    this.vez = qual;
    this.trecho = trecho;
    this.carro = trecho.carro;
    this.relogio = trecho.de;
    this.planos = roteiro(trecho, qual, this.temTcam);
    this.plano = this.planos[0] ?? null;
    this.corte += 1;
    this.avisar();
  }

  proximo() {
    this.irAoTrecho(this.vez + 1);
  }

  /** Volta uns segundos; no começo do trecho, recomeça dele. */
  voltar(segundos = VOLTA) {
    if (!this.trecho) return;
    this.relogio = Math.max(this.trecho.de, this.relogio - segundos);
    this.corte += 1;
    this.acharPlano();
    this.avisar();
  }

  pausar(pausado = !this.pausado) {
    this.pausado = pausado;
    this.avisar();
  }

  emCameraLenta(lento = !this.lento) {
    this.lento = lento;
    this.avisar();
  }

  /** O outro piloto do lance, se há um. */
  get outro() {
    const { trecho } = this;
    if (trecho?.alvo === undefined) return null;
    return this.carro === trecho.carro ? trecho.alvo : trecho.carro;
  }

  trocarDeCarro() {
    const { outro } = this;
    if (outro === null) return;
    this.carro = outro;
    this.corte += 1;
    this.avisar();
  }

  sair() {
    if (!this.ativo) return;
    this.ativo = false;
    this.trecho = this.plano = null;
    this.fila = [];
    this.corte += 1;
    this.avisar();
  }

  private acharPlano() {
    this.plano = this.planos.findLast((p) => this.relogio >= p.de) ?? null;
  }

  /** O relógio do replay anda `dt` segundos de tela. */
  andar(dt: number) {
    const { trecho } = this;
    if (!trecho || this.pausado) return;
    this.relogio += dt * (this.lento ? LENTA : ritmoDoReplay(trecho, this.relogio));
    if (this.relogio >= trecho.ate) {
      this.proximo();
      return;
    }
    const antes = this.plano;
    this.acharPlano();
    if (this.plano !== antes) this.corte += 1;
  }
}
