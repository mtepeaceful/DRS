// 1ª pessoa: as arquibancadas do visual novo. Recebe os mesmos módulos de sempre (14,5 m de
// frente, 10 fileiras) e desenha degraus, cadeiras, guarda-corpo, vigas e a cobertura.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { cena, leve } from './cena';
import { materialDasPecas, Pecas } from './pit/pecas';
import { paraTextura } from './texturas';
import { std } from './chao';

/** Um módulo: o lugar dele e se tem cobertura, um andar por baixo e parede em cada ponta. */
export interface Modulo {
  lugar: THREE.Matrix4;
  coberto: boolean;
  elevado: boolean;
  pontas: readonly number[];
}
const FILEIRAS = 10;
/** Cadeiras por fileira no desenho (as das pontas dão lugar à escada). */
const CADEIRAS = 26;
/** Quantos módulos o desenho das cadeiras cobre antes de repetir. */
const VARIANTES = 4;

/** As cadeiras: um risco por fileira, com vão entre uma e outra e as cores em blocos. */
function cadeiras(cores: readonly string[], acaso: () => number) {
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 512;
  const g = c.getContext('2d')!; // eslint-disable-line @typescript-eslint/no-non-null-assertion -- o navegador sempre dá o 2d
  const total = CADEIRAS * VARIANTES;
  const w = c.width / total;
  const h = c.height / FILEIRAS;
  for (let f = 0; f < FILEIRAS; f += 1) {
    let cor = '';
    for (let k = 0; k < total; k += 1) {
      const na = k % CADEIRAS;
      if (na < 2) continue; // a escada
      if (!cor || acaso() < 0.28) cor = cores[Math.floor(acaso() * cores.length)] ?? '#888';
      g.fillStyle = cor;
      g.fillRect(k * w + w * 0.12, f * h + h * 0.1, w * 0.76, h * 0.86);
      g.fillStyle = 'rgba(0,0,0,0.25)';
      g.fillRect(k * w + w * 0.12, f * h + h * 0.72, w * 0.76, h * 0.24);
    }
  }
  return paraTextura(c);
}

export function arquibancadaNova(
  modulos: readonly Modulo[],
  cores: readonly string[],
  acaso: () => number,
) {
  // Tudo na medida do módulo: 1 = 14,5 m (x), 2,2 m (y) e 14 m (z).
  const concreto = '#7d7d7a';
  const aco = '#a9adb0';
  const degraus = new Pecas();
  for (let k = 0; k < FILEIRAS; k += 1)
    degraus.caixa([1, 0.5, 0.1], [0, 0.25 + k * 0.5, -k / 10], concreto);
  // A escada (degrau dobrado) no começo de cada módulo.
  for (let k = 0; k < FILEIRAS * 2; k += 1)
    degraus.caixa([0.07, 0.25, 0.05], [-0.4615, 0.625 + k * 0.25, 0.025 - k / 20], '#94948f');
  // O fundo, com a faixa de janelas do corredor.
  degraus.caixa([1, 5.6, 0.02], [0, 2.8, -0.96], '#8f9396');
  degraus.caixa([0.94, 1, 0.024], [0, 3.6, -0.962], '#2b3742');
  // Guarda-corpo na frente.
  for (const y of [0.95, 1.2]) degraus.caixa([1, 0.03, 0.004], [0, y, 0.062], aco);
  for (let k = 0; k < 6; k += 1)
    degraus.caixa([0.004, 0.75, 0.004], [k / 5 - 0.5, 0.85, 0.062], aco);

  const teto = new Pecas();
  // Cobertura em balanço: sobe para o lado da pista e só se apoia atrás.
  const laje = new THREE.BoxGeometry(1.001, 0.1, 1.12).rotateX(-0.06 * (14 / 2.2) * 0.35);
  teto.por(laje.translate(0, 7.15, -0.43), '#b4b8bb');
  teto.caixa([1.001, 0.34, 0.012], [0, 7.24, 0.125], '#d9dbdc');
  for (const x of [-0.5, 0]) {
    teto.caixa([0.02, 7, 0.022], [x, 3.5, -0.94], aco);
    teto.tubo([x, 5.2, -0.94], [x, 7.05, -0.3], 0.012, aco, 5);
  }
  const andar = new Pecas();
  // Por baixo do andar de cima: vidro recuado e pilares.
  andar.caixa([1, 5, 0.8], [0, -2.5, -0.55], '#33424f');
  andar.caixa([1, 0.35, 1], [0, -0.17, -0.45], '#a4a7a9');
  for (const x of [-0.5, -0.25, 0, 0.25]) andar.caixa([0.012, 5, 0.82], [x, -2.5, -0.55], aco);
  const lateral = new THREE.Shape([
    new THREE.Vector2(0.05, 0),
    new THREE.Vector2(0.05, 0.9),
    new THREE.Vector2(-0.95, 5.9),
    new THREE.Vector2(-0.95, 0),
  ]);
  const parede = new Pecas().por(new THREE.ShapeGeometry(lateral).rotateY(-Math.PI / 2), '#92969a');

  const colocar = (geo: THREE.BufferGeometry, material: THREE.Material, onde: THREE.Matrix4[]) => {
    if (!onde.length) return;
    const m = new THREE.InstancedMesh(geo, material, onde.length);
    onde.forEach((x, k) => m.setMatrixAt(k, x));
    m.castShadow = !leve;
    m.receiveShadow = true;
    m.userData.arquibancada = true;
    cena.add(m);
  };
  const lugares = (quais: (m: Modulo) => boolean) => modulos.filter(quais).map((m) => m.lugar);
  const pecas = materialDasPecas({ roughness: 0.75 });
  colocar(
    degraus.juntar(),
    pecas,
    lugares(() => true),
  );
  colocar(
    teto.juntar(),
    pecas,
    lugares((m) => m.coberto),
  );
  colocar(
    andar.juntar(),
    pecas,
    lugares((m) => m.elevado),
  );
  colocar(
    parede.juntar(),
    materialDasPecas({ roughness: 0.8, side: THREE.DoubleSide }),
    modulos.flatMap((m) =>
      m.pontas.map((x) => m.lugar.clone().multiply(new THREE.Matrix4().makeTranslation(x, 0, 0))),
    ),
  );

  // Cadeiras: o encosto em pé e o assento deitado, uma tira por fileira.
  const mapa = cadeiras(cores, acaso);
  const material = std({ map: mapa, alphaTest: 0.5, alphaToCoverage: !leve, roughness: 0.55 });
  for (let v = 0; v < VARIANTES; v += 1) {
    const tiras: THREE.BufferGeometry[] = [];
    for (let f = 0; f < FILEIRAS; f += 1) {
      const encosto = new THREE.PlaneGeometry(1, 0.24).translate(
        0,
        0.67 + f * 0.5,
        -0.044 - f / 10,
      );
      const assento = new THREE.PlaneGeometry(1, 0.03)
        .rotateX(-Math.PI / 2)
        .translate(0, 0.68 + f * 0.5, -0.027 - f / 10);
      for (const g of [encosto, assento]) {
        const uv = g.getAttribute('uv') as THREE.BufferAttribute;
        for (let k = 0; k < uv.count; k += 1)
          uv.setXY(k, (v + uv.getX(k)) / VARIANTES, (f + uv.getY(k)) / FILEIRAS);
        tiras.push(g);
      }
    }
    colocar(
      mergeGeometries(tiras),
      material,
      modulos.filter((_, k) => k % VARIANTES === v).map((m) => m.lugar),
    );
  }
}
