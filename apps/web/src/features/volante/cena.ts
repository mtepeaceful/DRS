import {
  Box3,
  DirectionalLight,
  Group,
  NeutralToneMapping,
  type Object3D,
  PerspectiveCamera,
  PMREMGenerator,
  type Mesh,
  Raycaster,
  Scene,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { carregarVolante } from '../garagem/modelo';
import type { ModeloDaEquipe } from '../garagem/modelos';
import { desenhoPorSoftware, preferePoucoMovimento } from '../garagem/suporte';
import { ancorasDe, chaveDoPino } from './ancoras';

/**
 * Um ponto no volante, em medidas relativas à caixa dele, vista do piloto:
 * [-1 esquerda … 1 direita, -1 embaixo … 1 em cima, -1 face do piloto … 1 costas].
 * Assim o mesmo ponto serve para os volantes de todas as equipes.
 */
export type PontoDoVolante = readonly [number, number, number];

export interface PontoNaTela {
  x: number;
  y: number;
  visivel: boolean;
}

export interface CenaDoVolante {
  trocar: (modelo: ModeloDaEquipe) => void;
  /** Vira o volante para mostrar as costas (borboletas e engate) ou a frente. */
  virar: (costas: boolean) => void;
  focar: (id: string | null, ponto?: PontoDoVolante) => void;
  /** id é a chave do pino (veja chaveDoPino). */
  projetar: (id: string, ponto: PontoDoVolante) => PontoNaTela;
  carregando: () => boolean;
  destruir: () => void;
}

interface Opcoes {
  /** Os botões explicados, para achar cada um na superfície do volante. */
  pontos?: readonly { id: string; ponto: PontoDoVolante }[];
  aoDesenhar?: () => void;
  aoMudarDeEstado?: (estado: 'carregando' | 'pronto' | 'falhou') => void;
}

const TEMPO_DO_FOCO = 600;

// A câmera de frente (vista do piloto) e a de costas (borboletas e engate),
// retas: o volante é endireitado antes (veja endireitar).
const DE_FRENTE = new Vector3(-1, 0, 0);
const DE_COSTAS = new Vector3(1, 0, 0);
const EIXO_Z = new Vector3(0, 0, 1);

/**
 * Dentro do carro, o volante fica inclinado para o piloto (cada equipe num
 * ângulo). Visto reto de frente, ele parecia achatado e com as manoplas
 * fugindo para trás. Este é o ângulo que o deixa em pé: o eixo mais fino da
 * nuvem de vértices (a espessura do volante) vira o eixo da câmera.
 */
export function anguloParaEndireitar(objeto: Object3D) {
  objeto.updateMatrixWorld(true);
  const ponto = new Vector3();
  let n = 0;
  let mx = 0;
  let my = 0;
  let xx = 0;
  let yy = 0;
  let xy = 0;
  objeto.traverse((filho) => {
    const malha = filho as Mesh;
    const posicoes = malha.isMesh ? malha.geometry.getAttribute('position') : undefined;
    if (!posicoes) {
      return;
    }
    // Uma amostra basta: o volante tem dezenas de milhares de vértices.
    const passo = Math.max(1, Math.floor(posicoes.count / 4000));
    for (let i = 0; i < posicoes.count; i += passo) {
      ponto.fromBufferAttribute(posicoes, i).applyMatrix4(malha.matrixWorld);
      n += 1;
      mx += ponto.x;
      my += ponto.y;
      xx += ponto.x * ponto.x;
      yy += ponto.y * ponto.y;
      xy += ponto.x * ponto.y;
    }
  });
  if (n < 3) {
    return 0;
  }
  mx /= n;
  my /= n;
  const cxx = xx / n - mx * mx;
  const cyy = yy / n - my * my;
  const cxy = xy / n - mx * my;
  // Direção de menor variação no plano XY (a espessura); o ângulo dela com o
  // eixo X é o quanto girar, para trás, em torno de Z.
  const principal = 0.5 * Math.atan2(2 * cxy, cxx - cyy);
  let fina = principal + Math.PI / 2;
  // Fica com a direção mais perto do eixo X (giro de no máximo 45°).
  while (fina > Math.PI / 2) fina -= Math.PI;
  while (fina < -Math.PI / 2) fina += Math.PI;
  if (Math.abs(fina) > Math.PI / 4) {
    fina = fina > 0 ? fina - Math.PI / 2 : fina + Math.PI / 2;
  }
  return fina;
}

const suave = (t: number) => t * t * (3 - 2 * t);

export function montarVolante(
  recipiente: HTMLElement,
  modeloInicial: ModeloDaEquipe,
  opcoes: Opcoes = {},
): CenaDoVolante {
  const software = desenhoPorSoftware();
  const poucoMovimento = preferePoucoMovimento();

  const renderer = new WebGLRenderer({ antialias: !software, alpha: true });
  renderer.setPixelRatio(software ? 1 : Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1.45;
  recipiente.append(renderer.domElement);

  const cena = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const ambiente = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  cena.environment = ambiente;

  // Luz principal de cima e da esquerda, e uma de preenchimento do lado do
  // piloto: a fibra de carbono escura não some no fundo.
  const luz = new DirectionalLight('#ffffff', 1.8);
  luz.position.set(-2, 3, 1.5);
  cena.add(luz);
  const preenchimento = new DirectionalLight('#dfe8ff', 0.9);
  preenchimento.position.set(-3, 0.5, -2);
  cena.add(preenchimento);
  // E uma por trás, para as borboletas não ficarem no escuro.
  const contraluz = new DirectionalLight('#ffffff', 1.1);
  contraluz.position.set(3, 1.5, 1);
  cena.add(contraluz);

  const camera = new PerspectiveCamera(28, 1, 0.01, 20);
  const controles = new OrbitControls(camera, renderer.domElement);
  controles.enableDamping = true;
  controles.enablePan = false;
  controles.rotateSpeed = 0.7;

  let modeloAtual = modeloInicial;
  let volante: Object3D | null = null;
  let caixa = new Box3();
  const centro = new Vector3();
  const metade = new Vector3(1, 1, 1);
  let distanciaBase = 1;
  // Cada botão no volante desta equipe, já na superfície.
  const naSuperficie = new Map<string, Vector3>();

  let costas = false;
  const vista = () => (costas ? DE_COSTAS : DE_FRENTE);

  let foco: {
    de: Vector3;
    para: Vector3;
    distDe: number;
    distPara: number;
    inicio: number;
  } | null = null;
  let direcaoDoFoco: Vector3 | null = null;

  // Um foco pedido antes de o volante chegar é aplicado quando ele entrar.
  let focoPendente: { id: string; ponto: PontoDoVolante } | null = null;

  let quadroPedido = 0;
  let destruido = false;

  function noMundo(ponto: PontoDoVolante, id?: string) {
    const [u, v, w] = ponto;
    const medido = id ? naSuperficie.get(id) : undefined;
    const alvo = medido
      ? medido.clone()
      : new Vector3(centro.x + w * metade.x, centro.y + v * metade.y, centro.z + u * metade.z);
    return alvo;
  }

  function ajustar() {
    const { clientWidth: largura, clientHeight: altura } = recipiente;
    if (!largura || !altura) {
      return;
    }
    renderer.setSize(largura, altura, false);
    camera.aspect = largura / altura;
    // Num palco estreito (celular), o volante inteiro continua cabendo.
    const largo = Math.max(metade.z, metade.y);
    const vertical = (camera.fov * Math.PI) / 360;
    const horizontal = Math.atan(Math.tan(vertical) * camera.aspect);
    distanciaBase = (largo * 0.95) / Math.tan(Math.min(vertical, horizontal));
    controles.minDistance = distanciaBase * 0.35;
    controles.maxDistance = distanciaBase * 2;
    camera.updateProjectionMatrix();
    pedirQuadro();
  }

  function posicionarCamera(direcao: Vector3, distancia: number) {
    camera.position.copy(controles.target).addScaledVector(direcao, distancia);
    camera.lookAt(controles.target);
  }

  function quadro(agora: number) {
    quadroPedido = 0;
    let continuar = controles.update();

    if (foco) {
      const t = poucoMovimento ? 1 : Math.min(1, (agora - foco.inicio) / TEMPO_DO_FOCO);
      const k = suave(t);
      controles.target.lerpVectors(foco.de, foco.para, k);
      const direcao = camera.position.clone().sub(controles.target).normalize();
      if (direcaoDoFoco) {
        direcao.lerp(direcaoDoFoco, k).normalize();
      }
      posicionarCamera(direcao, foco.distDe + (foco.distPara - foco.distDe) * k);
      if (t >= 1) {
        foco = null;
        direcaoDoFoco = null;
      }
      continuar = true;
    }

    renderer.render(cena, camera);
    opcoes.aoDesenhar?.();

    if (continuar) {
      pedirQuadro();
    }
  }

  function pedirQuadro() {
    if (!quadroPedido && !destruido) {
      quadroPedido = requestAnimationFrame(quadro);
    }
  }

  function moverPara(alvo: Vector3, distancia: number, direcao: Vector3 | null) {
    foco = {
      de: controles.target.clone(),
      para: alvo,
      distDe: camera.position.distanceTo(controles.target),
      distPara: distancia,
      inicio: performance.now(),
    };
    direcaoDoFoco = direcao;
    pedirQuadro();
  }

  function entrar(modelo: ModeloDaEquipe, original: Group) {
    if (destruido || modelo !== modeloAtual) {
      return;
    }
    if (volante) {
      cena.remove(volante);
    }

    const copia = original.clone(true);
    copia.updateMatrixWorld(true);
    caixa = new Box3().setFromObject(copia);
    caixa.getCenter(centro);
    caixa.getSize(metade).multiplyScalar(0.5);

    // Os botões são achados na posição de origem (onde as âncoras foram
    // medidas) e giram junto com o volante.
    medirBotoes(modelo, copia);

    const angulo = anguloParaEndireitar(copia);
    const suporte = new Group();
    suporte.position.copy(centro);
    copia.position.sub(centro);
    suporte.add(copia);
    suporte.rotation.z = angulo;
    cena.add(suporte);
    volante = suporte;
    for (const ponto of naSuperficie.values()) {
      ponto.sub(centro).applyAxisAngle(EIXO_Z, angulo).add(centro);
    }

    volante.updateMatrixWorld(true);
    caixa = new Box3().setFromObject(volante);
    caixa.getCenter(centro);
    caixa.getSize(metade).multiplyScalar(0.5);

    controles.target.copy(centro);
    ajustar();
    if (!foco) {
      posicionarCamera(vista(), distanciaBase);
    }
    if (focoPendente) {
      api.focar(focoPendente.id, focoPendente.ponto);
    }
    opcoes.aoMudarDeEstado?.('pronto');
    pedirQuadro();
  }

  // Um raio de frente (ou de trás) acha onde cada botão está na superfície.
  function medirBotoes(modelo: ModeloDaEquipe, alvo: Object3D) {
    naSuperficie.clear();
    const raio = new Raycaster();
    for (const { id, ponto } of opcoes.pontos ?? []) {
      const medidas = ancorasDe(modelo, id);
      const posicoes = medidas.length ? medidas : [[ponto[0], ponto[1]] as const];
      const costas = ponto[2] > 0.3;
      posicoes.forEach(([u, v], indice) => {
        const origem = new Vector3(
          centro.x + (costas ? 4 : -4) * metade.x,
          centro.y + v * metade.y,
          centro.z + u * metade.z,
        );
        raio.set(origem, new Vector3(costas ? -1 : 1, 0, 0));
        const [toque] = raio.intersectObject(alvo, true);
        if (toque) {
          naSuperficie.set(chaveDoPino(id, indice), toque.point.clone());
        }
      });
    }
  }

  function trocar(modelo: ModeloDaEquipe) {
    modeloAtual = modelo;
    opcoes.aoMudarDeEstado?.('carregando');
    carregarVolante(modelo).then(
      (original) => entrar(modelo, original),
      () => {
        if (!destruido && modelo === modeloAtual) {
          opcoes.aoMudarDeEstado?.('falhou');
        }
      },
    );
  }

  const observador = new ResizeObserver(ajustar);
  observador.observe(recipiente);
  controles.addEventListener('change', pedirQuadro);
  ajustar();
  trocar(modeloInicial);

  const api: CenaDoVolante = {
    trocar,
    virar(novo) {
      if (novo === costas) {
        return;
      }
      costas = novo;
      moverPara(centro.clone(), distanciaBase, vista());
    },
    focar(id, ponto) {
      focoPendente = id && ponto ? { id, ponto } : null;
      if (!volante) {
        return;
      }
      if (!id || !ponto) {
        moverPara(centro.clone(), distanciaBase, vista());
        return;
      }
      // Um ponto das costas (borboletas, engate) vira o volante; a câmera
      // chega perto de frente para o botão, um pouco de lado.
      costas = ponto[2] > 0.3;
      // Um botão que aparece em vários lugares (ajustes por curva, +1 e +10):
      // a câmera fica longe o bastante para mostrar todos eles de uma vez.
      const espalhados = [...naSuperficie.entries()]
        .filter(([chave]) => chave === id || chave.startsWith(`${id}~`))
        .map(([, posicao]) => posicao);
      if (espalhados.length > 1) {
        const meio = espalhados
          .reduce((soma, posicao) => soma.add(posicao), new Vector3())
          .divideScalar(espalhados.length);
        moverPara(
          new Vector3(centro.x, meio.y * 0.3 + centro.y * 0.7, centro.z),
          distanciaBase,
          vista(),
        );
        return;
      }
      const alvo = noMundo(ponto, id);
      const lado = (alvo.z - centro.z) / metade.z;
      const direcao = new Vector3(costas ? 1 : -1, 0.04, lado * 0.25).normalize();
      moverPara(alvo, distanciaBase * 0.7, direcao);
    },
    projetar(id, ponto) {
      const alvo = noMundo(ponto, id).project(camera);
      const { clientWidth: largura, clientHeight: altura } = recipiente;
      // De costas, o ponto fica escondido atrás do volante.
      const vista = camera.position.clone().sub(centro).normalize();
      const costas = ponto[2] > 0.3;
      const visivel =
        alvo.z < 1 &&
        Math.abs(alvo.x) <= 1 &&
        Math.abs(alvo.y) <= 1 &&
        (costas ? vista.x > -0.3 : vista.x < 0.3);
      return {
        x: ((alvo.x + 1) / 2) * largura,
        y: ((1 - alvo.y) / 2) * altura,
        visivel,
      };
    },
    carregando: () => volante === null,
    destruir() {
      destruido = true;
      cancelAnimationFrame(quadroPedido);
      observador.disconnect();
      controles.dispose();
      ambiente.dispose();
      pmrem.dispose();
      // As malhas e texturas são do volante baixado (guardado para a próxima
      // visita); só a placa de vídeo desta cena é liberada.
      renderer.dispose();
      renderer.domElement.remove();
    },
  };

  return api;
}
