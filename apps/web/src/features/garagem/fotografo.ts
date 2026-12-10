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
import { carregarModelo } from './modelo';
import type { ModeloDoSite } from './modelos';
import { aplicarTinta } from './tinta';
import { tintaPorId } from './tintas';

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

async function fotografar(modelo: ModeloDoSite, idDaTinta: string): Promise<string | null> {
  const tinta = tintaPorId(idDaTinta);

  if (!tinta || tinta.modelo !== modelo) {
    return null;
  }

  const baixado = await carregarModelo(modelo, 'leve');
  const { renderizador, cena, camera } = oEstudio();
  const carro = baixado.clone(true);
  aplicarTinta(carro, tinta);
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
  return foto;
}

const fotos = new Map<string, Promise<string | null>>();
let fila: Promise<unknown> = Promise.resolve();

/**
 * A foto de lado do carro com uma pintura especial, tirada no navegador (as
 * fotos prontas em /modelos só têm a pintura da equipe). Uma foto de cada vez,
 * no mesmo renderizador; a mesma pintura não é fotografada duas vezes.
 * Devolve null quando a pintura não serve para o modelo ou o 3D falha.
 */
export function fotoComTinta(modelo: ModeloDoSite, tinta: string): Promise<string | null> {
  const chave = `${modelo}:${tinta}`;
  let foto = fotos.get(chave);

  if (!foto) {
    foto = fila.then(() => fotografar(modelo, tinta)).catch(() => null);
    fila = foto;
    fotos.set(chave, foto);
  }

  return foto;
}
