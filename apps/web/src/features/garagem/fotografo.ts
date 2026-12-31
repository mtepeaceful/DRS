import { decalquesDeTexto } from '@drs/contracts';
import {
  Box3,
  Vector2,
  PlaneGeometry,
  PerspectiveCamera,
  MeshBasicMaterial,
  Mesh,
  Box2,
  Color,
  DirectionalLight,
  HemisphereLight,
  NeutralToneMapping,
  OrthographicCamera,
  PMREMGenerator,
  Scene,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { criarAdesivos } from './decalques';
import { estudioDeFoto, liberarEstudio, texturaDaSombraDeContato } from './estudio';
import { carregarModelo } from './modelo';
import { type Detalhe, enderecoDoModelo } from './arquivos';
import { montarKit } from './kit';
import type { ModeloDoSite } from './modelos';
import { paletaDaPintura } from './paleta';
import { pintarVeiculo } from './pintura-do-veiculo';
import { tintaDoCarro } from './sua-pintura';
import { veiculoDoModelo } from './veiculos-do-site';

/** O tamanho da foto de lado (o mesmo das fotos em /modelos). */
const LARGURA = 1200;
const ALTURA = 360;

interface Estudio {
  renderizador: WebGLRenderer;
  cena: Scene;
  camera: OrthographicCamera;
}

let estudio: Estudio | null = null;

function oEstudio(): Estudio {
  if (estudio) {
    return estudio;
  }

  const renderizador = new WebGLRenderer({
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
  });
  renderizador.setPixelRatio(1);
  renderizador.setSize(LARGURA, ALTURA, false);
  renderizador.setClearColor(0x000000, 0);
  renderizador.outputColorSpace = SRGBColorSpace;
  renderizador.toneMapping = NeutralToneMapping;

  // A mesma luz do palco da garagem, sem chão e sem sombra.
  const cena = new Scene();
  const gerador = new PMREMGenerator(renderizador);
  const sala = new RoomEnvironment();
  cena.environment = gerador.fromScene(sala, 0.04).texture;
  cena.environmentIntensity = 0.9;
  sala.dispose();
  gerador.dispose();
  cena.add(new HemisphereLight(new Color('#ffffff'), new Color('#20202a'), 0.35));
  const sol = new DirectionalLight('#ffffff', 2.4);
  sol.position.set(3, 9, 6);
  cena.add(sol);
  const contraluz = new DirectionalLight('#cfe0ff', 1.2);
  contraluz.position.set(-6, 4, -5);
  cena.add(contraluz);

  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 50);
  estudio = { renderizador, cena, camera };
  return estudio;
}

/** Há o que mudar no carro da equipe? Sem isso, a foto pronta já serve. */
function temMudanca(
  modelo: ModeloDoSite,
  tinta: string | null,
  texto: string | null,
  kit: string | null,
) {
  return Boolean(tintaDoCarro(tinta, modelo) || decalquesDeTexto(texto) || kit);
}

/** Uma cópia do carro com a pintura, os adesivos e as peças da garagem, para uma foto. */
async function carroPintado(
  modelo: ModeloDoSite,
  idDaTinta: string | null,
  texto: string | null,
  kit: string | null,
  detalhe: Detalhe = 'leve',
) {
  const tinta = tintaDoCarro(idDaTinta, modelo);
  const decalques = decalquesDeTexto(texto);
  const baixado = await carregarModelo(modelo, detalhe);
  const adesivos = decalques && criarAdesivos();
  // A foto é uma só: espera todos os desenhos chegarem.
  if (decalques) await adesivos?.atualizar(decalques);
  const carro = baixado.clone(true);
  montarKit(carro, veiculoDoModelo(modelo).id, kit);
  pintarVeiculo(carro, { tinta, paleta: paletaDaPintura(idDaTinta), adesivos });
  return { carro, liberar: () => adesivos?.liberar() };
}

