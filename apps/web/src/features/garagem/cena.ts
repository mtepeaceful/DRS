import { type DecalqueDTO, type DecalquesDTO, VEICULO_PADRAO, VEICULOS } from '@drs/contracts';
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
  AdditiveBlending,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NeutralToneMapping,
  type Object3D,
  Matrix3,
  Matrix4,
  PCFShadowMap,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
  PMREMGenerator,
  RingGeometry,
  Scene,
  SkinnedMesh,
  SRGBColorSpace,
  Texture,
  Vector3,
  WebGLRenderer,
  MathUtils,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import type { Efeitos } from './efeitos';
import { estudioDeFoto, liberarEstudio } from './estudio';
import { trocarPor4k } from './texturas-4k';
import { conexaoBoa } from './arquivos';
import { preferePoucoMovimento } from './suporte';
import { desmarcarAbrindo, marcarAbrindo, marcarComoPesado, nivelDo3d } from './nivel-do-3d';
import {
  resolucaoCheia,
  resolucaoNoDegrau,
  resolucaoParada,
  DEGRAUS,
  ULTIMO_DEGRAU,
} from './qualidade';
import { seloDeQualidade } from './selo-de-qualidade';
import {
  carregarModelo,
  carregarVolante,
  carroDoModelo,
  versaoPronta,
  volantePronto,
} from './modelo';
import { type Adesivos, criarAdesivos } from './decalques';
import { paletaDaPintura } from './paleta';
import { lugarDaCabeca } from './piloto/lugar';
import { pilotoEmPe } from './piloto/corpo';
import { porPiloto, porVolante, type Sentado } from './piloto/no-carro';
import { capaceteNoCarro } from './piloto/quem-pilota';
import { roupaNoCarro } from './piloto/roupa';
import { coresDoTraje } from './piloto/traje';
import { pintarVeiculo } from './pintura-do-veiculo';
import { liberarAdesivos, recebeAdesivo, revelado } from './tinta';
import type { CompostoDoPneu } from './pneu';
import type { Tinta } from './tintas';
import { tintaDoCarro } from './sua-pintura';
import { veiculoDoModelo } from './veiculos-do-site';
import type { ModeloDoSite } from './modelos';
import { idiomaAtual } from '../../shared/i18n/idioma';

export type VariacaoDeAsa = 'padrao' | 'carga' | 'arrasto' | 'evolucao';
export type VariacaoDeAssoalho = 'padrao' | 'canais' | 'borda';
export type Composto = CompostoDoPneu;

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
  /** Os adesivos por cima da pintura, de baixo para cima. */
  decalques?: DecalquesDTO | undefined;
  /** As peças trocadas do veículo (texto de kitParaTexto). */
  kit?: string | null | undefined;
  /** O carro de onde vem o volante (montagem); sem ele, o do próprio carro. */
  volante?: ModeloDoSite | null | undefined;
  /**
   * O capacete do piloto (skin dos baús ou piloto); sem ele, o do piloto oficial do carro.
   * O piloto só aparece no ângulo `capacete`.
   */
  capacete?: string | null | undefined;
  /** O traje do piloto (texto de trajeParaTexto). */
  traje?: string | null | undefined;
}

/** O volante de outro carro pedido pela montagem, ou null. */
function volanteDe(pintura: Pintura) {
  return pintura.volante && pintura.volante !== pintura.modelo ? pintura.volante : null;
}

/** A pintura especial pedida, se for deste carro. */
function tintaDa(pintura: Pintura): Tinta | undefined {
  return tintaDoCarro(pintura.tinta, pintura.modelo);
}

/** Quanto tempo a pintura nova leva para escorrer do bico à asa traseira. */
const TEMPO_DA_TINTA = 900;

export type Ponto = readonly [number, number, number];

export interface PontoNaTela {
  x: number;
  y: number;
  visivel: boolean;
}

/** Um lugar na carroceria, nas medidas do carro montado. */
export type Toque = Pick<DecalqueDTO, 'ponto' | 'normal'>;

export interface Garagem {
  pintar: (pintura: Pintura) => void;
  abrirAsa: (aberta: boolean) => void;
  girar: (girando: boolean) => void;
  /** Põe o piloto em pé ao lado do carro (perfil). */
  pilotoAoLado: (ligado: boolean) => void;
  focar: (ponto: Ponto | null) => void;
  /** Leva a câmera para perto do volante, no cockpit (ou de volta ao carro inteiro). */
  aproximarDoVolante: (perto: boolean) => void;
  projetar: (ponto: Ponto) => PontoNaTela;
  /**
   * O ponto da carroceria embaixo do dedo ou do ponteiro, para colar ou
   * arrastar um adesivo. null fora do carro.
   */
  tocar: (toque: { clientX: number; clientY: number }) => Toque | null;
  /** Prende a câmera enquanto um adesivo é arrastado. */
  prenderCamera: (presa: boolean) => void;
  /** Leva a câmera a um dos ângulos prontos do modo foto. */
  vista: (angulo: Angulo, distancia?: number) => void;
  /** Chega mais perto (fator < 1) ou afasta, sem trocar de lado; `alvo`: o ponto para mirar. */
  aproximar: (fator: number, alvo?: readonly [number, number, number]) => void;
  /** Troca o que fica atrás do carro: o piso do estúdio, ou nada. */
  fundo: (fundo: Fundo) => void;
  /**
   * Um quadro em alta resolução do palco, numa tela 2D (o fundo é
   * transparente onde não há carro nem piso).
   */
  fotografar: () => HTMLCanvasElement | null;
  /**
   * Compara duas pinturas no mesmo carro: na frente da linha, a pintura do
   * carro; atrás dela, esta outra (null é a oficial). Sem argumento, para.
   */
  comparar: (outra?: { tinta: string | null }) => void;
  /** Onde fica a linha da comparação: 0 na asa traseira, 1 no bico. */
  cortar: (posicao: number) => void;
  /** Abre o palco em tela cheia (Esc ou o botão do navegador fecham). */
  telaCheia: () => void;
  /** Afasta as peças soltas da carroceria (ou junta de novo). */
  explodir: (aberta: boolean) => void;
  /** Onde uma peça do carro está na tela agora, ou null se o carro não chegou. */
  ondeEsta: (peca: PecaDoCarro) => PontoNaTela | null;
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
  /** Chamada quando o giro automático do começo termina a volta e para. */
  aoPararDeGirar?: () => void;
  /**
   * Chamada quando a placa de vídeo desiste do 3D (perda de contexto): o
   * palco deve voltar para a foto do carro.
   */
  aoPerderAPlaca?: () => void;
}

