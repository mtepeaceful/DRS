import {
  Box3,
  DirectionalLight,
  type Group,
  Mesh,
  NeutralToneMapping,
  type Object3D,
  PerspectiveCamera,
  PMREMGenerator,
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
  explodir: (explodido: boolean) => void;
  focar: (ponto: PontoDoVolante | null) => void;
  projetar: (ponto: PontoDoVolante) => PontoNaTela;
  carregando: () => boolean;
  destruir: () => void;
}

interface Opcoes {
  aoDesenhar?: () => void;
  aoMudarDeEstado?: (estado: 'carregando' | 'pronto' | 'falhou') => void;
}

/** As peças pequenas da frente (tela, luzes, botões, adesivos) saem mais longe. */
const PECA_DA_FRENTE = /decal|lcd|revs|kers|led|light|indicator|button|qr|chrome|glass/i;

const TEMPO_DA_EXPLOSAO = 700;
const TEMPO_DO_FOCO = 600;

// A câmera de frente (vista do piloto) e a de três quartos (para a vista explodida).
const DE_FRENTE = new Vector3(-1, 0.12, 0).normalize();
const TRES_QUARTOS = new Vector3(-0.8, 0.3, 0.52).normalize();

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
  renderer.toneMappingExposure = 1.25;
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
  const pecas: { peca: Object3D; base: Vector3; desvio: Vector3 }[] = [];

  let explodido = false;
  let explosao = 0;
  let explosaoInicio = 0;
  let explosaoDe = 0;

  let foco: {
    de: Vector3;
    para: Vector3;
    distDe: number;
    distPara: number;
    inicio: number;
  } | null = null;
  let direcaoDoFoco: Vector3 | null = null;

  // Um foco pedido antes de o volante chegar é aplicado quando ele entrar.
  let focoPendente: PontoDoVolante | null = null;

  let quadroPedido = 0;
  let destruido = false;

  function noMundo(ponto: PontoDoVolante, comExplosao = true) {
    const [u, v, w] = ponto;
    const alvo = new Vector3(
      centro.x + w * metade.x,
      centro.y + v * metade.y,
      centro.z + u * metade.z,
    );
    // Na vista explodida, os pontos da frente acompanham as peças da frente.
    if (comExplosao && w < 0) {
      alvo.x -= explosao * 2.6 * metade.x;
    }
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
    distanciaBase = (largo * 1.35) / Math.tan(Math.min(vertical, horizontal));
    controles.minDistance = distanciaBase * 0.35;
    controles.maxDistance = distanciaBase * 2;
    camera.updateProjectionMatrix();
    pedirQuadro();
  }

  function posicionarCamera(direcao: Vector3, distancia: number) {
    camera.position.copy(controles.target).addScaledVector(direcao, distancia);
    camera.lookAt(controles.target);
  }

  function aplicarExplosao() {
    for (const { peca, base, desvio } of pecas) {
      peca.position.copy(base).addScaledVector(desvio, explosao);
    }
  }

  function quadro(agora: number) {
    quadroPedido = 0;
    let continuar = controles.update();

    const alvoDaExplosao = explodido ? 1 : 0;
    if (explosao !== alvoDaExplosao) {
      const t = poucoMovimento ? 1 : Math.min(1, (agora - explosaoInicio) / TEMPO_DA_EXPLOSAO);
      explosao = explosaoDe + (alvoDaExplosao - explosaoDe) * suave(t);
      if (t >= 1) {
        explosao = alvoDaExplosao;
      }
      aplicarExplosao();
      continuar = true;
    }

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

    // Cada peça sai na direção da profundidade dela: a frente vem para o
    // piloto, as costas vão para trás e as manoplas se abrem para os lados.
    pecas.length = 0;
    volante.traverse((objeto) => {
      if (!(objeto instanceof Mesh)) {
        return;
      }
      const meio = new Box3().setFromObject(objeto).getCenter(new Vector3());
      const profundidade = (meio.x - centro.x) / metade.x;
      const lado = (meio.z - centro.z) / metade.z;
      const nomes = (Array.isArray(objeto.material) ? objeto.material : [objeto.material])
        .map((material) => material.name)
        .join(' ');
      const frente = PECA_DA_FRENTE.test(`${objeto.name} ${nomes}`);
      // Três camadas: detalhes da frente (tela, botões, adesivos), corpo e
      // costas; as manoplas se abrem para os lados.
      const camada = frente ? -1 : profundidade > 0.35 ? 1 : 0;
      const desvio = new Vector3(
        camada * 2.6 * metade.x,
        0,
        camada === 0 && Math.abs(lado) > 0.75 ? Math.sign(lado) * 0.18 * metade.z : 0,
      );
      // O desvio é no mundo; a peça pode estar num nó escalado.
      const escala = objeto.parent?.getWorldScale(new Vector3()) ?? new Vector3(1, 1, 1);
      desvio.divide(escala);
      pecas.push({ peca: objeto, base: objeto.position.clone(), desvio });
    });
    aplicarExplosao();

    controles.target.copy(centro);
    ajustar();
    if (!foco) {
      posicionarCamera(explodido ? TRES_QUARTOS : DE_FRENTE, distanciaBase);
    }
    if (focoPendente) {
      api.focar(focoPendente);
    }
    opcoes.aoMudarDeEstado?.('pronto');
    pedirQuadro();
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
    explodir(novo) {
      if (novo === explodido) {
        return;
      }
      explodido = novo;
      explosaoDe = explosao;
      explosaoInicio = performance.now();
      // Explodido, a câmera vai para três quartos, onde as camadas aparecem.
      moverPara(centro.clone(), distanciaBase * (novo ? 1.25 : 1), novo ? TRES_QUARTOS : DE_FRENTE);
    },
    focar(ponto) {
      focoPendente = ponto;
      if (!volante) {
        return;
      }
      if (!ponto) {
        moverPara(centro.clone(), distanciaBase, explodido ? TRES_QUARTOS : DE_FRENTE);
        return;
      }
      // Pontos das costas (borboletas, engate) são vistos por trás, de lado.
      const direcao =
        ponto[2] > 0.3
          ? new Vector3(0.75, 0.2, Math.sign(ponto[0] || 1) * 0.65).normalize()
          : explodido
            ? TRES_QUARTOS
            : new Vector3(-1, 0.12 + ponto[1] * 0.15, ponto[0] * 0.35).normalize();
      moverPara(noMundo(ponto), distanciaBase * (ponto[2] > 0.3 ? 0.85 : 0.62), direcao);
    },
    projetar(ponto) {
      const alvo = noMundo(ponto).project(camera);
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