async function fotografar(
  modelo: ModeloDoSite,
  idDaTinta: string | null,
  texto: string | null,
  kit: string | null,
): Promise<string | null> {
  if (!temMudanca(modelo, idDaTinta, texto, kit)) return null;

  const { carro, liberar } = await carroPintado(modelo, idDaTinta, texto, kit);
  const { renderizador, cena, camera } = oEstudio();
  medir(renderizador, LARGURA, ALTURA);
  cena.add(carro);

  // De lado, com o bico para a direita: a câmera fica no +z olhando o carro,
  // e o quadro abraça o carro com uma folga pequena, como nas fotos prontas.
  const caixa = new Box3().setFromObject(carro);
  const centro = caixa.getCenter(new Vector3());
  const tamanho = caixa.getSize(new Vector3());
  const meiaLargura = (tamanho.x / 2) * 1.02;
  const meiaAltura = Math.max(tamanho.y / 2, (meiaLargura * ALTURA) / LARGURA);
  Object.assign(camera, {
    left: -meiaAltura * (LARGURA / ALTURA),
    right: meiaAltura * (LARGURA / ALTURA),
    top: meiaAltura,
    bottom: -meiaAltura,
  });
  camera.position.set(centro.x, centro.y, centro.z + 20);
  camera.lookAt(centro);
  camera.updateProjectionMatrix();

  renderizador.render(cena, camera);
  // data: e não blob: — a CSP do site no ar só aceita imagens de data:.
  const foto = renderizador.domElement.toDataURL('image/webp', 0.86);
  cena.remove(carro);
  liberar();
  return foto;
}

const fotos = new Map<string, Promise<string | null>>();
let fila: Promise<unknown> = Promise.resolve();

/**
 * A foto de lado do carro com a pintura e os adesivos da garagem, tirada no navegador (as
 * fotos prontas em /modelos só têm a pintura da equipe). Uma foto de cada vez,
 * no mesmo renderizador; a mesma pintura não é fotografada duas vezes.
 * Devolve null quando a pintura não serve para o modelo ou o 3D falha.
 */
export function fotoComTinta(
  modelo: ModeloDoSite,
  tinta: string | null,
  adesivos: string | null = null,
  kit: string | null = null,
): Promise<string | null> {
  const chave = `${modelo}:${tinta}:${adesivos}:${kit}`;
  let foto = fotos.get(chave);

  if (!foto) {
    foto = fila.then(() => fotografar(modelo, tinta, adesivos, kit)).catch(() => null);
    fila = foto;
    fotos.set(chave, foto);
  }

  return foto;
}

/** Lado maior da foto de cima (as fotos prontas do Pit Pop têm 600 px). */
const CIMA = 600;

async function fotografarDeCima(
  modelo: ModeloDoSite,
  idDaTinta: string | null,
  texto: string | null,
  kit: string | null,
): Promise<string | null> {
  if (!temMudanca(modelo, idDaTinta, texto, kit)) return null;
  const { carro, liberar } = await carroPintado(modelo, idDaTinta, texto, kit);
  const { renderizador, cena } = oEstudio();
  cena.add(carro);
  carro.updateMatrixWorld(true);
  // Igual a scripts/fotos-de-cima.mjs: sem as rodas (o Pit Pop desenha os pneus girando),
  // a caixa inclui as rodas, de cima, frente (+x) para a direita.
  const rodas = ['rodaFE', 'rodaFD', 'rodaTE', 'rodaTD'].map((nome) => carro.getObjectByName(nome));
  const caixas = rodas.map((no) => (no ? new Box3().setFromObject(no) : null));
  for (const no of rodas) if (no) no.visible = false;
  carro.traverse((m) => {
    const malha = m as { isMesh?: boolean; material?: { name?: string } };
    if (malha.isMesh && /tyre|tire|pneu|rubber/i.test(malha.material?.name ?? ''))
      m.visible = false;
  });
  const caixa = new Box3().setFromObject(carro);
  for (const c of caixas) if (c) caixa.union(c);
  const tamanho = caixa.getSize(new Vector3());
  const centro = caixa.getCenter(new Vector3());
  const L = tamanho.x / 2,
    A = tamanho.z / 2;
  const camera = new OrthographicCamera(-L, L, A, -A, 0.01, 1000);
  camera.position.set(centro.x, centro.y + 50, centro.z);
  camera.up.set(0, 0, -1);
  camera.lookAt(centro);
  camera.updateProjectionMatrix();
  const altura = Math.round((CIMA * tamanho.z) / tamanho.x);
  medir(renderizador, CIMA, altura);
  renderizador.render(cena, camera);
  const foto = renderizador.domElement.toDataURL('image/webp', 0.86);
  cena.remove(carro);
  liberar();
  return foto;
}

