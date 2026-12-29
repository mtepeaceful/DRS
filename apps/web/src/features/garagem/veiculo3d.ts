import { type VehicleSpec, VEICULOS } from '@drs/contracts';
import { Box3, Group, type Material, Mesh, type Object3D, Quaternion, Vector3 } from 'three';
import { eixoDoPneu } from '../corrida/primeira-pessoa/rodas';
import { mapearMateriais, materiaisDe, padraoDo } from './papeis';
import type { Importacao, Receita } from './veiculos-do-site';

/**
 * Deixa qualquer modelo no padrão do site antes de ele ser usado: frente para
 * +x, medidas em metros, pneus no chão, quatro rodas com o eixo anotado e cada
 * material reconhecido. Daí em diante a garagem, a corrida, a pintura e os
 * adesivos não sabem de que categoria é o carro.
 *
 * As rodas saem daqui só com o eixo anotado (`userData.eixo`). Quem gira a roda
 * é montarRoda (corrida/primeira-pessoa/rodas.ts), sempre com um grupo de fora
 * que esterça e um de dentro que rola.
 */

const RODAS = ['rodaFE', 'rodaFD', 'rodaTE', 'rodaTD'] as const;

const GIRO: Record<Importacao['frente'], number> = {
  '+x': 0,
  '-x': Math.PI,
  '+z': Math.PI / 2,
  '-z': -Math.PI / 2,
};

const ehPneu = (malha: Mesh) =>
  [malha.material as Material | Material[]]
    .flat()
    .some((material) => padraoDo(material) === 'MAT_TIRE');

/** As malhas do pneu de uma roda. O duto de freio e a suspensão não entram na conta. */
function malhasDoPneu(roda: Object3D) {
  const malhas: Mesh[] = [];
  roda.traverse((objeto) => {
    if (objeto instanceof Mesh) malhas.push(objeto);
  });
  const pneus = malhas.filter(ehPneu);
  return pneus.length ? pneus : malhas;
}

function caixaDoPneu(roda: Object3D) {
  const caixa = new Box3();
  for (const malha of malhasDoPneu(roda)) caixa.expandByObject(malha, true);
  return caixa;
}

/**
 * A largura do pneu no eixo dele. A caixa não serve: com a roda inclinada pela
 * cambagem, ela soma um pedaço da altura (5 cm a 4° num F1).
 */
function larguraDoPneu(roda: Object3D) {
  const pontos = malhasDoPneu(roda).flatMap((malha) => {
    const posicao = malha.geometry.getAttribute('position');
    return Array.from({ length: posicao.count }, (_, i) =>
      new Vector3().fromBufferAttribute(posicao, i).applyMatrix4(malha.matrixWorld),
    );
  });
  const deitar = new Quaternion().setFromUnitVectors(
    eixoDoPneu(pontos).direcao,
    new Vector3(0, 0, 1),
  );
  return new Box3()
    .setFromPoints(pontos.map((ponto) => ponto.applyQuaternion(deitar)))
    .getSize(new Vector3()).z;
}

const media = (valores: readonly number[]) => valores.reduce((a, b) => a + b, 0) / valores.length;