/** Mais perto que isso, a pintura e os logos passam para 4K (texturas-4k.ts). */
const DISTANCIA_DO_4K = 5.5;
/** A distância do duplo clique numa peça. */
const DISTANCIA_DE_PERTO = 2.6;

/** As peças que os modelos trazem separadas da carroceria. */
export type PecaDoCarro =
  'asaDianteira' | 'asaTraseira' | 'flap' | 'roda' | 'volante' | 'carroceria';

/** Para onde cada peça vai na vista explodida, em metros. */
const EXPLOSAO: Record<string, Ponto> = {
  'asaDianteira-eixo': [0.95, 0.12, 0],
  asaTraseira: [-0.85, 0.42, 0],
  dobradica: [-0.85, 0.78, 0],
  'rodaFE-eixo': [0.15, 0, 0.62],
  'rodaFD-eixo': [0.15, 0, -0.62],
  'rodaTE-eixo': [-0.15, 0, 0.62],
  'rodaTD-eixo': [-0.15, 0, -0.62],
  volante: [0, 0.95, 0],
  'volante-trocado': [0, 0.95, 0],
};

const NOME_DA_PECA: Record<PecaDoCarro, readonly string[]> = {
  asaDianteira: ['asaDianteira-eixo'],
  asaTraseira: ['asaTraseira'],
  flap: ['dobradica'],
  roda: ['rodaFE-eixo'],
  volante: ['volante-trocado', 'volante'],
  carroceria: ['carroceria'],
};

/** Quanto tempo as peças levam para se afastar (ou voltar). */
const TEMPO_DA_EXPLOSAO = 700;

/** Afasta as peças de uma cópia do carro: 0 montado, 1 explodido. */
function afastar(conjunto: Object3D, fator: number) {
  conjunto.updateMatrixWorld(true);
  const direcao = new Vector3();
  const inversa = new Matrix3();
  for (const [nome, deslocamento] of Object.entries(EXPLOSAO)) {
    const peca = conjunto.getObjectByName(nome);
    if (!peca?.parent) {
      continue;
    }
    const base = (peca.userData.posicaoMontada ??= peca.position.clone()) as Vector3;
    // O deslocamento é do mundo; a peça anda no espaço da peça de cima.
    inversa.setFromMatrix4(peca.parent.matrixWorld).invert();
    direcao
      .set(...deslocamento)
      .applyMatrix3(inversa)
      .multiplyScalar(fator);
    peca.position.copy(base).add(direcao);
  }
}

export type Angulo =
  'tres-quartos' | 'vitrine' | 'lado' | 'frente' | 'traseira' | 'cima' | 'banco' | 'capacete';
export type Fundo = 'estudio' | 'claro' | 'transparente';

/** De onde a câmera olha o carro em cada ângulo do modo foto (direção e distância). */
const ANGULOS: Record<Angulo, { direcao: Ponto; distancia: number }> = {
  'tres-quartos': { direcao: [1, 0.38, 1.05], distancia: 8.6 },
  // Mais de lado: a lateral inteira à vista, onde vão os adesivos.
  vitrine: { direcao: [0.55, 0.27, 1.1], distancia: 7 },
  lado: { direcao: [0, 0.1, 1], distancia: 7.4 },
  frente: { direcao: [1, 0.16, 0], distancia: 7.2 },
  traseira: { direcao: [-1, 0.34, -0.75], distancia: 8.2 },
  cima: { direcao: [0.02, 1, 0.01], distancia: 9.4 },
  // Por cima do ombro de quem pilota: o volante de um carro aberto.
  banco: { direcao: [-0.75, 1, 0.42], distancia: 6 },
  // De perto, com a câmera no piloto e não no meio do carro.
  capacete: { direcao: [1, 0.42, 0.95], distancia: 2.6 },
};

/** A linha da comparação: uma lâmina de luz atravessando o carro. */
function laminaDaComparacao() {
  const lamina = new Mesh(
    new PlaneGeometry(2.3, 1.25),
    new MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.07,
      side: DoubleSide,
      depthWrite: false,
      blending: AdditiveBlending,
    }),
  );
  lamina.rotation.y = Math.PI / 2;
  lamina.position.y = 0.62;
  const borda = new Mesh(
    new PlaneGeometry(0.012, 1.25),
    new MeshBasicMaterial({ color: '#ffffff', side: DoubleSide, depthTest: false }),
  );
  lamina.add(borda);
  lamina.renderOrder = 10;
  return lamina;
}

/** A foto sai com até 3 vezes a resolução da tela, sem passar de 4096 px. */
const ESCALA_DA_FOTO = 3;
const LADO_MAXIMO_DA_FOTO = 4096;

