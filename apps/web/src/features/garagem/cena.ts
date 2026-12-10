import {
  Box3,
  Raycaster,
  Vector2,
  CanvasTexture,
  CircleGeometry,
  Color,
  DirectionalLight,
  DoubleSide,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NeutralToneMapping,
  type Object3D,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  RingGeometry,
  Scene,
  SRGBColorSpace,
  Texture,
  Vector3,
  WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { Efeitos } from './efeitos';
import { estudioDeFoto, liberarEstudio } from './estudio';
import { trocarPor4k } from './texturas-4k';
import { conexaoBoa } from './arquivos';
import { aparelhoForte, desenhoPorSoftware, preferePoucoMovimento } from './suporte';
import {
  carregarModelo,
  carregarVolante,
  carroDoModelo,
  versaoPronta,
  volantePronto,
} from './modelo';
import { aplicarTinta, revelado } from './tinta';
import { type Tinta, tintaPorId } from './tintas';
import type { ModeloDoSite } from './modelos';
import { idiomaAtual } from '../../shared/i18n/idioma';

export type VariacaoDeAsa = 'padrao' | 'carga' | 'arrasto' | 'evolucao';
export type VariacaoDeAssoalho = 'padrao' | 'canais' | 'borda';
export type Composto = 'macio' | 'medio' | 'duro';

export interface Visual {
  asaDianteira: VariacaoDeAsa;
  asaTraseira: VariacaoDeAsa;
  assoalho: VariacaoDeAssoalho;
  pneus: Composto | null;
}

export interface Pintura {
  /** O carro baixado do Sketchfab (ou pintado pelo site) que vai para o palco. */
  modelo: ModeloDoSite;
  visual?: Partial<Visual> | undefined;
  /** Uma pintura especial do carro (tintas.ts); sem ela, a oficial. */
  tinta?: string | null | undefined;
  /** O carro de onde vem o volante (montagem); sem ele, o do próprio carro. */
  volante?: ModeloDoSite | null | undefined;
}

/** O volante de outro carro pedido pela montagem, ou null. */
function volanteDe(pintura: Pintura) {
  return pintura.volante && pintura.volante !== pintura.modelo ? pintura.volante : null;
}

/** A pintura especial pedida, se for deste carro. */
function tintaDa(pintura: Pintura): Tinta | undefined {
  const tinta = tintaPorId(pintura.tinta);
  return tinta?.modelo === pintura.modelo ? tinta : undefined;
}

/** Quanto tempo a pintura nova leva para escorrer do bico à asa traseira. */
const TEMPO_DA_TINTA = 900;

export type Ponto = readonly [number, number, number];

export interface PontoNaTela {
  x: number;
  y: number;
  visivel: boolean;
}

export interface Garagem {
  pintar: (pintura: Pintura) => void;
  abrirAsa: (aberta: boolean) => void;
  girar: (girando: boolean) => void;
  focar: (ponto: Ponto | null) => void;
  /** Leva a câmera para perto do volante, no cockpit (ou de volta ao carro inteiro). */
  aproximarDoVolante: (perto: boolean) => void;
  projetar: (ponto: Ponto) => PontoNaTela;
  /** Verdadeiro enquanto o carro ainda não chegou (o palco fica vazio). */
  carregando: () => boolean;
  destruir: () => void;
  /**
   * Verdadeiro quando o navegador desenha o 3D sem placa de vídeo (por
   * software). Nesse caso o carro fica parado até alguém arrastar: girando
   * sozinho, cada quadro travaria a página inteira.
   */
  leve: boolean;
}

export interface OpcoesDaGaragem {
  girando: boolean;
  /** Chamada a cada quadro desenhado, depois que a câmera ou o carro mudaram. */
  aoDesenhar?: () => void;
}

const CENTRO_DO_CARRO: Ponto = [0, 0.45, 0];
/** Até onde a roda do mouse (ou a pinça) chega: perto o bastante para ler os logos. */
const DISTANCIA_MINIMA = 2.2;
/** Mais perto que isso, a pintura e os logos passam para 4K (texturas-4k.ts). */
const DISTANCIA_DO_4K = 5.5;
/** A distância do duplo clique numa peça. */
const DISTANCIA_DE_PERTO = 2.6;

const FLAP_FECHADO = -0.7;
const FLAP_ABERTO = -0.05;

const VISUAL_PADRAO: Visual = {
  asaDianteira: 'padrao',
  asaTraseira: 'padrao',
  assoalho: 'padrao',
  pneus: null,
};

const COR_DO_COMPOSTO: Record<Composto, string> = {
  macio: '#ff2a14',
  medio: '#ffd100',
  duro: '#f4f4f5',
};

/**
 * O carro baixado com as peças da montagem. Enquanto o modelo não chega, o
 * conjunto fica vazio: o palco mostra o aviso de carregamento.
 */
function carro(pintura: Pintura, baixado: Group | null) {
  const visual = { ...VISUAL_PADRAO, ...pintura.visual };

  if (!baixado) {
    return { conjunto: new Group(), dobradica: new Group() };
  }

  const montado = carroDoModelo(
    baixado,
    {
      asaDianteira: visual.asaDianteira,
      asaTraseira: visual.asaTraseira,
      corDoComposto: visual.pneus ? COR_DO_COMPOSTO[visual.pneus] : null,
      volante: volanteDe(pintura) ? volantePronto(volanteDe(pintura) ?? pintura.modelo) : null,
    },
    FLAP_FECHADO,
  );
  const tinta = tintaDa(pintura);
  if (tinta) {
    aplicarTinta(montado.conjunto, tinta);
  }
  return montado;
}

function chao(reflexos: Texture) {
  const conjunto = new Group();
  const base = new Mesh(
    new CircleGeometry(4.2, 96),
    // Piso quase preto e acetinado. O reflexo vem preso no material porque o
    // three só respeita envMapIntensity com envMap próprio (com o
    // cena.environment, vale a força da cena inteira e o piso ficava cinza).
    new MeshStandardMaterial({
      color: '#060607',
      roughness: 0.55,
      metalness: 0,
      envMap: reflexos,
      envMapIntensity: 0.03,
    }),
  );
  base.rotation.x = -Math.PI / 2;
  base.receiveShadow = true;

  // Sombra de contato: escurece o piso logo abaixo do carro, onde quase não
  // chega luz, e assenta o carro no chão.
  const contato = new Mesh(
    new PlaneGeometry(6.4, 2.8),
    new MeshBasicMaterial({
      map: texturaDaSombraDeContato(),
      transparent: true,
      depthWrite: false,
    }),
  );
  contato.rotation.x = -Math.PI / 2;
  contato.position.y = 0.003;

  const borda = new Mesh(
    new RingGeometry(4.15, 4.22, 64),
    new MeshBasicMaterial({ color: '#ff2a14', side: DoubleSide, transparent: true, opacity: 0.6 }),
  );
  borda.rotation.x = -Math.PI / 2;
  borda.position.y = 0.005;

  conjunto.add(base, contato, borda);

  return conjunto;
}

function texturaDaSombraDeContato() {
  const tela = document.createElement('canvas');
  tela.width = 256;
  tela.height = 128;
  const contexto = tela.getContext('2d');

  if (contexto) {
    contexto.translate(128, 64);
    contexto.scale(2, 1);
    const sombra = contexto.createRadialGradient(0, 0, 0, 0, 0, 64);
    sombra.addColorStop(0, 'rgba(0, 0, 0, 0.85)');
    sombra.addColorStop(0.55, 'rgba(0, 0, 0, 0.45)');
    sombra.addColorStop(1, 'rgba(0, 0, 0, 0)');
    contexto.fillStyle = sombra;
    contexto.fillRect(-64, -64, 128, 128);
  }

  return new CanvasTexture(tela);
}

function liberar(raiz: Object3D) {
  raiz.traverse((objeto) => {
    // As peças do modelo baixado são da cópia carregada uma vez só.
    if (objeto instanceof Mesh && !objeto.userData.compartilhado) {
      objeto.geometry.dispose();
      const materiais = Array.isArray(objeto.material) ? objeto.material : [objeto.material];

      for (const usado of materiais) {
        for (const valor of Object.values(usado)) {
          if (valor instanceof Texture) {
            valor.dispose();
          }
        }

        usado.dispose();
      }
    }
  });
}

// Quadros acima disso (menos de 40 por segundo) fazem a qualidade baixar um
// degrau: primeiro saem os efeitos, depois a resolução cai até 1x.
const QUADRO_LENTO_MS = 25;
const QUADROS_PARA_AVALIAR = 45;

/** Campo de visão vertical do palco largo do computador. */
const CAMPO_DE_VISAO = 35;
/** Proporção a partir da qual o carro inteiro cabe na largura com esse campo. */
const PROPORCAO_DE_REFERENCIA = 1.6;

/**
 * Num palco estreito (celular), abre o campo de visão para que a largura
 * mostrada continue a mesma do computador: o carro não sai pelas laterais.
 */
export function campoDeVisao(proporcao: number) {
  if (proporcao >= PROPORCAO_DE_REFERENCIA) {
    return CAMPO_DE_VISAO;
  }

  const meio = (CAMPO_DE_VISAO * Math.PI) / 360;
  const aberto = Math.atan((Math.tan(meio) * PROPORCAO_DE_REFERENCIA) / proporcao);

  return (aberto * 360) / Math.PI;
}

export function montarGaragem(
  recipiente: HTMLElement,
  pintura: Pintura,
  { girando, aoDesenhar }: OpcoesDaGaragem,
): Garagem {
  performance.mark('drs:3d:montando');
  const renderizador = new WebGLRenderer({ antialias: true, alpha: true });
  const leve = desenhoPorSoftware();
  let resolucao = leve ? 1 : Math.min(window.devicePixelRatio, 2);
  renderizador.setPixelRatio(resolucao);
  renderizador.outputColorSpace = SRGBColorSpace;
  // Tone mapping neutro (Khronos PBR Neutral): segura os brilhos fortes sem
  // desbotar nem desviar as cores das equipes.
  renderizador.toneMapping = NeutralToneMapping;
  renderizador.shadowMap.enabled = !leve;
  renderizador.shadowMap.type = PCFShadowMap;
  // A luz e o carro ficam parados; só a câmera gira. A sombra é refeita só
  // quando o carro muda ou o flap se mexe, e não a cada quadro.
  renderizador.shadowMap.autoUpdate = false;
  renderizador.shadowMap.needsUpdate = true;
  recipiente.append(renderizador.domElement);

  const cena = new Scene();
  const camera = new PerspectiveCamera(CAMPO_DE_VISAO, 1, 0.05, 100);
  camera.position.set(6.4, 3.2, 6.4);

  // Reflexos de um estúdio de foto com softboxes (estudio.ts), gerado no
  // próprio navegador. A maior parte da luz do carro vem dele; as luzes
  // diretas abaixo só desenham a sombra e um contorno.
  const geradorDeReflexos = new PMREMGenerator(renderizador);
  const estudio = estudioDeFoto();
  const reflexos = geradorDeReflexos.fromScene(estudio, 0.02).texture;
  cena.environment = reflexos;
  cena.environmentIntensity = 1;
  liberarEstudio(estudio);
  geradorDeReflexos.dispose();

  cena.add(new HemisphereLight(new Color('#ffffff'), new Color('#20202a'), 0.15));

  const sol = new DirectionalLight('#ffffff', 1.3);
  sol.position.set(3, 9, 4);
  sol.castShadow = !leve;
  sol.shadow.mapSize.set(2048, 2048);
  sol.shadow.radius = 6;
  sol.shadow.bias = -0.0004;
  sol.shadow.normalBias = 0.02;
  Object.assign(sol.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 20 });
  sol.shadow.camera.updateProjectionMatrix();
  cena.add(sol);

  const contraluz = new DirectionalLight('#cfe0ff', 0.5);
  contraluz.position.set(-6, 4, -5);
  cena.add(contraluz);

  // Só desenha um quadro novo quando algo mudou: câmera, flap, carro,
  // tamanho ou uma pintura que acabou de carregar. Parado, o 3D não gasta nada.
  let pedido = true;
  const pedirQuadro = () => {
    pedido = true;
  };
  const refazerSombra = () => {
    renderizador.shadowMap.needsUpdate = true;
    pedido = true;
  };

  let atual = carro(pintura, null);
  let pinturaAtual = pintura;
  const paraLiberar: Object3D[] = [];
  cena.add(chao(reflexos), atual.conjunto);

  const controles = new OrbitControls(camera, renderizador.domElement);
  controles.target.set(...CENTRO_DO_CARRO);
  controles.enableDamping = true;
  controles.enablePan = false;
  controles.minDistance = DISTANCIA_MINIMA;
  controles.maxDistance = 13;
  controles.maxPolarAngle = Math.PI / 2.15;
  controles.autoRotate = girando && !leve;
  controles.autoRotateSpeed = 1.1;
  controles.addEventListener('change', pedirQuadro);

  let anguloDesejado = FLAP_FECHADO;
  const alvoDesejado = new Vector3(...CENTRO_DO_CARRO);
  const projetado = new Vector3();

  function ajustar() {
    const { clientWidth: largura, clientHeight: altura } = recipiente;

    if (largura === 0 || altura === 0) {
      return;
    }

    renderizador.setSize(largura, altura);
    efeitos?.ajustar(largura, altura);
    camera.aspect = largura / altura;
    camera.fov = campoDeVisao(camera.aspect);
    camera.updateProjectionMatrix();
    pedido = true;
  }

  let efeitos: Efeitos | null = null;
  let destruida = false;
  // Vira verdadeiro quando a qualidade baixou: os efeitos não voltam mais.
  let reduzida = false;

  if (!leve && aparelhoForte()) {
    void import('./efeitos').then(({ criarEfeitos }) => {
      if (destruida || reduzida) {
        return;
      }

      const { clientWidth: largura, clientHeight: altura } = recipiente;
      efeitos = criarEfeitos(renderizador, cena, camera, largura || 1, altura || 1);
      pedido = true;
    });
  }

  // Qualidade que se ajusta: se o aparelho não segura 40 quadros por segundo
  // com o carro girando, tira os efeitos e depois baixa a resolução.
  let ultimoQuadro = 0;
  let somaDosQuadros = 0;
  let quadrosSeguidos = 0;

  function medir(agora: number) {
    const intervalo = agora - ultimoQuadro;
    ultimoQuadro = agora;

    // Um intervalo longo é pausa (carro parado, aba escondida), não lentidão.
    if (intervalo > 250) {
      somaDosQuadros = 0;
      quadrosSeguidos = 0;
      return;
    }

    somaDosQuadros += intervalo;
    quadrosSeguidos += 1;

    if (quadrosSeguidos < QUADROS_PARA_AVALIAR) {
      return;
    }

    const media = somaDosQuadros / quadrosSeguidos;
    somaDosQuadros = 0;
    quadrosSeguidos = 0;

    if (media <= QUADRO_LENTO_MS) {
      return;
    }

    if (efeitos) {
      efeitos.destruir();
      efeitos = null;
      reduzida = true;
    } else if (resolucao > 1) {
      resolucao = Math.max(1, resolucao - 0.5);
      renderizador.setPixelRatio(resolucao);
      ajustar();
    }
  }

  function quadro(agora: number) {
    escorrer(agora);
    const angulo = atual.dobradica.rotation.z;

    if (Math.abs(anguloDesejado - angulo) > 0.0005) {
      atual.dobradica.rotation.z += (anguloDesejado - angulo) * 0.12;
      refazerSombra();
    }

    if (controles.target.distanceToSquared(alvoDesejado) > 1e-7) {
      controles.target.lerp(alvoDesejado, 0.08);
    }

    if (distanciaDesejada !== null) {
      const distancia = camera.position.distanceTo(controles.target);
      const nova = distancia + (distanciaDesejada - distancia) * 0.1;
      camera.position.sub(controles.target).setLength(nova).add(controles.target);
      if (Math.abs(distanciaDesejada - nova) < 0.01) {
        if (!pertoDoVolante) {
          controles.minDistance = DISTANCIA_MINIMA;
        }
        distanciaDesejada = null;
      }
    }

    // Dispara 'change' (e pede um quadro) quando a câmera se mexe.
    controles.update();
    verSe4k();

    if (!pedido) {
      ultimoQuadro = 0;
      // Parado: a imagem é refinada por alguns quadros (efeitos.ts) e depois
      // o palco não gasta mais nada.
      if (efeitos?.refinar()) {
        aoDesenhar?.();
      }
      return;
    }

    pedido = false;

    if (ultimoQuadro > 0) {
      medir(agora);
    } else {
      ultimoQuadro = agora;
    }

    if (efeitos) {
      efeitos.renderizar();
    } else {
      renderizador.render(cena, camera);
    }

    // O carro antigo só é liberado depois que o novo foi desenhado: assim os
    // shaders que os dois usam continuam prontos e a troca de peça não
    // recompila nada.
    for (const antigo of paraLiberar.splice(0)) {
      liberar(antigo);
    }

    aoDesenhar?.();
  }

  // Fora da tela, nem o laço de animação roda.
  let naTela = true;
  let compilado = false;
  const vigia = new IntersectionObserver(([entrada]) => {
    const agora = entrada?.isIntersecting ?? true;

    if (agora === naTela) {
      return;
    }

    naTela = agora;
    pedido = true;
    ultimoQuadro = 0;

    if (compilado) {
      renderizador.setAnimationLoop(naTela ? quadro : null);
    }
  });
  vigia.observe(recipiente);

  const observador = new ResizeObserver(ajustar);
  observador.observe(recipiente);
  ajustar();

  // Os shaders são compilados em segundo plano quando o navegador deixa
  // (KHR_parallel_shader_compile); a página não congela enquanto o 3D chega.
  void renderizador
    .compileAsync(cena, camera)
    .catch(() => undefined)
    .then(() => {
      compilado = true;

      if (!destruida && naTela) {
        renderizador.setAnimationLoop(quadro);
      }
    });

  /** Monta de novo o carro no palco com a melhor versão do modelo que já chegou. */
  function trocar(nova: Pintura) {
    pinturaAtual = nova;
    const angulo = atual.dobradica.rotation.z;
    cena.remove(atual.conjunto);
    paraLiberar.push(atual.conjunto);
    atual = carro(nova, melhorNaPlaca(nova.modelo));
    atual.dobradica.rotation.z = angulo;
    cena.add(atual.conjunto);
    refazerSombra();
    // O carro que acabou de chegar (ou mudou) pode ter o volante em outro lugar.
    if (pertoDoVolante) {
      mirarNoVolante();
    }

    // O volante de outra equipe entra quando chegar.
    const outro = volanteDe(nova);
    if (outro && !volantePronto(outro)) {
      void carregarVolante(outro)
        .then(() => {
          if (!destruida && volanteDe(pinturaAtual) === outro) {
            trocar(pinturaAtual);
          }
        })
        .catch(() => undefined);
    }
  }

  // Perto do volante: a câmera fica atrás do cockpit, olhando por cima do
  // ombro do piloto, e o carro para de girar.
  let pertoDoVolante = false;
  const ACIMA_DO_OMBRO = new Vector3(-1, 0.6, 0.08).normalize();
  let distanciaDesejada: number | null = null;
  let girandoAntes = false;

  function mirarNoVolante() {
    const volante =
      atual.conjunto.getObjectByName('volante-trocado') ??
      atual.conjunto.getObjectByName('volante');
    if (!volante) {
      return;
    }
    atual.conjunto.updateMatrixWorld(true);
    new Box3().setFromObject(volante).getCenter(alvoDesejado);
    // Por cima do ombro do piloto, olhando por dentro do halo.
    const distancia = camera.position.distanceTo(controles.target);
    controles.target.copy(alvoDesejado);
    camera.position.copy(alvoDesejado).addScaledVector(ACIMA_DO_OMBRO, distancia);
    distanciaDesejada = 0.55;
    pedido = true;
  }

  function aproximarDoVolante(perto: boolean) {
    if (perto === pertoDoVolante) {
      return;
    }
    pertoDoVolante = perto;
    if (perto) {
      girandoAntes = controles.autoRotate;
      controles.autoRotate = false;
      controles.minDistance = 0.3;
      mirarNoVolante();
    } else {
      controles.autoRotate = girandoAntes;
      alvoDesejado.set(...CENTRO_DO_CARRO);
      distanciaDesejada = 9;
    }
    pedido = true;
  }

  // De perto, num aparelho forte e com boa conexão, a pintura e os logos do
  // carro passam para 4K. O download começa só na primeira aproximação.
  const aguenta4k = !leve && aparelhoForte() && renderizador.capabilities.maxTextureSize >= 4096;
  const com4k = new Set<ModeloDoSite>();

  function verSe4k() {
    const modelo = pinturaAtual.modelo;
    if (
      !aguenta4k ||
      com4k.has(modelo) ||
      camera.position.distanceTo(controles.target) > DISTANCIA_DO_4K ||
      !conexaoBoa()
    ) {
      return;
    }
    const raiz = melhorNaPlaca(modelo);
    if (raiz?.userData.detalhe !== 'completo') {
      return;
    }
    com4k.add(modelo);
    void trocarPor4k(modelo, raiz, (textura) => {
      if (!destruida) {
        renderizador.initTexture(textura);
        pedirQuadro();
      }
    })
      .then(() => performance.mark(`drs:carro-4k:${modelo}`))
      .catch(() => com4k.delete(modelo));
  }

  // Duplo clique numa peça: a câmera chega perto dela e o carro para de
  // girar. Outro duplo clique (ou no vazio) volta para o carro inteiro.
  const raio = new Raycaster();
  const ponteiro = new Vector2();
  let dePerto: { distancia: number; girando: boolean } | null = null;

  function aoDuploClique(evento: MouseEvent) {
    if (pertoDoVolante) {
      return;
    }
    const caixa = renderizador.domElement.getBoundingClientRect();
    ponteiro.set(
      ((evento.clientX - caixa.left) / caixa.width) * 2 - 1,
      -((evento.clientY - caixa.top) / caixa.height) * 2 + 1,
    );
    raio.setFromCamera(ponteiro, camera);
    const [toque] = dePerto ? [] : raio.intersectObject(atual.conjunto, true);

    if (toque) {
      dePerto = {
        distancia: camera.position.distanceTo(controles.target),
        girando: controles.autoRotate,
      };
      controles.autoRotate = false;
      alvoDesejado.copy(toque.point);
      distanciaDesejada = DISTANCIA_DE_PERTO;
    } else if (dePerto) {
      controles.autoRotate = dePerto.girando;
      alvoDesejado.set(...CENTRO_DO_CARRO);
      distanciaDesejada = dePerto.distancia;
      dePerto = null;
    }
    pedido = true;
  }
  renderizador.domElement.addEventListener('dblclick', aoDuploClique);

  // A pintura especial escorre do bico para a asa traseira (e volta, quando
  // sai). Quem prefere menos movimento vê a troca direta.
  let escorrendo: {
    tinta: Tinta;
    de: number;
    para: number;
    inicio: number;
    aoAcabar?: () => void;
  } | null = null;

  function escorrer(agora: number) {
    if (!escorrendo) {
      return;
    }
    const { tinta, de, para, aoAcabar } = escorrendo;
    escorrendo.inicio ||= agora;
    const andou = Math.min(1, (agora - escorrendo.inicio) / TEMPO_DA_TINTA);
    const suave = andou * andou * (3 - 2 * andou);
    revelado(tinta).value = de + (para - de) * suave;
    pedido = true;
    if (andou >= 1) {
      escorrendo = null;
      aoAcabar?.();
    }
  }

  let trocaDeTinta = 0;

  function pintar(nova: Pintura) {
    const antiga = tintaDa(pinturaAtual);
    const tinta = tintaDa(nova);
    const mesmoCarro = nova.modelo === pinturaAtual.modelo;
    const semAnimacao = !mesmoCarro || leve || preferePoucoMovimento() || esperando;

    if (escorrendo) {
      revelado(escorrendo.tinta).value = escorrendo.para;
      escorrendo = null;
    }

    if (antiga?.id === tinta?.id || semAnimacao) {
      if (tinta) {
        revelado(tinta).value = 1;
      }
      trocar(nova);
      baixarModelo(nova.modelo);
      return;
    }

    const vez = ++trocaDeTinta;
    pinturaAtual = nova;

    const entrarComTinta = () => {
      if (!tinta) {
        trocar(nova);
        return;
      }
      revelado(tinta).value = 0;
      const proximo = carro(nova, melhorNaPlaca(nova.modelo));
      // O shader da pintura é compilado antes de o carro entrar no palco.
      void renderizador
        .compileAsync(proximo.conjunto, camera, cena)
        .catch(() => undefined)
        .then(() => {
          liberar(proximo.conjunto);
          if (destruida || vez !== trocaDeTinta) {
            return;
          }
          trocar(nova);
          escorrendo = { tinta, de: 0, para: 1, inicio: 0 };
          pedirQuadro();
        });
    };

    if (antiga) {
      // A especial escorre para fora antes de a nova entrar.
      escorrendo = {
        tinta: antiga,
        de: revelado(antiga).value,
        para: 0,
        inicio: 0,
        aoAcabar: () => {
          revelado(antiga).value = 1;
          if (vez === trocaDeTinta) {
            entrarComTinta();
          }
        },
      };
      pedirQuadro();
    } else {
      entrarComTinta();
    }
  }

  // Até o carro chegar, o palco mostra a foto de lado dele (posta pela página)
  // e o aviso de carregamento. Se o download falhar, o aviso vira um botão
  // para tentar de novo.
  const aviso = avisoDeCarregamento(recipiente, () => baixarModelo(pinturaAtual.modelo));
  let esperando = false;

  function esperar(estado: 'pronto' | 'carregando' | 'falhou') {
    esperando = estado !== 'pronto';
    atual.conjunto.visible = !esperando;
    if (esperando) {
      delete recipiente.dataset.carroNaTela;
    } else {
      recipiente.dataset.carroNaTela = '';
    }
    aviso.mostrar(estado);
    pedirQuadro();
  }

  // Texturas e shaders vão para a placa de vídeo antes de o carro entrar no
  // palco, aos poucos. Mandar tudo de uma vez no primeiro desenho congelava a
  // página por quase um segundo na troca de equipe.
  const naPlaca = new WeakSet<Object3D>();

  /** A melhor versão do modelo que já está na placa de vídeo. */
  function melhorNaPlaca(modelo: ModeloDoSite) {
    for (const detalhe of ['completo', 'leve'] as const) {
      const raiz = versaoPronta(modelo, detalhe);
      if (raiz && naPlaca.has(raiz)) {
        return raiz;
      }
    }
    return null;
  }

  async function prepararNaPlaca(raiz: Object3D) {
    if (naPlaca.has(raiz)) {
      return;
    }

    const texturas = new Set<Texture>();
    raiz.traverse((objeto) => {
      if (objeto instanceof Mesh) {
        for (const material of [objeto.material].flat()) {
          for (const valor of Object.values(material)) {
            if (valor instanceof Texture) {
              texturas.add(valor);
            }
          }
        }
      }
    });

    // Até ~8 ms de envio por quadro: as texturas pequenas da versão leve vão
    // todas de uma vez; as de 2048 px da completa, uma ou duas por quadro.
    let inicio = performance.now();
    for (const textura of texturas) {
      if (performance.now() - inicio > 8) {
        await new Promise((proximo) => requestAnimationFrame(proximo));
        if (destruida) {
          return;
        }
        inicio = performance.now();
      }
      renderizador.initTexture(textura);
    }

    await renderizador.compileAsync(raiz, camera, cena).catch(() => undefined);
    naPlaca.add(raiz);
  }

  function entrar(modelo: ModeloDoSite, raiz: Object3D) {
    return prepararNaPlaca(raiz).then(() => {
      // A leve não volta para o lugar da completa.
      if (destruida || pinturaAtual.modelo !== modelo || melhorNaPlaca(modelo) !== raiz) {
        return;
      }
      trocar(pinturaAtual);
      esperar('pronto');
      // Marcas para medir o tempo até o carro aparecer (testes de desempenho).
      performance.mark(`drs:carro-na-tela:${String(raiz.userData.detalhe)}:${modelo}`);
    });
  }

  function baixarModelo(modelo: ModeloDoSite) {
    const pronto = melhorNaPlaca(modelo);

    if (pronto?.userData.detalhe === 'completo') {
      esperar('pronto');
      return;
    }

    // A versão leve aparece primeiro; a completa entra no lugar dela quando
    // chegar e estiver na placa de vídeo.
    esperar(pronto ? 'pronto' : 'carregando');
    const leve = pronto
      ? Promise.resolve(undefined)
      : carregarModelo(modelo, 'leve').then((raiz) => entrar(modelo, raiz));
    const completo = carregarModelo(modelo, 'completo').then((raiz) => entrar(modelo, raiz));

    // Só falha se as duas versões falharem.
    void Promise.allSettled([leve, completo]).then(([deLeve, deCompleto]) => {
      if (
        !destruida &&
        pinturaAtual.modelo === modelo &&
        deLeve.status === 'rejected' &&
        deCompleto.status === 'rejected'
      ) {
        esperar('falhou');
      }
    });
  }

  baixarModelo(pintura.modelo);

  return {
    leve,
    pintar,
    abrirAsa: (aberta) => {
      anguloDesejado = aberta ? FLAP_ABERTO : FLAP_FECHADO;
    },
    girar: (ativo) => {
      controles.autoRotate = ativo && !pertoDoVolante && !dePerto;
      girandoAntes = ativo;
      if (dePerto) {
        dePerto.girando = ativo;
      }
      pedido = true;
    },
    focar: (ponto) => {
      alvoDesejado.set(...(ponto ?? CENTRO_DO_CARRO));
    },
    aproximarDoVolante,
    projetar: (ponto) => {
      projetado.set(...ponto).project(camera);

      return {
        x: ((projetado.x + 1) / 2) * recipiente.clientWidth,
        y: ((1 - projetado.y) / 2) * recipiente.clientHeight,
        visivel: projetado.z < 1,
      };
    },
    carregando: () => esperando,
    destruir: () => {
      destruida = true;
      aviso.remover();
      renderizador.setAnimationLoop(null);
      efeitos?.destruir();
      vigia.disconnect();
      observador.disconnect();
      controles.removeEventListener('change', pedirQuadro);
      renderizador.domElement.removeEventListener('dblclick', aoDuploClique);
      controles.dispose();
      paraLiberar.forEach(liberar);
      liberar(cena);
      reflexos.dispose();
      renderizador.dispose();
      renderizador.domElement.remove();
    },
  };
}