/** O modelo no padrão do site. O que já veio preparado passa direto, sem mudar nada. */
export function padronizar(modelo: Group, { veiculo, importado }: Receita): Group {
  if (!importado) {
    return modelo;
  }
  const spec = VEICULOS[veiculo];
  mapearMateriais(modelo, importado.materiais);

  // Nada é alterado dentro do arquivo: um grupo em volta gira, escala e põe no lugar.
  // A escala é uma só para os três lados, senão roda e adesivo sairiam esticados.
  const raiz = new Group();
  raiz.name = modelo.name;
  const ajuste = new Group();
  ajuste.name = 'ajuste';
  ajuste.rotation.y = GIRO[importado.frente];
  ajuste.add(modelo);
  raiz.add(ajuste);
  raiz.updateMatrixWorld(true);

  const rodas = importado.rodas.map((nome) => {
    const no = modelo.getObjectByName(nome);
    if (!no) throw new Error(`O modelo não tem a roda "${nome}".`);
    return { no, centro: caixaDoPneu(no).getCenter(new Vector3()) };
  });
  // Quem é quem sai do lugar de cada uma, e não do nome: L e R trocados são comuns.
  rodas.sort((a, b) => b.centro.x - a.centro.x);
  const [dianteiras, traseiras] = [rodas.slice(0, 2), rodas.slice(2)];
  for (const par of [dianteiras, traseiras]) par.sort((a, b) => b.centro.z - a.centro.z);

  const eixoX = (par: typeof rodas) => media(par.map(({ centro }) => centro.x));
  const entreEixos = eixoX(dianteiras) - eixoX(traseiras);
  if (!(entreEixos > 0)) {
    throw new Error('As rodas do modelo estão todas no mesmo lugar: confira os nomes e a frente.');
  }
  ajuste.scale.setScalar(spec.dimensoes.entreEixos / entreEixos);
  raiz.updateMatrixWorld(true);

  const caixas = rodas.map(({ no }) => caixaDoPneu(no));
  const centros = caixas.map((caixa) => caixa.getCenter(new Vector3()));
  ajuste.position.set(
    spec.rodas.traseira.x - media(centros.slice(2).map((c) => c.x)),
    -Math.min(...caixas.map((caixa) => caixa.min.y)),
    -media(centros.map((c) => c.z)),
  );
  raiz.updateMatrixWorld(true);

  [...dianteiras, ...traseiras].forEach(({ no }, i) => {
    no.name = RODAS[i] ?? no.name;
    no.userData.eixo = caixaDoPneu(no).getCenter(new Vector3()).toArray();
  });
  return raiz;
}

/** Quanto uma medida do modelo pode fugir da ficha. */
const FOLGA = 0.08;

/**
 * O que não bate entre o modelo e a ficha, em frases. Vazio = o 2D, a câmera e
 * os adesivos vão cair no lugar certo. Serve para o teste de cada modelo novo.
 */
export function conferirModelo(raiz: Object3D, spec: VehicleSpec): string[] {
  raiz.updateMatrixWorld(true);
  const problemas: string[] = [];
  const conferir = (nome: string, medido: number, esperado: number, folga: number) => {
    if (Math.abs(medido - esperado) > folga) {
      problemas.push(`${nome}: ${medido.toFixed(2)} m no modelo, ${esperado.toFixed(2)} na ficha`);
    }
  };

  const { dimensoes } = spec;
  const tamanho = new Box3().setFromObject(raiz, true).getSize(new Vector3());
  conferir('comprimento', tamanho.x, dimensoes.comprimento, dimensoes.comprimento * FOLGA);
  conferir('largura', tamanho.z, dimensoes.largura, dimensoes.largura * FOLGA);

  for (const nome of RODAS) {
    const no = raiz.getObjectByName(nome);
    if (!no?.userData.eixo) {
      problemas.push(`${nome}: falta a roda ou o eixo dela`);
      continue;
    }
    const ficha = nome.startsWith('rodaF') ? spec.rodas.dianteira : spec.rodas.traseira;
    const caixa = caixaDoPneu(no);
    const centro = caixa.getCenter(new Vector3());
    const doPneu = caixa.getSize(new Vector3());
    // A folga das rodas é uma fração do raio: num kart, 5 cm já é outro lugar.
    const folga = ficha.raio * 0.25;
    conferir(`${nome} (lugar)`, centro.x, ficha.x, folga);
    conferir(`${nome} (lado)`, Math.abs(centro.z), ficha.z, folga);
    conferir(`${nome} (raio)`, doPneu.y / 2, ficha.raio, ficha.raio * FOLGA);
    conferir(`${nome} (largura)`, larguraDoPneu(no), ficha.largura, ficha.largura * 0.2);
  }

  const materiais = materiaisDe(raiz);
  if (!materiais.some((material) => padraoDo(material)?.startsWith('MAT_BODY'))) {
    const nomes = materiais.filter((material) => !padraoDo(material)).map(({ name }) => name);
    problemas.push(`nenhum material é a carroceria. Sem padrão: ${nomes.join(', ')}`);
  }
  return problemas;
}
