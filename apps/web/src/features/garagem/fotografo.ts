import { decalquesDeTexto } from '@drs/contracts';
import {
  Box3,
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
import { carregarModelo } from './modelo';
import { montarKit } from './kit';
import type { ModeloDoSite } from './modelos';
import { paletaDaPintura } from './paleta';
import { porPiloto } from './piloto/no-carro';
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

/**
 * Uma cópia do carro com a pintura, os adesivos e as peças da garagem, para uma foto.
 * null quando não há nada para mudar no carro da equipe.
 */
async function carroPintado(
  modelo: ModeloDoSite,
  idDaTinta: string | null,
  texto: string | null,
  kit: string | null,
  capacete: string | null = null,
) {
  const tinta = tintaDoCarro(idDaTinta, modelo);
  const decalques = decalquesDeTexto(texto);
  if (!tinta && !decalques && !kit && !capacete) return null;

  const baixado = await carregarModelo(modelo, 'leve');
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
  capacete: string | null,
): Promise<string | null> {
  const pintado = await carroPintado(modelo, idDaTinta, texto, kit, capacete);
  if (!pintado) return null;

  const { carro, liberar } = pintado;
  const { renderizador, cena, camera } = oEstudio();
  cena.add(carro);

  // De lado, com o bico para a direita: a câmera fica no +z olhando o carro,
  // e o quadro abraça o carro com uma folga pequena, como nas fotos prontas.
  // O piloto entra depois da medida: o quadro é o mesmo com qualquer capacete.
  const caixa = new Box3().setFromObject(carro);
  porPiloto(carro, { modelo, capacete, pintura: idDaTinta });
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
  capacete: string | null = null,
): Promise<string | null> {
  const chave = `${modelo}:${tinta}:${adesivos}:${kit}:${capacete}`;
  let foto = fotos.get(chave);

  if (!foto) {
    foto = fila.then(() => fotografar(modelo, tinta, adesivos, kit, capacete)).catch(() => null);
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
  const pintado = await carroPintado(modelo, idDaTinta, texto, kit);
  if (!pintado) return null;
  const { carro, liberar } = pintado;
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