const FLAP_FECHADO = -0.7;
const FLAP_ABERTO = -0.05;

const VISUAL_PADRAO: Visual = {
  asaDianteira: 'padrao',
  asaTraseira: 'padrao',
  assoalho: 'padrao',
  pneus: null,
};

/**
 * O carro baixado com as peças da montagem. Enquanto o modelo não chega, o
 * conjunto fica vazio: o palco mostra o aviso de carregamento.
 */
function carro(pintura: Pintura, baixado: Group | null, adesivos: Adesivos | null = null) {
  const visual = { ...VISUAL_PADRAO, ...pintura.visual };

  if (!baixado) {
    return { conjunto: new Group(), dobradica: new Group(), volante: null };
  }

  const montado = carroDoModelo(
    baixado,
    {
      asaDianteira: visual.asaDianteira,
      asaTraseira: visual.asaTraseira,
      composto: visual.pneus,
      volante: volanteDe(pintura) ? volantePronto(volanteDe(pintura) ?? pintura.modelo) : null,
      kit: { veiculo: veiculoDoModelo(pintura.modelo).id, texto: pintura.kit },
    },
    FLAP_FECHADO,
  );
  montado.dobradica.name = 'dobradica';
  const tinta = tintaDa(pintura);
  pintarVeiculo(montado.conjunto, {
    tinta,
    paleta: paletaDaPintura(pintura.tinta),
    adesivos,
  });
  return { ...montado, volante: porVolante(montado.conjunto, pintura.modelo) };
}

/** Lado da textura do reflexo do carro no piso (só em aparelho forte). */
const LADO_DO_ESPELHO = 1024;

function chao(reflexos: Texture, comEspelho: boolean) {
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
      // Com o espelho embaixo, o piso deixa passar um pouco do reflexo: um
      // piso de estúdio polido, onde o carro aparece de cabeça para baixo.
      transparent: comEspelho,
      opacity: comEspelho ? 0.9 : 1,
    }),
  );
  base.rotation.x = -Math.PI / 2;
  base.receiveShadow = true;

  if (comEspelho) {
    const espelho = new Reflector(new CircleGeometry(4.2, 96), {
      textureWidth: LADO_DO_ESPELHO,
      textureHeight: LADO_DO_ESPELHO,
      clipBias: 0.003,
      color: 0x7f7f7f,
    });
    espelho.rotation.x = -Math.PI / 2;
    espelho.position.y = -0.002;
    espelho.name = 'espelho-do-piso';
    // A oclusão de ambiente (efeitos.ts) desenha a cena de novo com um
    // material só de normais: nessa passada o espelho não refaz o reflexo.
    const refazer = espelho.onBeforeRender.bind(espelho);
    espelho.onBeforeRender = (renderizador, cena, camera, geometria, material, grupo) => {
      if (!cena.overrideMaterial) {
        refazer(renderizador, cena, camera, geometria, material, grupo);
      }
    };
    conjunto.add(espelho);
  }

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
  contato.renderOrder = 1;

  const borda = new Mesh(
    new RingGeometry(4.15, 4.22, 64),
    new MeshBasicMaterial({ color: '#ff2a14', side: DoubleSide, transparent: true, opacity: 0.6 }),
  );
  borda.rotation.x = -Math.PI / 2;
  borda.position.y = 0.005;
  borda.renderOrder = 2;

  base.name = 'piso';
  borda.name = 'borda-do-piso';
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
    if (objeto instanceof SkinnedMesh) {
      objeto.skeleton.dispose();
    }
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
/** Uma amostra da imagem parada que leva mais que isso é sinal de placa fraca. */
const REFINO_LENTO_MS = 120;
/** Depois de tanto tempo desenhando sem cair, o 3D é dado como estável. */
const TEMPO_ESTAVEL_MS = 6000;

/** Campo de visão vertical do palco largo do computador. */
const { fov: CAMPO_DE_VISAO, distancia: DISTANCIA_DO_F1 } =
  VEICULOS[VEICULO_PADRAO].camera.showroom;
/** Proporção a partir da qual o carro inteiro cabe na largura com esse campo. */
const PROPORCAO_DE_REFERENCIA = 1.6;

/**
 * Num palco estreito (celular), abre o campo de visão para que a largura
 * mostrada continue a mesma do computador: o carro não sai pelas laterais.
 */
const PERTO_DO_DETALHE = 0.55;

export function campoDeVisao(proporcao: number, base = CAMPO_DE_VISAO) {
  if (proporcao >= PROPORCAO_DE_REFERENCIA) {
    return base;
  }

  const meio = (base * Math.PI) / 360;
  const aberto = Math.atan((Math.tan(meio) * PROPORCAO_DE_REFERENCIA) / proporcao);

  return (aberto * 360) / Math.PI;
}