/** O aviso de "carregando" no meio do palco, montado sem CSS de fora. */
function avisoDeCarregamento(recipiente: HTMLElement, tentarDeNovo: () => void) {
  if (getComputedStyle(recipiente).position === 'static') {
    recipiente.style.position = 'relative';
  }

  const ingles = idiomaAtual() === 'en';
  const aviso = document.createElement('div');
  aviso.setAttribute('role', 'status');
  Object.assign(aviso.style, {
    position: 'absolute',
    inset: '0',
    display: 'none',
    flexDirection: 'column',
    alignItems: 'center',
    // Embaixo, para não cobrir a foto do carro que fica no palco.
    justifyContent: 'flex-end',
    paddingBottom: '18px',
    gap: '12px',
    color: '#a5a7b0',
    fontSize: '0.9rem',
    fontWeight: '600',
    textAlign: 'center',
    pointerEvents: 'none',
  });

  const roda = document.createElement('span');
  Object.assign(roda.style, {
    width: '34px',
    height: '34px',
    border: '3px solid rgb(255 255 255 / 0.14)',
    borderTopColor: '#e10600',
    borderRadius: '50%',
  });
  const texto = document.createElement('span');
  const botao = document.createElement('button');
  botao.type = 'button';
  botao.textContent = ingles ? 'Try again' : 'Tentar de novo';
  Object.assign(botao.style, {
    pointerEvents: 'auto',
    padding: '8px 16px',
    border: '1px solid rgb(255 255 255 / 0.25)',
    borderRadius: '999px',
    background: 'transparent',
    color: '#f4f4f5',
    font: 'inherit',
    cursor: 'pointer',
  });
  botao.addEventListener('click', tentarDeNovo);
  aviso.append(roda, texto, botao);
  recipiente.append(aviso);

  const semMovimento = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let giro: Animation | null = null;

  return {
    mostrar(estado: 'pronto' | 'carregando' | 'falhou') {
      const carregando = estado === 'carregando';
      aviso.style.display = estado === 'pronto' ? 'none' : 'flex';
      roda.style.display = carregando ? '' : 'none';
      botao.style.display = estado === 'falhou' ? '' : 'none';
      texto.textContent = carregando
        ? ingles
          ? 'Loading the car…'
          : 'Carregando o carro…'
        : ingles
          ? 'Could not load the car.'
          : 'Não deu para carregar o carro.';
      if (carregando && !giro && !semMovimento) {
        giro = roda.animate([{ transform: 'rotate(0turn)' }, { transform: 'rotate(1turn)' }], {
          duration: 900,
          iterations: Infinity,
        });
      } else if (!carregando) {
        giro?.cancel();
        giro = null;
      }
    },
    remover() {
      giro?.cancel();
      botao.removeEventListener('click', tentarDeNovo);
      aviso.remove();
    },
  };
}
