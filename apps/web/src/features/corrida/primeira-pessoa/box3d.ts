import * as THREE from 'three';
import type { CenaDoPitPop } from '../ao-vivo/pitPop';
import { COR_DO_COMPOSTO } from '../ao-vivo/pitPop';

/**
 * A equipe de box dentro do 3D da corrida: o Pit Pop sem corte. O carro para
 * na vaga, os mecânicos (feitos de caixas, leves) levantam o carro, tiram as
 * rodas velhas e põem as novas no MESMO tempo do minigame (CenaDoPitPop), e o
 * carro sai. Tudo no relógio da corrida.
 *
 * O "quadro do box": origem no meio do carro parado, x para a frente do carro,
 * z para o lado (o mesmo do carro: rotation.y = rumo).
 */

const cl = (v: number) => Math.min(1, Math.max(0, v));
const sai = (t: number) => 1 - (1 - cl(t)) ** 3;
const suave = (t: number) => {
  const v = cl(t);
  return v * v * (3 - 2 * v);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

interface Pessoa {
  raiz: THREE.Group;
  corpo: THREE.Group;
  bracos: THREE.Group;
}

// Gente de ~1,75 m: pernas, tronco (macacão), capacete e braços em cápsulas.
const PERNAS = new THREE.CapsuleGeometry(0.15, 0.55, 3, 8).scale(1, 1, 1.5).translate(0, 0.43, 0);
const TRONCO = new THREE.CapsuleGeometry(0.19, 0.38, 3, 10)
  .scale(0.85, 1, 1.25)
  .translate(0, 1.12, 0);
const CABECA = new THREE.SphereGeometry(0.15, 14, 10).scale(1, 1.08, 1).translate(0, 1.6, 0);
const BRACO = new THREE.CapsuleGeometry(0.055, 0.46, 2, 6)
  .rotateZ(Math.PI / 2)
  .translate(0.28, 0, 0);
const PISTOLA = new THREE.BoxGeometry(0.22, 0.12, 0.12).translate(0.6, 0, 0);

function criarPessoa(roupa: THREE.Material, capacete: THREE.Material, preto: THREE.Material) {
  const raiz = new THREE.Group();
  const corpo = new THREE.Group();
  const pernas = new THREE.Mesh(PERNAS, preto);
  const tronco = new THREE.Mesh(TRONCO, roupa);
  const cabeca = new THREE.Mesh(CABECA, capacete);
  const bracos = new THREE.Group();
  bracos.position.set(0.02, 1.36, 0);
  for (const lado of [-1, 1]) {
    const b = new THREE.Mesh(BRACO, preto);
    b.position.z = lado * 0.25;
    bracos.add(b);
  }
  corpo.add(pernas, tronco, cabeca, bracos);
  raiz.add(corpo);
  for (const m of [pernas, tronco, cabeca]) m.castShadow = true;
  return { raiz, corpo, bracos };
}

/** Põe a pessoa em (x, z) do quadro do box, olhando para `olha` (rad, 0 = frente do carro). */
function pose(p: Pessoa, x: number, z: number, olha: number, agachado: number, bracos: number) {
  p.raiz.position.set(x, 0, z);
  p.raiz.rotation.y = olha;
  // Agachado: o corpo desce e as pernas dobram (as pernas "somem" no chão).
  p.corpo.position.y = -0.42 * agachado;
  p.corpo.rotation.z = -0.25 * agachado;
  // Braços: de 0 (para baixo) a 1 (esticados para a frente).
  p.bracos.rotation.z = lerp(-1.35, -0.05, bracos);
}

export interface RodaNoBox {
  /** Onde fica a roda no carro (m, no quadro do box). */
  x: number;
  z: number;
  /** A roda da cena do minigame que corresponde a esta (índice de CenaDoPitPop). */
  daCena: number;
}

export class EquipeNoBox3D {
  readonly grupo = new THREE.Group();
  private readonly arma: Pessoa[] = [];
  private readonly tira: Pessoa[] = [];
  private readonly poe: Pessoa[] = [];
  private readonly macacoFrente: Pessoa;
  private readonly macacoTras: Pessoa;
  private readonly velhos: THREE.Group[] = [];
  private readonly novos: THREE.Group[] = [];
  private readonly tintaVelha: THREE.MeshStandardMaterial;
  private readonly tintaNova: THREE.MeshStandardMaterial;

  constructor(
    cor: string,
    private readonly raioDaRoda: number,
    /** Lado das garagens no quadro do box (+1 ou -1 em z). */
    readonly ladoDaGaragem: number,
  ) {
    // Macacão na cor da equipe (um pouco mais escura, como o tecido), mangas e calça escuras.
    const roupa = new THREE.MeshStandardMaterial({
      color: new THREE.Color(cor).multiplyScalar(0.82),
      roughness: 0.75,
    });
    const capacete = new THREE.MeshStandardMaterial({
      color: '#15161a',
      roughness: 0.25,
      metalness: 0.3,
    });
    const preto = new THREE.MeshStandardMaterial({ color: '#1b1c21', roughness: 0.85 });
    const borracha = new THREE.MeshStandardMaterial({ color: '#141416', roughness: 0.9 });
    this.tintaVelha = new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.6 });
    this.tintaNova = new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.6 });
    const nova = () => criarPessoa(roupa, capacete, preto);
    for (let i = 0; i < 4; i += 1) {
      const comArma = nova();
      const pistola = new THREE.Mesh(PISTOLA, preto);
      pistola.position.set(0, 0, 0);
      comArma.bracos.add(pistola);
      this.arma.push(comArma);
      this.tira.push(nova());
      this.poe.push(nova());
    }
    this.macacoFrente = nova();
    this.macacoTras = nova();
    // O pneu: o eixo é z (de lado), com a faixa do composto no flanco de fora.
    const r = raioDaRoda;
    const pneu = new THREE.CylinderGeometry(r, r, 0.38, 22).rotateX(Math.PI / 2);
    const faixa = new THREE.TorusGeometry(r * 0.78, 0.022, 6, 28);
    const criarPneu = (tinta: THREE.Material) => {
      const g = new THREE.Group();
      const corpo = new THREE.Mesh(pneu, borracha);
      corpo.castShadow = true;
      g.add(corpo);
      for (const lado of [-1, 1]) {
        const f = new THREE.Mesh(faixa, tinta);
        f.position.z = lado * 0.195;
        g.add(f);
      }
      return g;
    };
    for (let i = 0; i < 4; i += 1) {
      this.velhos.push(criarPneu(this.tintaVelha));
      this.novos.push(criarPneu(this.tintaNova));
    }
    this.grupo.add(
      ...[...this.arma, ...this.tira, ...this.poe, this.macacoFrente, this.macacoTras].map(
        (p) => p.raiz,
      ),
      ...this.velhos,
      ...this.novos,
    );
    this.grupo.visible = false;
  }

  /** O carro parado: o quadro do box no mundo. */
  colocar(x: number, y: number, z: number, rumo: number) {
    this.grupo.position.set(x, y, z);
    this.grupo.rotation.set(0, rumo, 0);
  }

  /**
   * Anda a equipe até `u` (o tempo da cena: 0 = a equipe começa). Devolve quanto
   * o carro está levantado (m) e quais rodas do carro aparecem.
   */
  atualizar(cena: CenaDoPitPop, u: number, rodas: readonly RodaNoBox[]) {
    this.grupo.visible = true;
    this.tintaVelha.color.set(COR_DO_COMPOSTO[cena.dados.antigo]);
    this.tintaNova.color.set(COR_DO_COMPOSTO[cena.dados.novo]);
    const parado = cena.parado(u);
    const liberado = cena.liberado;
    const desce = cena.macacosDescem;
    // Entram da garagem um pouco antes do carro chegar e voltam depois que ele sai.
    const entra = suave((u + 2.2) / 1.1);
    const volta = liberado === undefined ? 0 : suave((u - liberado - 0.7) / 1.2);
    const fora = Math.max(1 - entra, volta);
    const naParede = (z: number) => lerp(z, this.ladoDaGaragem * 4.6, fora);
    // Quem fica do lado da pista espera mais longe e só chega perto quando o carro para.
    const chegou = sai((u + 0.25) / 0.3);
    const levantado =
      u < 0 || !parado
        ? 0
        : sai(u / 0.18) * (desce === undefined ? 1 : 1 - suave((u - desce) / 0.18));
    const aparece: boolean[] = [];

    rodas.forEach((r, i) => {
      const arma = this.arma[i];
      const tira = this.tira[i];
      const poe = this.poe[i];
      const velho = this.velhos[i];
      const novo = this.novos[i];
      if (!arma || !tira || !poe || !velho || !novo) return;
      const lado = Math.sign(r.z) || 1;
      const doLadoDaPista = lado !== this.ladoDaGaragem;
      const longe = doLadoDaPista ? (1 - chegou) * 1.3 : 0;
      const estado = cena.roda(r.daCena);
      const { solta, encaixou } = estado;
      const borda = Math.abs(r.z) + 0.25;
      const noChao = this.raioDaRoda;
      // Quem aperta: ajoelhado do lado da roda, a pistola na porca.
      const armaZ = lado * (borda + 0.55 + longe);
      pose(
        arma,
        r.x,
        naParede(armaZ),
        lado > 0 ? -Math.PI / 2 : Math.PI / 2,
        u > -0.4 && parado ? 1 : u >= -0.4 && u < 0 ? 0.6 : 0,
        u > -0.6 ? 1 : 0.2,
      );
      // A roda velha: sai na mão de quem tira, rola para trás e fica no chão.
      let tiraX = r.x - 0.9;
      let tiraZ = lado * (borda + 1.1 + longe);
      let comVelho = false;
      const tirada = parado && solta !== undefined && u >= solta;
      if (tirada || (!parado && u > 0 && solta !== undefined)) {
        const k = sai((u - (solta ?? 0)) / 0.3);
        velho.visible = true;
        velho.position.set(
          lerp(r.x, r.x - 1.4, k),
          noChao + 0.05 * (1 - k),
          lerp(r.z, lado * (borda + 1.8), k),
        );
        tiraX = velho.position.x - 0.1;
        tiraZ = velho.position.z + lado * 0.5;
        comVelho = k < 1;
      } else {
        velho.visible = false;
        if (solta !== undefined && parado) {
          const k = sai((u - solta + 0.12) / 0.12);
          tiraX = lerp(tiraX, r.x - 0.3, k);
          tiraZ = lerp(tiraZ, lado * (borda + 0.7), k);
        }
      }
      pose(
        tira,
        tiraX,
        naParede(tiraZ),
        lado > 0 ? -Math.PI / 2 : Math.PI / 2,
        comVelho ? 0.4 : 0,
        comVelho || (solta !== undefined && parado && u > solta - 0.12) ? 1 : 0.3,
      );
      // A roda nova: vem na mão de quem põe e encaixa na hora do aperto.
      let poeX = r.x + 0.9;
      let poeZ = lado * (borda + 1.0 + longe);
      const naMao = !tirada || encaixou === undefined || u < encaixou + 0.08;
      if (u > -2.2 && (parado ? naMao : u < 0)) {
        novo.visible = true;
        let nx = poeX - 0.35;
        let nz = poeZ - lado * 0.45;
        if (tirada && solta !== undefined) {
          const k = encaixou !== undefined ? 1 : sai((u - solta - 0.05) / 0.16);
          nx = lerp(nx, r.x + 0.1, k);
          nz = lerp(nz, lado * (Math.abs(r.z) + 0.15), k);
          if (encaixou !== undefined) {
            const k2 = cl((u - encaixou) / 0.08);
            nx = lerp(r.x + 0.1, r.x, k2);
            nz = lerp(lado * (Math.abs(r.z) + 0.15), r.z, k2);
          }
          poeX = nx + 0.35;
          poeZ = nz + lado * 0.5;
        }
        novo.position.set(nx, noChao + (tirada ? 0.05 : 0.25), naParede(nz));
      } else {
        novo.visible = false;
      }
      pose(poe, poeX, naParede(poeZ), lado > 0 ? -Math.PI / 2 : Math.PI / 2, 0.2, 0.9);
      // A roda do carro some enquanto está fora (entre tirar e encaixar).
      aparece[i] = !(tirada && (encaixou === undefined || u < encaixou + 0.08));
    });

    // Os macacos: na frente do bico e atrás do difusor, empurram quando o carro para.
    const frenteX = Math.max(...rodas.map((r) => r.x)) + 1.9;
    const trasX = Math.min(...rodas.map((r) => r.x)) - 1.9;
    pose(this.macacoFrente, frenteX + (1 - chegou) * 1.5, naParede(0), Math.PI, 0.35, 1);
    // O de trás espera de lado (o carro passa por ali) e entra quando ele para.
    pose(this.macacoTras, trasX, naParede(this.ladoDaGaragem * 2.6 * (1 - chegou)), 0, 0.35, 1);
    return { levantado: levantado * 0.06, aparece };
  }

  esconder() {
    this.grupo.visible = false;
  }
}