/**
 * A foto de cima do carro com a pintura da garagem, para o Pit Pop (as fotos
 * prontas só têm a pintura da equipe). Mesmo enquadramento das prontas: as
 * rodas ficam no mesmo lugar.
 */
export function fotoDeCimaComTinta(
  modelo: ModeloDoSite,
  tinta: string | null,
  adesivos: string | null = null,
  kit: string | null = null,
): Promise<string | null> {
  const chave = `cima:${modelo}:${tinta}:${adesivos}:${kit}`;
  let foto = fotos.get(chave);
  if (!foto) {
    foto = fila.then(() => fotografarDeCima(modelo, tinta, adesivos, kit)).catch(() => null);
    fila = foto;
    fotos.set(chave, foto);
  }
  return foto;
}

/** A foto dos cartões da garagem: 8 por 5. */
const VITRINE_LARGURA = 960;
const VITRINE_ALTURA = 600;
/** O ângulo da foto parada: três quartos de frente (o bico é +x). */
export const ANGULO_DA_FOTO = Math.PI / 4;
/** Quanto a câmera olha de cima. */
const ELEVACAO = 0.27;
/** Muda quando o desenho muda: as fotos guardadas do jeito antigo deixam de valer. */
const VERSAO_DA_VITRINE = 1;

export interface CarroNaVitrine {
  modelo: ModeloDoSite;
  tinta: string | null;
  adesivos: string | null;
  kit: string | null;
  /** A cor da equipe, na luz que contorna o carro. */
  cor: string;
}

interface Vitrine {
  cena: Scene;
  camera: PerspectiveCamera;
  sombra: Mesh;
  contraluz: DirectionalLight;
  tela: HTMLCanvasElement;
}

let vitrine: Vitrine | null = null;

/** O mesmo estúdio do palco 3D da garagem (cena.ts). */
function aVitrine(renderizador: WebGLRenderer): Vitrine {
  if (vitrine) return vitrine;

  const cena = new Scene();
  const gerador = new PMREMGenerator(renderizador);
  const sala = estudioDeFoto();
  cena.environment = gerador.fromScene(sala, 0.02, 0.1, 100, { size: 512 }).texture;
  liberarEstudio(sala);
  gerador.dispose();
  cena.add(new HemisphereLight(new Color('#ffffff'), new Color('#20202a'), 0.25));
  const sol = new DirectionalLight('#ffffff', 1.6);
  sol.position.set(3, 9, 4);
  cena.add(sol);
  const contraluz = new DirectionalLight('#ffffff', 2.2);
  cena.add(contraluz);
  const sombra = new Mesh(
    new PlaneGeometry(1, 1),
    new MeshBasicMaterial({
      map: texturaDaSombraDeContato(),
      transparent: true,
      depthWrite: false,
    }),
  );
  sombra.rotation.x = -Math.PI / 2;
  cena.add(sombra);

  const tela = document.createElement('canvas');
  vitrine = { cena, camera: new PerspectiveCamera(22, 1, 0.1, 100), sombra, contraluz, tela };
  return vitrine;
}

function olhar(camera: PerspectiveCamera, centro: Vector3, angulo: number) {
  camera.clearViewOffset();
  camera.aspect = VITRINE_LARGURA / VITRINE_ALTURA;
  camera.position
    .set(Math.cos(angulo), ELEVACAO, Math.sin(angulo))
    .normalize()
    .multiplyScalar(16)
    .add(centro);
  camera.lookAt(centro);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}

/** O retângulo da tela que o carro ocupa, visto de cada um dos ângulos. */
function quadroDoCarro(camera: PerspectiveCamera, caixa: Box3, angulos: number[]) {
  const centro = caixa.getCenter(new Vector3());
  const quadro = new Box2();
  for (const angulo of angulos) {
    olhar(camera, centro, angulo);
    for (const x of [caixa.min.x, caixa.max.x])
      for (const y of [caixa.min.y, caixa.max.y])
        for (const z of [caixa.min.z, caixa.max.z]) {
          const canto = new Vector3(x, y, z).project(camera);
          quadro.expandByPoint(
            new Vector2(
              ((canto.x + 1) / 2) * VITRINE_LARGURA,
              ((1 - canto.y) / 2) * VITRINE_ALTURA,
            ),
          );
        }
  }
  return quadro;
}

