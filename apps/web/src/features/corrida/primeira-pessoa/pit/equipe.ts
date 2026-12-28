// Pit stop em 3D: junta as partes. O motor da corrida só fala com este arquivo.
//
//   tempo.ts → postos.ts → objetos.ts → pessoas.ts → esqueleto.ts → malhas
//
// Tudo é conta de (cena do minigame, u): nada fica guardado de um quadro para o outro.
import * as THREE from 'three';
import { COR_DO_COMPOSTO, type CenaDoPitPop } from '../../ao-vivo/pitPop';
import { criarCenarioDoBox, type CenarioDoBox } from './cenario-do-box';
import { vestirEquipe, type Uniforme } from './corpo';
import { criarFaiscasDoBox } from './faiscas-do-box';
import { aplicarPose, criarOssos, criarPose } from './esqueleto';
import { criarFerramentas, type Ferramenta } from './ferramentas';
import { criarObjetos, moverObjetos } from './objetos';
import { type Contexto, posar } from './pessoas';
import { cabeNoBox, caminhoDo, entraEm, lugarDoPosto, POSTOS, voltaEm } from './postos';
import { criarQuadro, EQUIPE_SUMIU, lerParada } from './tempo';
import type {
  ColegaNoBox,
  LugarDoBox,
  ObjetoNoBox,
  ObjetosDoBox,
  QuadroDoPit,
  RodaNoBox,
} from './tipos';

export interface PedidoDaEquipe extends Uniforme {
  lugar: LugarDoBox;
  rodas: readonly RodaNoBox[];
}

export class EquipeNoBox3D {
  /** No quadro do box: as pessoas e as ferramentas (some fora da parada). */
  readonly grupo = new THREE.Group();
  readonly cenario: CenarioDoBox;
  readonly lugar: LugarDoBox;
  readonly rodas: readonly RodaNoBox[];
  /** A parada no último quadro: câmera, efeitos e som leem daqui. */
  readonly quadro: QuadroDoPit;
  readonly objetos: ObjetosDoBox = criarObjetos();
  private readonly q = criarQuadro();
  private readonly pose = criarPose();
  private readonly pessoas;
  private readonly caminhos;
  private readonly ferramentas;
  private readonly pecas: { objeto: ObjetoNoBox; ferramenta: Ferramenta }[] = [];
  private readonly contexto: Contexto;
  private readonly faiscas: ReturnType<typeof criarFaiscasDoBox> | null = null;

  constructor(pedido: PedidoDaEquipe) {
    const { lugar, rodas } = pedido;
    this.lugar = lugar;
    this.rodas = rodas;
    this.quadro = this.q;
    this.contexto = { q: this.q, objetos: this.objetos, rodas, garagem: lugar.garagem };
    this.grupo.name = 'equipe-do-box';
    const corpoDe = vestirEquipe(pedido);
    this.pessoas = POSTOS.map((posto) => {
      const { geometria, material } = corpoDe(posto);
      const malha = new THREE.SkinnedMesh(geometria, material);
      const ossos = criarOssos();
      malha.name = posto.id;
      malha.add(...ossos.slice(0, 1));
      // O repouso é lido das matrizes de mundo: elas têm de estar prontas antes do esqueleto.
      malha.updateMatrixWorld(true);
      malha.bind(new THREE.Skeleton(ossos), new THREE.Matrix4());
      malha.castShadow = malha.receiveShadow = true;
      // A caixa da malha é a da pose de repouso, na origem: não serve para cortar da tela.
      malha.frustumCulled = false;
      malha.visible = cabeNoBox(posto, lugar.fundo);
      this.grupo.add(malha);
      const onde = lugarDoPosto(posto, rodas, lugar.garagem, { x: 0, z: 0, rumo: 0 });
      return { posto, ossos, onde };
    });
    this.caminhos = POSTOS.map(() => ({ x: 0, z: 0, rumo: 0, andando: 0, andou: 0 }));

    this.ferramentas = criarFerramentas(pedido.nivel, pedido.cor);
    const por = (objeto: ObjetoNoBox | undefined, ferramenta: Ferramenta) => {
      if (!objeto) return;
      ferramenta.raiz.rotation.order = 'YXZ';
      this.grupo.add(ferramenta.raiz);
      this.pecas.push({ objeto, ferramenta });
    };
    rodas.forEach((r, i) => {
      por(this.objetos.pistolas[i], this.ferramentas.pistola(i));
      por(this.objetos.velhas[i], this.ferramentas.roda(r, 'velha'));
      por(this.objetos.novas[i], this.ferramentas.roda(r, 'nova'));
    });
    por(this.objetos.macacoFrente, this.ferramentas.macaco('frente'));
    por(this.objetos.macacoTras, this.ferramentas.macaco('tras'));
    if (lugar.fundo >= 5)
      for (const o of this.objetos.reservas) por(o, this.ferramentas.macaco('reserva'));

    if (pedido.nivel !== 'leve') {
      this.faiscas = criarFaiscasDoBox(rodas, pedido.nivel === 'medio' ? 140 : 240);
      this.grupo.add(this.faiscas.malha);
    }

    this.cenario = criarCenarioDoBox({ lugar, rodas, cor: pedido.cor });
    this.cenario.grupo.name = 'cenario-do-box';
    for (const g of [this.grupo, this.cenario.grupo]) {
      g.position.set(lugar.x, lugar.y, lugar.z);
      g.rotation.set(0, lugar.rumo, lugar.inclina, 'YZX');
    }
    this.grupo.visible = false;
  }

  /**
   * Leva a equipe até `u`. `cena` null = o minigame ainda não abriu (a equipe já espera). `largou`:
   * quando o carro anda, se o trânsito do pit lane o segura depois de liberado. `colega`: o outro
   * carro da equipe, se ele usa o box logo antes ou logo depois.
   * Devolve a parada neste instante, ou null se não há ninguém no box.
   */
  atualizar(
    cena: CenaDoPitPop | null,
    u: number,
    largou?: number,
    colega?: ColegaNoBox,
  ): QuadroDoPit | null {
    const { q, lugar, rodas } = this;
    lerParada(cena, u, rodas, q, largou);
    q.colega = colega;
    if (
      u < entraEm(colega) ||
      (q.saiu !== undefined && u > voltaEm(q.saiu, colega) + EQUIPE_SUMIU)
    ) {
      this.esconder();
      return null;
    }
    this.grupo.visible = true;
    if (cena)
      this.ferramentas.pintar(COR_DO_COMPOSTO[cena.dados.antigo], COR_DO_COMPOSTO[cena.dados.novo]);
    this.pessoas.forEach(({ onde }, i) => {
      const c = this.caminhos[i];
      if (c) caminhoDo(i, onde, lugar.garagem, lugar.fundo, u, q.saiu, c, colega);
    });
    moverObjetos(q, rodas, lugar.garagem, this.caminhos, this.objetos);
    for (const { objeto: o, ferramenta } of this.pecas) {
      const { raiz } = ferramenta;
      raiz.visible = o.visivel;
      raiz.position.set(o.x, o.y, o.z);
      raiz.rotation.set(o.tomba ?? 0, o.rumo, o.arfa);
      ferramenta.animar?.(o, u);
    }
    this.pessoas.forEach(({ posto, ossos, onde }, i) => {
      const c = this.caminhos[i];
      if (c) aplicarPose(ossos, posar(posto, onde, c, this.contexto, this.pose));
    });
    this.faiscas?.animar(q);
    this.cenario.animar?.(q);
    return q;
  }

  esconder() {
    this.grupo.visible = false;
  }
}
