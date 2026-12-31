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
import type { Detalhe } from './arquivos';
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
  renderizador.setSize(CIMA, altura, false);
  renderizador.render(cena, camera);
  const foto = renderizador.domElement.toDataURL('image/webp', 0.86);
  renderizador.setSize(LARGURA, ALTURA, false);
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

/** A foto dos cartões da garagem: 5 por 3. */
const VITRINE_LARGURA = 960;
const VITRINE_ALTURA = 576;
/** De onde a câmera olha: três quartos de frente (o bico é +x), pouco acima do carro. */
const DE_ONDE = new Vector3(0.68, 0.27, 0.68).normalize();

let vitrine: { cena: Scene; camera: PerspectiveCamera; sombra: Mesh } | null = null;

/** O mesmo estúdio e as mesmas luzes do palco 3D da garagem (cena.ts). */
function aVitrine(renderizador: WebGLRenderer) {
  if (vitrine) return vitrine;

  const cena = new Scene();
  const gerador = new PMREMGenerator(renderizador);
  const sala = estudioDeFoto();
  cena.environment = gerador.fromScene(sala, 0.02, 0.1, 100, { size: 512 }).texture;
  liberarEstudio(sala);
  gerador.dispose();
  cena.add(new HemisphereLight(new Color('#ffffff'), new Color('#20202a'), 0.15));
  const sol = new DirectionalLight('#ffffff', 1.3);
  sol.position.set(3, 9, 4);
  cena.add(sol);
  const contraluz = new DirectionalLight('#cfe0ff', 0.5);
  contraluz.position.set(-6, 4, -5);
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

  vitrine = { cena, camera: new PerspectiveCamera(22, 1, 0.1, 100), sombra };
  return vitrine;
}

/** Recorta o quadro em volta do carro, com uma folga, sem mudar a perspectiva. */
function enquadrar(camera: PerspectiveCamera, caixa: Box3) {
  const centro = caixa.getCenter(new Vector3());
  camera.clearViewOffset();
  camera.aspect = VITRINE_LARGURA / VITRINE_ALTURA;
  camera.position.copy(centro).addScaledVector(DE_ONDE, 16);
  camera.lookAt(centro);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();

  const quadro = new Box2();
  for (const x of [caixa.min.x, caixa.max.x])
    for (const y of [caixa.min.y, caixa.max.y])
      for (const z of [caixa.min.z, caixa.max.z]) {
        const canto = new Vector3(x, y, z).project(camera);
        quadro.expandByPoint(
          new Vector2(((canto.x + 1) / 2) * VITRINE_LARGURA, ((1 - canto.y) / 2) * VITRINE_ALTURA),
        );
      }
  const meio = quadro.getCenter(new Vector2());
  const tamanho = quadro.getSize(new Vector2());
  const largura = Math.max(tamanho.x, tamanho.y * camera.aspect) * 1.02;
  const altura = largura / camera.aspect;
  camera.setViewOffset(
    VITRINE_LARGURA,
    VITRINE_ALTURA,
    meio.x - largura / 2,
    meio.y - altura / 2,
    largura,
    altura,
  );
}

async function fotografarNaVitrine(
  modelo: ModeloDoSite,
  idDaTinta: string | null,
  texto: string | null,
  kit: string | null,
): Promise<string> {
  // O modelo completo, como no palco: o leve não tem os logos da carenagem.
  const { carro, liberar } = await carroPintado(modelo, idDaTinta, texto, kit, 'completo');
  const { renderizador } = oEstudio();
  const { cena, camera, sombra } = aVitrine(renderizador);
  cena.add(carro);
  carro.updateMatrixWorld(true);

  const caixa = new Box3().setFromObject(carro);
  const centro = caixa.getCenter(new Vector3());
  const tamanho = caixa.getSize(new Vector3());
  sombra.position.set(centro.x, caixa.min.y + 0.003, centro.z);
  sombra.scale.set(tamanho.x * 1.35, tamanho.z * 1.5, 1);
  enquadrar(camera, caixa);

  renderizador.setSize(VITRINE_LARGURA, VITRINE_ALTURA, false);
  renderizador.render(cena, camera);
  const foto = renderizador.domElement.toDataURL('image/webp', 0.9);
  renderizador.setSize(LARGURA, ALTURA, false);
  cena.remove(carro);
  liberar();
  return foto;
}

/**
 * A foto do carro como no palco 3D, para os cartões da garagem. Uma de cada vez,
 * com uma pausa entre elas para a página continuar respondendo.
 */
export function fotoDeVitrine(
  modelo: ModeloDoSite,
  tinta: string | null,
  adesivos: string | null = null,
  kit: string | null = null,
): Promise<string | null> {
  const chave = `vitrine:${modelo}:${tinta}:${adesivos}:${kit}`;
  let foto = fotos.get(chave);
  if (!foto) {
    foto = fila
      .then(() => new Promise((seguir) => setTimeout(seguir, 30)))
      .then(() => fotografarNaVitrine(modelo, tinta, adesivos, kit))
      .catch(() => {
        // Falhou (rede ou placa): a próxima visita ao cartão tenta de novo.
        fotos.delete(chave);
        return null;
      });
    fila = foto;
    fotos.set(chave, foto);
  }
  return foto;
}
