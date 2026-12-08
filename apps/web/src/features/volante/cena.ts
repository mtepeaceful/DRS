import {
  Box3,
  DirectionalLight,
  type Group,
  NeutralToneMapping,
  type Object3D,
  PerspectiveCamera,
  PMREMGenerator,
  Raycaster,
  Scene,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { carregarVolante } from '../garagem/modelo';
import type { ModeloDoSite } from '../garagem/modelos';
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
  trocar: (modelo: ModeloDoSite) => void;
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

// A câmera de frente (vista do piloto) e a de costas (borboletas e engate).
const DE_FRENTE = new Vector3(-1, 0.12, 0).normalize();
const DE_COSTAS = new Vector3(1, 0.12, 0).normalize();

const suave = (t: number) => t * t * (3 - 2 * t);

export function montarVolante(
  recipiente: HTMLElement,
  modeloInicial: ModeloDoSite,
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

  function entrar(modelo: ModeloDoSite, original: Group) {
    if (destruido || modelo !== modeloAtual) {
      return;
    }
    if (volante) {
      cena.remove(volante);
    }

    volante = original.clone(true);
    cena.add(volante);
    volante.updateMatrixWorld(true);
    caixa = new Box3().setFromObject(volante);
    caixa.getCenter(centro);
    caixa.getSize(metade).multiplyScalar(0.5);

    medirBotoes(modelo);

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
  function medirBotoes(modelo: ModeloDoSite) {
    naSuperficie.clear();
    if (!volante) {
      return;
    }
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
        const [toque] = raio.intersectObject(volante as Object3D, true);
        if (toque) {
          naSuperficie.set(chaveDoPino(id, indice), toque.point.clone());
        }
      });
    }
  }

  function trocar(modelo: ModeloDoSite) {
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
      const alvo = noMundo(ponto, id);
      const lado = (alvo.z - centro.z) / metade.z;
      const direcao = new Vector3(costas ? 1 : -1, 0.12, lado * 0.25).normalize();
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
