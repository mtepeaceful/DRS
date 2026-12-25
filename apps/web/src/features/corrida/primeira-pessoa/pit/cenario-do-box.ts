// Pit stop em 3D: o que fica no lugar do seu box com ou sem carro (marcas no chão, pórtico das
// mangueiras, sinal, equipamentos). Montado uma vez, no quadro do box; `animar` só durante a
// parada. O prédio da garagem é o de todas as equipes (garagens.ts).
import * as THREE from 'three';
import { acabamento } from '../materiais';
import { BRACO_DO_PORTICO } from './mangueira';
import { materialDasPecas, Pecas } from './pecas';
import type { LugarDoBox, QuadroDoPit, RodaNoBox } from './tipos';

export interface CenarioDoBox {
  grupo: THREE.Group;
  animar?: (q: QuadroDoPit) => void;
}

export interface PedidoDoCenario {
  lugar: LugarDoBox;
  rodas: readonly RodaNoBox[];
  cor: string;
}

const BRANCO = '#e8e8e4';
const AMARELO = '#e8b800';
/** Uma faixa deitada no chão (y = 0 é o asfalto, também na subida). */
const faixa = (x: number, z: number, dx: number, dz: number, y = 0.03) =>
  new THREE.PlaneGeometry(dx, dz).rotateX(-Math.PI / 2).translate(x, y, z);

/** A pintura do chão: onde cada roda para, a linha do bico, o guia e a área da equipe. */
function marcasNoChao({ lugar, rodas, cor }: PedidoDoCenario) {
  const p = new Pecas();
  for (const r of rodas) {
    const s = Math.sign(r.z);
    const fora = s * (r.face + 0.12);
    p.por(faixa(r.x + r.raio + 0.12, r.z, 0.08, 0.6), BRANCO);
    p.por(faixa(r.x - r.raio - 0.12, r.z, 0.08, 0.6), BRANCO);
    p.por(faixa(r.x, fora, r.raio * 2 + 0.32, 0.08), BRANCO);
    // Onde o pistoleiro se ajoelha.
    p.por(faixa(r.x, s * (Math.abs(r.z) + 1.12), 0.5, 0.06), AMARELO);
  }
  // A linha do bico, com as pontas viradas, e o guia de quem chega.
  p.por(faixa(3.35, 0, 0.12, 2.2), AMARELO);
  for (const l of [1, -1]) p.por(faixa(3.1, l * 1.07, 0.5, 0.08), AMARELO);
  for (let x = -4.2; x > -11; x -= 1.5) p.por(faixa(x, 0, 0.8, 0.08), BRANCO);
  // A área da equipe, na cor dela: aberta para a faixa rápida.
  const g = lugar.garagem;
  const ate = Math.min(lugar.fundo - 0.8, 5.2);
  if (ate > 2.2) {
    p.por(faixa(0, g * ate, 13, 0.12), cor);
    for (const x of [-6.44, 6.44]) p.por(faixa(x, (g * (ate + 1.4)) / 2, 0.12, ate - 1.4), cor);
  }
  const tinta = acabamento(
    materialDasPecas({
      roughness: 0.7,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -4,
    }),
    { sujeira: 0.35, escurece: 0.25, gasto: 0.55 },
  );
  const malha = new THREE.Mesh(p.juntar(), tinta);
  malha.receiveShadow = true;
  return malha;
}

/** Onde fica o sinal do box: à vista do piloto, para o lado da garagem (z sem lado). */
const SINAL = { x: 5.4, y: 2.75, z: 1.7 };