/** Recorta o quadro em volta do carro, com o chão do reflexo embaixo, sem mudar a perspectiva. */
function recortar(camera: PerspectiveCamera, quadro: Box2) {
  const meio = quadro.getCenter(new Vector2());
  const tamanho = quadro.getSize(new Vector2());
  const proporcao = VITRINE_LARGURA / VITRINE_ALTURA;
  const largura = Math.max(tamanho.x, tamanho.y * 1.2 * proporcao) * 1.02;
  const altura = largura / proporcao;
  camera.setViewOffset(
    VITRINE_LARGURA,
    VITRINE_ALTURA,
    meio.x - largura / 2,
    meio.y - altura * 0.45,
    largura,
    altura,
  );
}

/** Mudar o tamanho refaz o buffer: só quando precisa. */
function medir(renderizador: WebGLRenderer, largura: number, altura: number) {
  const tela = renderizador.domElement;
  if (tela.width !== largura || tela.height !== altura) {
    renderizador.setSize(largura, altura, false);
  }
}

/** O carro pronto para o estúdio: `desenhar` pinta um quadro dele em `destino`. */
async function montarNaVitrine({ modelo, tinta, adesivos, kit, cor }: CarroNaVitrine) {
  // O modelo completo, como no palco: o leve não tem os logos da carenagem.
  const { carro, liberar } = await carroPintado(modelo, tinta, adesivos, kit, 'completo');
  carro.updateMatrixWorld(true);
  const caixa = new Box3().setFromObject(carro);
  const centro = caixa.getCenter(new Vector3());
  const tamanho = caixa.getSize(new Vector3());
  // O reflexo: o mesmo carro de cabeça para baixo, encostado no chão.
  const reflexo = carro.clone(true);
  reflexo.scale.y *= -1;
  reflexo.position.y = 2 * caixa.min.y - carro.position.y;

  function desenhar(destino: HTMLCanvasElement, angulo: number, angulos: number[]) {
    const { renderizador } = oEstudio();
    const { cena, camera, sombra, contraluz } = aVitrine(renderizador);
    const pincel = destino.getContext('2d');
    if (!pincel) return;
    if (destino.width !== VITRINE_LARGURA || destino.height !== VITRINE_ALTURA) {
      destino.width = VITRINE_LARGURA;
      destino.height = VITRINE_ALTURA;
    }
    medir(renderizador, VITRINE_LARGURA, VITRINE_ALTURA);
    const quadro = quadroDoCarro(camera, caixa, angulos);
    olhar(camera, centro, angulo);
    recortar(camera, quadro);
    // A luz colorida vem de trás do carro, vista da câmera.
    contraluz.color.set(cor);
    contraluz.position.set(-Math.cos(angulo - 0.6), 0.5, -Math.sin(angulo - 0.6)).multiplyScalar(8);

    pincel.clearRect(0, 0, VITRINE_LARGURA, VITRINE_ALTURA);
    cena.add(reflexo);
    sombra.visible = false;
    renderizador.render(cena, camera);
    cena.remove(reflexo);
    pincel.globalAlpha = 0.3;
    pincel.drawImage(renderizador.domElement, 0, 0);
    pincel.globalAlpha = 1;
    // O reflexo some aos poucos para baixo.
    const some = pincel.createLinearGradient(0, VITRINE_ALTURA * 0.55, 0, VITRINE_ALTURA);
    some.addColorStop(0, '#000');
    some.addColorStop(1, 'rgba(0, 0, 0, 0)');
    pincel.globalCompositeOperation = 'destination-in';
    pincel.fillStyle = some;
    pincel.fillRect(0, 0, VITRINE_LARGURA, VITRINE_ALTURA);
    pincel.globalCompositeOperation = 'source-over';

    cena.add(carro);
    sombra.visible = true;
    sombra.position.set(centro.x, caixa.min.y + 0.003, centro.z);
    sombra.scale.set(tamanho.x * 1.35, tamanho.z * 1.5, 1);
    renderizador.render(cena, camera);
    cena.remove(carro);
    pincel.drawImage(renderizador.domElement, 0, 0);
  }

  return { desenhar, liberar };
}