export function montarGaragem(
  recipiente: HTMLElement,
  pintura: Pintura,
  { girando, aoDesenhar, aoPararDeGirar, aoPerderAPlaca }: OpcoesDaGaragem,
): Garagem {
  performance.mark('drs:3d:montando');
  // Nível do aparelho (nivel-do-3d.ts): leve, médio ou máximo. O máximo só
  // entra sozinho com placa de vídeo dedicada.
  const nivel = nivelDo3d();
  const leve = nivel === 'leve';
  // Se o navegador cair daqui até o 3D ficar estável, a próxima visita abre a foto.
  marcarAbrindo();
  const renderizador = new WebGLRenderer({ antialias: true, alpha: true });
  const aparelho = {
    densidade: window.devicePixelRatio || 1,
    forte: nivel === 'maximo',
    leve,
  };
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

  // Enquadramento do veículo no palco (muda por categoria: o kart fica mais perto).
  let mostruario = veiculoDoModelo(pintura.modelo).camera.showroom;

  const cena = new Scene();
  const camera = new PerspectiveCamera(mostruario.fov, 1, 0.05, 100);
  camera.position.set(6.4, 3.2, 6.4);

  // Reflexos de um estúdio de foto com softboxes (estudio.ts), gerado no
  // próprio navegador. A maior parte da luz do carro vem dele; as luzes
  // diretas abaixo só desenham a sombra e um contorno.
  const geradorDeReflexos = new PMREMGenerator(renderizador);
  const estudio = estudioDeFoto();
  const reflexos = geradorDeReflexos.fromScene(estudio, 0.02, 0.1, 100, {
    size: leve ? 256 : 512,
  }).texture;
  cena.environment = reflexos;
  cena.environmentIntensity = 1;
  liberarEstudio(estudio);
  geradorDeReflexos.dispose();

  cena.add(new HemisphereLight(new Color('#ffffff'), new Color('#20202a'), 0.15));

  const sol = new DirectionalLight('#ffffff', 1.3);
  sol.position.set(3, 9, 4);
  sol.castShadow = !leve;
  // Aparelho forte: sombra com o dobro de definição e borda mais macia (a
  // imagem parada soma várias amostras dela).
  const ladoDaSombra = aparelho.forte ? 4096 : 1024 * (nivel === 'medio' ? 2 : 1);
  sol.shadow.mapSize.set(ladoDaSombra, ladoDaSombra);
  sol.shadow.radius = aparelho.forte ? 9 : 6;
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

  // Os adesivos do carro no palco. Mudar o lugar de um deles não refaz nada.
  let adesivos: Adesivos | null = null;
  let decalquesNoPalco: DecalquesDTO | undefined;

  function trocarAdesivos(decalques: DecalquesDTO | undefined) {
    decalquesNoPalco = decalques;
    if (!decalques || (decalques.camadas.length === 0 && !decalques.semOriginais)) {
      const antigos = adesivos;
      adesivos = null;
      return antigos;
    }
    adesivos ??= criarAdesivos();
    void adesivos.atualizar(decalques).then((chegou) => {
      if (chegou) pedirQuadro();
    });
    return null;
  }

  let atual = carro(pintura, null);
  let pinturaAtual = pintura;
  const paraLiberar: Object3D[] = [];
  const piso = chao(reflexos, aparelho.forte);
  const espelho = piso.getObjectByName('espelho-do-piso') as Reflector | undefined;
  cena.add(piso, atual.conjunto);

  const controles = new OrbitControls(camera, renderizador.domElement);
  controles.target.set(...mostruario.alvo);
  controles.enableDamping = true;
  controles.enablePan = false;
  controles.minDistance = mostruario.minima;
  controles.maxDistance = mostruario.maxima;
  controles.maxPolarAngle = Math.PI / 2.15;
  controles.autoRotate = girando && !leve;
  controles.autoRotateSpeed = 1.1;
  controles.addEventListener('change', pedirQuadro);

  let anguloDesejado = FLAP_FECHADO;
  let posicaoDesejada: Vector3 | null = null;
  const alvoDesejado = new Vector3(...mostruario.alvo);
  const projetado = new Vector3();

  // Resolução (qualidade.ts): a cheia com o carro parado; em movimento, a do
  // degrau em que o aparelho está. Na foto em alta, a da foto.
  let degrau = 0;
  let parado = false;
  let fundoAtual: Fundo = 'estudio';
  let resolucaoDaFoto: number | null = null;

  function resolucaoAgora(largura: number, altura: number) {
    if (resolucaoDaFoto !== null) {
      return resolucaoDaFoto;
    }
    if (parado) {
      return resolucaoParada(largura, altura, aparelho);
    }
    return resolucaoNoDegrau(resolucaoCheia(largura, altura, aparelho), degrau);
  }

  function ajustar(redesenhar = true) {
    const { clientWidth: largura, clientHeight: altura } = recipiente;

    if (largura === 0 || altura === 0) {
      return;
    }

    const resolucao = resolucaoAgora(largura, altura);
    if (resolucao !== renderizador.getPixelRatio()) {
      renderizador.setPixelRatio(resolucao);
    }
    renderizador.setSize(largura, altura);
    efeitos?.ajustar(largura, altura);
    camera.aspect = largura / altura;
    camera.fov = campoDeVisao(camera.aspect, mostruario.fov);
    camera.updateProjectionMatrix();
    if (redesenhar) {
      pedido = true;
    }
  }

  /**
   * Parado, o palco volta para a resolução cheia (a imagem refinada sai
   * sempre no máximo); em movimento, usa a do degrau. Devolve true quando a
   * resolução mudou e a tela precisa de um quadro novo.
   */
  function mudarParado(agora: boolean) {
    if (parado === agora) {
      return false;
    }
    parado = agora;
    const antes = renderizador.getPixelRatio();
    ajustar(false);
    return renderizador.getPixelRatio() !== antes;
  }

  // O giro de quando o palco abre para depois de uma volta: parado, a imagem
  // é refinada (efeitos.ts) e fica no máximo. Quem liga o giro de novo pelo
  // botão vê o carro girar sem parar.
  let primeiraVolta = controles.autoRotate;
  let giroAcumulado = 0;

  function contarVolta(azimuteAntes: number) {
    if (!primeiraVolta || !controles.autoRotate) {
      return;
    }
    let passo = controles.getAzimuthalAngle() - azimuteAntes;
    if (passo > Math.PI) passo -= 2 * Math.PI;
    if (passo < -Math.PI) passo += 2 * Math.PI;
    giroAcumulado += Math.abs(passo);
    if (giroAcumulado >= 2 * Math.PI) {
      primeiraVolta = false;
      controles.autoRotate = false;
      girandoAntes = false;
      aoPararDeGirar?.();
    }
  }

  let efeitos: Efeitos | null = null;
  let destruida = false;
  const selo = new URLSearchParams(window.location.search).has('qualidade')
    ? seloDeQualidade(recipiente, () => ({
        renderizador,
        resolucao: renderizador.getPixelRatio(),
        degrau,
        parado,
        efeitos: efeitos !== null,
        amostras: efeitos?.amostras() ?? 0,
      }))
    : null;

  if (aparelho.forte) {
    void import('./efeitos').then(({ criarEfeitos }) => {
      if (destruida) {
        return;
      }

      const { clientWidth: largura, clientHeight: altura } = recipiente;
      efeitos = criarEfeitos(renderizador, cena, camera, largura || 1, altura || 1);
      pedido = true;
    });
  }

  // Qualidade que se ajusta: se o aparelho não segura 40 quadros por segundo
  // com o carro em movimento, desce um degrau (qualidade.ts): primeiro a
  // resolução, por último os efeitos. Só vale para o movimento: parado, a
  // imagem volta a sair no máximo, com os efeitos.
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

    if (degrau < ULTIMO_DEGRAU) {
      degrau += 1;
      ajustar();
    }
  }

  // A imagem parada do modo máximo soma várias amostras. Se cada uma leva
  // tempo demais (placa fraca que passou como forte), os efeitos de estúdio
  // saem de vez e o navegador lembra: da próxima vez já abre no médio.
  let ultimoRefino = 0;
  let refinosLentos = 0;

  function vigiarRefino(agora: number) {
    const intervalo = ultimoRefino ? agora - ultimoRefino : 0;
    ultimoRefino = agora;
    refinosLentos = intervalo > REFINO_LENTO_MS ? refinosLentos + 1 : 0;
    if (refinosLentos >= 3) {
      desligarModoMaximo();
    }
  }

  function desligarModoMaximo() {
    if (!aparelho.forte) {
      return;
    }
    marcarComoPesado();
    aparelho.forte = false;
    efeitos?.destruir();
    efeitos = null;
    if (espelho) {
      espelho.visible = false;
    }
    ajustar();
  }

  function quadro(agora: number) {
    escorrer(agora);
    animarExplosao(agora);
    const angulo = atual.dobradica.rotation.z;

    if (Math.abs(anguloDesejado - angulo) > 0.0005) {
      atual.dobradica.rotation.z += (anguloDesejado - angulo) * 0.12;
      refazerSombra();
    }

    if (controles.target.distanceToSquared(alvoDesejado) > 1e-7) {
      controles.target.lerp(alvoDesejado, 0.08);
    }

    if (posicaoDesejada) {
      camera.position.lerp(posicaoDesejada, preferePoucoMovimento() ? 1 : 0.14);
      if (camera.position.distanceToSquared(posicaoDesejada) < 1e-5) {
        camera.position.copy(posicaoDesejada);
        posicaoDesejada = null;
      }
      pedido = true;
    }

    if (distanciaDesejada !== null) {
      const distancia = camera.position.distanceTo(controles.target);
      const nova = distancia + (distanciaDesejada - distancia) * 0.1;
      camera.position.sub(controles.target).setLength(nova).add(controles.target);
      if (Math.abs(distanciaDesejada - nova) < 0.01) {
        if (!pertoDoVolante) {
          controles.minDistance = mostruario.minima;
        }
        distanciaDesejada = null;
      }
    }

    // Dispara 'change' (e pede um quadro) quando a câmera se mexe.
    const azimuteAntes = controles.getAzimuthalAngle();
    controles.update();
    contarVolta(azimuteAntes);
    verSe4k();

    if (!pedido) {
      ultimoQuadro = 0;
      // Parado: a imagem é refinada por alguns quadros (efeitos.ts) e depois
      // o palco não gasta mais nada.
      const mudou = mudarParado(true);
      if (comparacao) {
        if (mudou) {
          desenhar();
        }
      } else if (efeitos) {
        const antes = efeitos.amostras();
        vigiarRefino(agora);
        efeitos?.refinar();
        if (efeitos?.amostras() !== antes) {
          aoDesenhar?.();
        }
      } else if (mudou) {
        desenhar();
        aoDesenhar?.();
      }
      selo?.atualizar();
      return;
    }

    pedido = false;
    mudarParado(false);
    ultimoRefino = 0;
    refinosLentos = 0;

    if (ultimoQuadro > 0) {
      medir(agora);
    } else {
      ultimoQuadro = agora;
    }

    desenhar();
    selo?.atualizar();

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

  const observador = new ResizeObserver(() => ajustar());
  observador.observe(recipiente);
  ajustar();

  let estavel = 0;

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
      estavel = window.setTimeout(desmarcarAbrindo, TEMPO_ESTAVEL_MS);
    });

  // A placa de vídeo desistiu (memória acabou, driver reiniciou): nada de
  // tentar de novo no mesmo nível. O palco volta para a foto do carro.
  const aoPerderContexto = (evento: Event) => {
    evento.preventDefault();
    marcarComoPesado();
    renderizador.setAnimationLoop(null);
    aoPerderAPlaca?.();
  };
  renderizador.domElement.addEventListener('webglcontextlost', aoPerderContexto);
  // Sair da página normalmente não é queda.
  window.addEventListener('pagehide', desmarcarAbrindo);

  // Comparação: um segundo carro com a outra pintura. O palco é desenhado
  // duas vezes, cada uma cortada de um lado da linha. A sombra não é cortada
  // (o navegador desliga os cortes ao desenhar a sombra) e serve aos dois,
  // que têm a mesma forma.
  let comparacao: { tinta: string | null; conjunto: Group; corte: number } | null = null;
  const explosao = { fator: 0, de: 0, para: 0, inicio: 0 };

  function animarExplosao(agora: number) {
    if (explosao.fator === explosao.para) {
      return;
    }
    explosao.inicio ||= agora;
    const andou = preferePoucoMovimento()
      ? 1
      : Math.min(1, (agora - explosao.inicio) / TEMPO_DA_EXPLOSAO);
    const suave = andou * andou * (3 - 2 * andou);
    explosao.fator =
      andou >= 1 ? explosao.para : explosao.de + (explosao.para - explosao.de) * suave;
    afastar(atual.conjunto, explosao.fator);
    if (comparacao) {
      afastar(comparacao.conjunto, explosao.fator);
    }
    refazerSombra();
  }

  function explodir(aberta: boolean) {
    const para = aberta ? 1 : 0;
    if (explosao.para === para) {
      return;
    }
    Object.assign(explosao, { de: explosao.fator, para, inicio: 0 });
    arrumarPiloto();
  }

  const centro = new Box3();
  const meio = new Vector3();

  function ondeEsta(peca: PecaDoCarro): PontoNaTela | null {
    if (esperando) {
      return null;
    }
    const objeto = NOME_DA_PECA[peca]
      .map((nome) => atual.conjunto.getObjectByName(nome))
      .find((achado) => achado?.visible);
    if (!objeto) {
      return null;
    }
    atual.conjunto.updateMatrixWorld(true);
    centro.setFromObject(objeto).getCenter(meio);
    projetado.copy(meio).project(camera);
    return {
      x: ((projetado.x + 1) / 2) * recipiente.clientWidth,
      y: ((1 - projetado.y) / 2) * recipiente.clientHeight,
      visivel: projetado.z < 1,
    };
  }
  const laminaDoCorte = laminaDaComparacao();
  const cenaDaLamina = new Scene();
  cenaDaLamina.add(laminaDoCorte);
  const corteDaFrente = new Plane(new Vector3(1, 0, 0), 0);
  const corteDeTras = new Plane(new Vector3(-1, 0, 0), 0);

  function montarOutro() {
    if (!comparacao) {
      return;
    }
    cena.remove(comparacao.conjunto);
    paraLiberar.push(comparacao.conjunto);
    const outra = tintaDoCarro(comparacao.tinta, pinturaAtual.modelo);
    if (outra) {
      revelado(outra).value = 1;
    }
    const outroCarro = carro(
      { ...pinturaAtual, tinta: comparacao.tinta },
      melhorNaPlaca(pinturaAtual.modelo),
      adesivos,
    );
    comparacao.conjunto = outroCarro.conjunto;
    comparacao.conjunto.visible = false;
    afastar(comparacao.conjunto, explosao.fator);
    cena.add(comparacao.conjunto);
    pedido = true;
  }

  function desenhar() {
    if (!comparacao) {
      const completo = parado || DEGRAUS[degrau]?.efeitosAoMexer;
      // No último degrau, o reflexo do piso também fica de fora em movimento.
      if (espelho && fundoAtual === 'estudio') {
        espelho.visible = Boolean(completo) && aparelho.forte;
      }
      if (efeitos && completo) {
        efeitos.renderizar();
      } else {
        renderizador.render(cena, camera);
      }
      return;
    }

    // Os efeitos de pós-processamento ficam de fora enquanto compara.
    const x = comparacao.corte;
    corteDaFrente.constant = -x;
    corteDeTras.constant = x;
    const visivel = atual.conjunto.visible;

    renderizador.clippingPlanes = [corteDaFrente];
    renderizador.render(cena, camera);

    renderizador.autoClear = false;
    atual.conjunto.visible = false;
    comparacao.conjunto.visible = visivel;
    renderizador.clippingPlanes = [corteDeTras];
    renderizador.render(cena, camera);

    renderizador.clippingPlanes = [];
    laminaDoCorte.position.x = x;
    laminaDoCorte.visible = visivel;
    renderizador.render(cenaDaLamina, camera);

    renderizador.autoClear = true;
    comparacao.conjunto.visible = false;
    atual.conjunto.visible = visivel;
  }

  function comparar(outra?: { tinta: string | null }) {
    if (!outra) {
      if (comparacao) {
        cena.remove(comparacao.conjunto);
        paraLiberar.push(comparacao.conjunto);
        comparacao = null;
        refazerSombra();
      }
      return;
    }
    const corte = comparacao?.corte ?? 0;
    comparacao = { tinta: outra.tinta, conjunto: new Group(), corte };
    montarOutro();
  }

  function cortar(posicao: number) {
    if (!comparacao) {
      return;
    }
    const limitada = Math.min(1, Math.max(0, posicao));
    // Da traseira ao bico: o trecho por onde corre a linha da comparação.
    const { comprimento } = veiculoDoModelo(pinturaAtual.modelo).dimensoes;
    comparacao.corte = (limitada - 0.5) * comprimento;
    pedido = true;
  }

  /** Troca o enquadramento quando o carro que entra é de outro porte. */
  function enquadrar(modelo: string) {
    const novo = veiculoDoModelo(modelo).camera.showroom;
    if (novo === mostruario) {
      return;
    }
    mostruario = novo;
    controles.minDistance = novo.minima;
    controles.maxDistance = novo.maxima;
    alvoDesejado.set(...novo.alvo);
    distanciaDesejada = novo.distancia;
    ajustar();
  }

  /** Monta de novo o carro no palco com a melhor versão do modelo que já chegou. */
  function trocar(nova: Pintura) {
    pinturaAtual = nova;
    enquadrar(nova.modelo);
    if (aoLado) arrumarEmPe();
    const angulo = atual.dobradica.rotation.z;
    cena.remove(atual.conjunto);
    paraLiberar.push(atual.conjunto);
    const semUso = trocarAdesivos(nova.decalques);
    atual = carro(nova, melhorNaPlaca(nova.modelo), adesivos);
    if (semUso) {
      liberarAdesivos(semUso);
    }
    atual.dobradica.rotation.z = angulo;
    afastar(atual.conjunto, explosao.fator);
    cena.add(atual.conjunto);
    montarOutro();
    arrumarPiloto();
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

  /** O carro é a estrela: o piloto só senta para mostrar o que ele veste (o capacete). */
  let comPiloto = false;
  let sentado: { em: Group; piloto: Sentado } | null = null;
  function arrumarPiloto() {
    const { conjunto, volante } = atual;
    const visivel = comPiloto && !pertoDoVolante && explosao.para === 0;
    if (visivel && volante && sentado?.em !== conjunto) {
      const detalhe = nivelDo3d() === 'leve' ? 'leve' : 'completo';
      sentado = { em: conjunto, piloto: porPiloto(conjunto, pinturaAtual, detalhe, volante) };
    }
    if (sentado?.em === conjunto) sentado.piloto.mostrar(visivel);
    refazerSombra();
  }

  function mirarNoVolante() {
    arrumarPiloto();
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
      alvoDesejado.set(...mostruario.alvo);
      distanciaDesejada = mostruario.distancia;
      arrumarPiloto();
    }
    pedido = true;
  }

  // De perto, num aparelho forte e com boa conexão, a pintura e os logos do
  // carro passam para 4K. O download começa só na primeira aproximação.
  const aguenta4k = () => aparelho.forte && renderizador.capabilities.maxTextureSize >= 4096;
  const com4k = new Set<ModeloDoSite>();

  function verSe4k() {
    const modelo = pinturaAtual.modelo;
    if (
      !aguenta4k() ||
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

  /** A primeira coisa do carro embaixo do ponteiro. */
  function embaixoDe({ clientX, clientY }: { clientX: number; clientY: number }) {
    const caixa = renderizador.domElement.getBoundingClientRect();
    ponteiro.set(
      ((clientX - caixa.left) / caixa.width) * 2 - 1,
      -((clientY - caixa.top) / caixa.height) * 2 + 1,
    );
    raio.setFromCamera(ponteiro, camera);
    return raio.intersectObject(atual.conjunto, true)[0];
  }

  function tocar(onde: { clientX: number; clientY: number }): Toque | null {
    const achado = embaixoDe(onde);
    const malha = achado?.object;
    const direcao = achado?.normal ?? achado?.face?.normal;
    if (
      !achado ||
      !direcao ||
      !(malha instanceof Mesh) ||
      Array.isArray(malha.material) ||
      !recebeAdesivo(malha.material)
    ) {
      return null;
    }
    // Do mundo para o carro montado: a asa aberta ou a peça afastada não mudam o lugar.
    const lugar = new Matrix4().fromArray(malha.userData.noCarro as number[]);
    const ponto = malha.worldToLocal(achado.point.clone()).applyMatrix4(lugar);
    const normal = direcao.clone().applyMatrix3(new Matrix3().getNormalMatrix(lugar)).normalize();
    const curto = (valor: number) => Math.round(valor * 1000) / 1000;
    return {
      ponto: [curto(ponto.x), curto(ponto.y), curto(ponto.z)],
      normal: [curto(normal.x), curto(normal.y), curto(normal.z)],
    };
  }

  function aoDuploClique(evento: MouseEvent) {
    if (pertoDoVolante) {
      return;
    }
    const toque = dePerto ? undefined : embaixoDe(evento);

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
      alvoDesejado.set(...mostruario.alvo);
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

  /** Só mudou o lugar, o tamanho ou a cor de um adesivo: o carro é o mesmo. */
  function soMexeuNosAdesivos(nova: Pintura) {
    const { decalques, ...resto } = nova;
    const { decalques: antes, ...restoDeAntes } = pinturaAtual;
    return (
      adesivos !== null &&
      decalques !== undefined &&
      antes !== undefined &&
      decalques.camadas.length + Number(decalques.semOriginais) > 0 &&
      decalques.semOriginais === antes.semOriginais &&
      JSON.stringify(resto) === JSON.stringify(restoDeAntes)
    );
  }

  function pintar(nova: Pintura) {
    if (soMexeuNosAdesivos(nova)) {
      pinturaAtual = nova;
      if (nova.decalques !== decalquesNoPalco) {
        trocarAdesivos(nova.decalques);
        pedirQuadro();
      }
      return;
    }

    const antiga = tintaDa(pinturaAtual);
    const tinta = tintaDa(nova);
    const mesmoCarro = nova.modelo === pinturaAtual.modelo;
    // Ajustes no editor da "sua pintura" entram na hora, sem escorrer.
    const ajuste = Boolean(antiga?.id.startsWith('sua.') && tinta?.id.startsWith('sua.'));
    const semAnimacao = !mesmoCarro || leve || preferePoucoMovimento() || esperando || ajuste;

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
      const proximo = carro(nova, melhorNaPlaca(nova.modelo), adesivos);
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

  function vista(angulo: Angulo, distancia = ANGULOS[angulo].distancia) {
    const { direcao } = ANGULOS[angulo];
    if (pertoDoVolante) {
      aproximarDoVolante(false);
    }
    distanciaDesejada = null;
    controles.autoRotate = false;
    // O piloto tem o mesmo tamanho em todo carro; o resto acompanha o porte do veículo.
    const noPiloto = angulo === 'capacete';
    if (noPiloto !== comPiloto) {
      comPiloto = noPiloto;
      arrumarPiloto();
    }
    alvoDesejado.set(...(noPiloto ? lugarDaCabeca(pinturaAtual.modelo) : mostruario.alvo));
    controles.minDistance = noPiloto ? 0.9 : mostruario.minima;
    controles.target.copy(alvoDesejado);
    posicaoDesejada = new Vector3(...direcao)
      .normalize()
      .multiplyScalar(distancia * (noPiloto ? 1 : mostruario.distancia / DISTANCIA_DO_F1))
      .add(controles.target);
    pedido = true;
  }

  function aproximar(fator: number, alvo?: readonly [number, number, number]) {
    distanciaDesejada = null;
    controles.autoRotate = false;
    const braco = (posicaoDesejada ?? camera.position).clone().sub(controles.target);
    const distancia = MathUtils.clamp(braco.length() * fator, PERTO_DO_DETALHE, mostruario.maxima);
    controles.minDistance = PERTO_DO_DETALHE;
    if (alvo) alvoDesejado.set(...alvo);
    // Longe de novo, o carro volta para o meio.
    else if (distancia >= mostruario.minima) alvoDesejado.set(...mostruario.alvo);
    controles.target.copy(alvoDesejado);
    posicaoDesejada = braco.setLength(distancia).add(controles.target);
    pedido = true;
  }

  let aoLado = false;
  let emPe: Group | null = null;
  /** De pé atrás da roda traseira, do lado da câmera, sem tapar o carro. */
  function arrumarEmPe() {
    if (emPe) cena.remove(emPe);
    emPe = null;
    if (aoLado) {
      const { modelo } = pinturaAtual;
      const { comprimento, largura } = veiculoDoModelo(modelo).dimensoes;
      emPe = pilotoEmPe({
        capacete: capaceteNoCarro(pinturaAtual),
        roupa: roupaNoCarro(pinturaAtual),
        corDaLuva: coresDoTraje(pinturaAtual.traje).luva?.[0],
        simples: nivelDo3d() === 'leve',
      });
      emPe.position.set(-comprimento * 0.3, 0, largura / 2 + 0.55);
      emPe.rotation.y = -Math.PI / 4;
      cena.add(emPe);
    }
    refazerSombra();
    pedido = true;
  }

  function pilotoAoLado(ligado: boolean) {
    aoLado = ligado;
    arrumarEmPe();
  }

  function fundo(qual: Fundo) {
    fundoAtual = qual;
    const comPiso = qual === 'estudio';
    for (const nome of ['piso', 'borda-do-piso', 'espelho-do-piso']) {
      const parte = piso.getObjectByName(nome);
      if (parte) {
        parte.visible = comPiso;
      }
    }
    refazerSombra();
  }

  function fotografar() {
    const { clientWidth: largura, clientHeight: altura } = recipiente;
    if (largura === 0 || altura === 0 || esperando) {
      return null;
    }

    const antes = renderizador.getPixelRatio();
    const escala = Math.min(ESCALA_DA_FOTO, LADO_MAXIMO_DA_FOTO / Math.max(largura, altura));
    resolucaoDaFoto = Math.max(antes, escala);
    ajustar();
    renderizador.shadowMap.needsUpdate = true;
    desenhar();

    // A cópia sai no mesmo instante do desenho: depois disso o navegador
    // pode limpar a tela do WebGL.
    const foto = document.createElement('canvas');
    foto.width = renderizador.domElement.width;
    foto.height = renderizador.domElement.height;
    foto.getContext('2d')?.drawImage(renderizador.domElement, 0, 0);

    resolucaoDaFoto = null;
    ajustar();
    return foto;
  }

  return {
    telaCheia: () => {
      void recipiente.requestFullscreen?.().catch(() => undefined);
    },
    vista,
    pilotoAoLado,
    aproximar,
    tocar,
    prenderCamera: (presa) => {
      controles.enabled = !presa;
    },
    fundo,
    fotografar,
    comparar,
    cortar,
    explodir,
    ondeEsta,
    leve,
    pintar,
    abrirAsa: (aberta) => {
      anguloDesejado = aberta ? FLAP_ABERTO : FLAP_FECHADO;
    },
    girar: (ativo) => {
      if (ativo !== controles.autoRotate) {
        primeiraVolta = false;
      }
      controles.autoRotate = ativo && !pertoDoVolante && !dePerto;
      girandoAntes = ativo;
      if (dePerto) {
        dePerto.girando = ativo;
      }
      pedido = true;
    },
    focar: (ponto) => {
      alvoDesejado.set(...(ponto ?? mostruario.alvo));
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
      selo?.remover();
      renderizador.setAnimationLoop(null);
      if (adesivos) {
        liberarAdesivos(adesivos);
      }
      efeitos?.destruir();
      vigia.disconnect();
      observador.disconnect();
      controles.removeEventListener('change', pedirQuadro);
      renderizador.domElement.removeEventListener('dblclick', aoDuploClique);
      renderizador.domElement.removeEventListener('webglcontextlost', aoPerderContexto);
      window.removeEventListener('pagehide', desmarcarAbrindo);
      window.clearTimeout(estavel);
      desmarcarAbrindo();
      controles.dispose();
      paraLiberar.forEach(liberar);
      liberar(cena);
      liberar(cenaDaLamina);
      reflexos.dispose();
      espelho?.dispose();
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