/** O pórtico que segura as mangueiras em cima do carro, e o que a equipe deixa por perto. */
function estrutura({ lugar, cor }: PedidoDoCenario) {
  const p = new Pecas();
  const g = lugar.garagem;
  const { frente, tras, y, z } = BRACO_DO_PORTICO;
  const aco = '#3a3d44';
  // Os postes ficam fora do caminho de quem vem da garagem (que anda em |x| < 5,5).
  const pe = g * Math.min(4.9, lugar.fundo + 0.5);
  const alto = y + 0.16;
  for (const x of [-6.7, 6.7]) {
    p.caixa([0.5, 0.06, 0.5], [x, 0.03, pe], aco);
    p.caixa([0.16, alto, 0.16], [x, alto / 2, pe], aco);
    p.caixa([0.18, 0.5, 0.18], [x, 1.1, pe], cor);
  }
  // A viga em treliça, de poste a poste.
  for (const [dy, dz] of [
    [0.14, 0],
    [-0.14, 0.12],
    [-0.14, -0.12],
  ] as const)
    p.tubo([-6.7, alto + dy, pe + dz], [6.7, alto + dy, pe + dz], 0.028, aco, 6);
  for (let k = 0; k < 16; k += 1) {
    const x = -6.4 + k * 0.8;
    const sobe = k % 2 ? 1 : -1;
    for (const dz of [0.12, -0.12])
      p.tubo(
        [x, alto - 0.14 * sobe, sobe > 0 ? pe + dz : pe],
        [x + 0.8, alto + 0.14 * sobe, sobe > 0 ? pe : pe + dz],
        0.013,
        aco,
        4,
      );
  }
  // Um braço por eixo, com o carretel de cada mangueira, e o do sinal.
  const braco = (x: number, fim: number) => {
    const meio = (pe + fim) / 2;
    p.caixa([0.09, 0.14, Math.abs(pe - fim)], [x, alto, meio], aco);
    p.caixa([0.12, 0.05, Math.abs(pe - fim) * 0.96], [x, alto + 0.09, meio], cor);
  };
  for (const x of [frente, tras]) {
    braco(x, -g * (z + 0.2));
    for (const l of [1, -1]) {
      p.tubo([x - 0.05, y, l * z], [x + 0.05, y, l * z], 0.13, '#202227', 14);
      p.tubo([x - 0.065, y, l * z], [x + 0.065, y, l * z], 0.05, cor, 10);
    }
  }
  const zs = g * SINAL.z;
  braco(SINAL.x, zs);
  p.tubo([SINAL.x, alto, zs], [SINAL.x, SINAL.y + 0.2, zs], 0.025, aco);
  p.caixa([0.14, 0.42, 0.86], [SINAL.x, SINAL.y, zs], '#101114');

  // Só onde há pátio: o carrinho de pneus, a caixa de ferramentas, o soprador e o extintor.
  if (lugar.fundo >= 10) {
    const lado = g * 8.2;
    for (const z0 of [lado - 0.62, lado + 0.62])
      for (const x of [-9, -7]) p.tubo([x, 0.12, z0], [x, 1.7, z0], 0.025, aco, 6);
    for (const h of [0.22, 1]) {
      for (const dz of [-0.45, 0.45])
        p.tubo([-9.05, h, lado + dz], [-6.95, h, lado + dz], 0.02, aco, 6);
      for (let k = 0; k < 5; k += 1) {
        // De pé, lado a lado, na capa de aquecer com a cor da equipe.
        const x = -8.82 + k * 0.41;
        p.tubo([x - 0.17, h + 0.36, lado], [x + 0.17, h + 0.36, lado], 0.35, '#17171a', 18);
        p.tubo([x - 0.11, h + 0.36, lado], [x + 0.11, h + 0.36, lado], 0.358, cor, 18);
      }
    }
    p.caixa([1.3, 0.92, 0.6], [7.6, 0.58, lado], cor);
    p.caixa([1.36, 0.05, 0.66], [7.6, 1.06, lado], '#202227');
    for (const h of [0.35, 0.58, 0.81])
      p.caixa([1.1, 0.03, 0.02], [7.6, h, lado - g * 0.31], '#c3c6cc');
    p.tubo([8.75, 0.06, lado], [8.75, 0.62, lado], 0.1, '#c8161d', 12);
    p.tubo([8.75, 0.62, lado], [8.75, 0.72, lado], 0.03, '#202227', 8);
    // O soprador que esfria os freios e o radiador na chegada.
    p.tubo([6.7, 0.5, lado + g * 1.2], [7.1, 0.5, lado + g * 1.2], 0.3, '#202227', 18);
    p.tubo([6.68, 0.5, lado + g * 1.2], [6.7, 0.5, lado + g * 1.2], 0.24, cor, 18);
    p.caixa([0.5, 0.2, 0.5], [6.9, 0.12, lado + g * 1.2], aco);
  }
  const malha = new THREE.Mesh(p.juntar(), materialDasPecas({ metalness: 0.25 }));
  malha.castShadow = malha.receiveShadow = true;
  return malha;
}

/** Uma cor das lâmpadas do sinal: acesa passa do branco da tela e brilha. */
const LUZES = {
  vermelho: { acesa: new THREE.Color(2.6, 0.08, 0.05), apagada: new THREE.Color(0.09, 0.01, 0.01) },
  verde: { acesa: new THREE.Color(0.08, 2.4, 0.4), apagada: new THREE.Color(0.01, 0.07, 0.02) },
};

export function criarCenarioDoBox(p: PedidoDoCenario): CenarioDoBox {
  const grupo = new THREE.Group();
  grupo.add(marcasNoChao(p), estrutura(p));
  // Vermelho enquanto a equipe trabalha, verde quando o carro anda; dos dois lados da placa.
  // As réguas de luz embaixo dos braços: a equipe trabalha iluminada também à noite.
  const reguas = new Pecas();
  for (const x of [BRACO_DO_PORTICO.frente, BRACO_DO_PORTICO.tras])
    reguas.caixa([0.05, 0.02, 2.3], [x, BRACO_DO_PORTICO.y + 0.08, 0], '#fff');
  const claro = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.4, 2.3) });
  grupo.add(new THREE.Mesh(reguas.juntar(), claro));
  const zs = p.lugar.garagem * SINAL.z;
  const lampada = (lado: 1 | -1) => {
    const partes = new Pecas();
    for (const z of [0.1, 0.3])
      partes.tubo(
        [SINAL.x - 0.085, SINAL.y, zs + lado * z],
        [SINAL.x + 0.085, SINAL.y, zs + lado * z],
        0.085,
        '#fff',
        18,
      );
    const material = new THREE.MeshBasicMaterial();
    grupo.add(new THREE.Mesh(partes.juntar(), material));
    return material;
  };
  const vermelho = lampada(1);
  const verde = lampada(-1);
  const acender = (qual: 'vermelho' | 'verde' | null) => {
    vermelho.color.copy(LUZES.vermelho[qual === 'vermelho' ? 'acesa' : 'apagada']);
    verde.color.copy(LUZES.verde[qual === 'verde' ? 'acesa' : 'apagada']);
  };
  acender(null);
  return {
    grupo,
    animar(q) {
      const depois = q.saiu === undefined ? 0 : q.u - q.saiu;
      acender(q.verde ? (depois < 3 ? 'verde' : null) : q.u > -6 ? 'vermelho' : null);
    },
  };
}