const chaveDaVitrine = ({ modelo, tinta, adesivos, kit, cor }: CarroNaVitrine) =>
  `${VERSAO_DA_VITRINE}|${enderecoDoModelo(modelo, 'completo')}|${tinta}|${adesivos}|${kit}|${cor}`;

/** As fotos ficam guardadas no navegador: na próxima visita abrem na hora. */
const GAVETA = 'drs-fotos-da-garagem';
const enderecoNaGaveta = (chave: string) => `/foto-guardada/${encodeURIComponent(chave)}`;

async function lerGuardada(chave: string) {
  try {
    const guardada = await (await caches.open(GAVETA)).match(enderecoNaGaveta(chave));
    return guardada ? await guardada.text() : null;
  } catch {
    return null;
  }
}

async function guardar(chave: string, foto: string) {
  try {
    await (await caches.open(GAVETA)).put(enderecoNaGaveta(chave), new Response(foto));
  } catch {
    // Sem espaço ou sem cache: a foto é tirada de novo na próxima visita.
  }
}

async function tirarNaVitrine(carro: CarroNaVitrine) {
  const montado = await montarNaVitrine(carro);
  const { tela } = aVitrine(oEstudio().renderizador);
  montado.desenhar(tela, ANGULO_DA_FOTO, [ANGULO_DA_FOTO]);
  // data: e não blob: — a CSP do site no ar só aceita imagens de data:.
  const foto = tela.toDataURL('image/webp', 0.9);
  montado.liberar();
  return foto;
}

/**
 * A foto do carro como no palco 3D, para os cartões da garagem. Uma de cada vez,
 * com uma pausa entre elas para a página continuar respondendo.
 */
export function fotoDeVitrine(carro: CarroNaVitrine): Promise<string | null> {
  const chave = chaveDaVitrine(carro);
  let foto = fotos.get(chave);
  if (!foto) {
    foto = lerGuardada(chave).then((guardada) => {
      if (guardada) return guardada;
      const tirada = fila
        .then(() => new Promise((seguir) => setTimeout(seguir, 30)))
        .then(() => tirarNaVitrine(carro))
        .then((nova) => {
          void guardar(chave, nova);
          return nova;
        })
        .catch(() => {
          // Falhou (rede ou placa): a próxima visita ao cartão tenta de novo.
          fotos.delete(chave);
          return null;
        });
      fila = tirada;
      return tirada;
    });
    fotos.set(chave, foto);
  }
  return foto;
}

/** Os ângulos que definem o quadro do giro: o carro não muda de tamanho enquanto roda. */
const VOLTA_INTEIRA = Array.from({ length: 16 }, (_, i) => (i / 16) * Math.PI * 2);
const RADIANOS_POR_SEGUNDO = 0.7;

/**
 * O carro girando em 3D dentro do cartão. `virar` é o arrasto da pessoa; `parar`
 * encerra. Com `sozinho` falso, só gira quando arrastam.
 */
export async function girarNaVitrine(
  carro: CarroNaVitrine,
  destino: HTMLCanvasElement,
  sozinho: boolean,
) {
  const montado = await montarNaVitrine(carro);
  let angulo = ANGULO_DA_FOTO;
  let antes = performance.now();
  let pedido = 0;
  const quadro = (agora: number) => {
    if (sozinho) angulo += (Math.max(0, agora - antes) / 1000) * RADIANOS_POR_SEGUNDO;
    antes = agora;
    montado.desenhar(destino, angulo, VOLTA_INTEIRA);
    pedido = requestAnimationFrame(quadro);
  };
  montado.desenhar(destino, angulo, VOLTA_INTEIRA);
  pedido = requestAnimationFrame(quadro);
  return {
    virar(radianos: number) {
      angulo += radianos;
    },
    parar() {
      cancelAnimationFrame(pedido);
      montado.liberar();
    },
  };
}
