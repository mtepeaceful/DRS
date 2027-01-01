import {
  BackSide,
  BoxGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Scene,
} from 'three';

/**
 * Um estúdio de fotografia de carro, montado no próprio navegador para gerar
 * os reflexos (nada de arquivo HDRI para baixar e nenhuma licença envolvida):
 * uma sala quase preta com softboxes grandes. São elas que desenham as faixas
 * de luz que correm pela carenagem quando o carro gira, como num visualizador
 * de 3D profissional.
 */
/**
 * O pano difusor de uma softbox de verdade: forte no meio e caindo devagar
 * até a borda. Com placas de cor chapada o reflexo tinha quinas duras; com o
 * degradê ele escorre pela carenagem como numa foto de estúdio.
 */
function panoDifusor() {
  const tela = document.createElement('canvas');
  tela.width = 128;
  tela.height = 128;
  const contexto = tela.getContext('2d');
  if (contexto) {
    const imagem = contexto.createImageData(128, 128);
    for (let y = 0; y < 128; y += 1) {
      for (let x = 0; x < 128; x += 1) {
        const dx = Math.abs(x - 63.5) / 64;
        const dy = Math.abs(y - 63.5) / 64;
        // Retângulo de cantos suaves: 1 no miolo, 0 na borda.
        const borda = Math.max(dx, dy);
        const forca = Math.min(1, Math.max(0, (1 - borda) / 0.35)) ** 1.6;
        const valor = Math.round(forca * 255);
        const i = (y * 128 + x) * 4;
        imagem.data[i] = valor;
        imagem.data[i + 1] = valor;
        imagem.data[i + 2] = valor;
        imagem.data[i + 3] = 255;
      }
    }
    contexto.putImageData(imagem, 0, 0);
  }
  return new CanvasTexture(tela);
}

const COMPENSACAO_DO_PANO = 1.5;

export function estudioDeFoto() {
  const sala = new Scene();
  const pano = panoDifusor();

  const paredes = new Mesh(
    new BoxGeometry(30, 14, 30),
    new MeshBasicMaterial({ color: new Color(0.03, 0.03, 0.035), side: BackSide }),
  );
  paredes.position.y = 6;
  sala.add(paredes);

  function softbox(
    largura: number,
    altura: number,
    posicao: [number, number, number],
    forca: number,
    giroX = 0,
    giroY = 0,
  ) {
    const luz = new Mesh(
      new PlaneGeometry(largura, altura),
      // O degradê do pano tira ~1/3 da luz da placa: a força sobe para
      // compensar e o carro continua com o mesmo brilho de antes.
      new MeshBasicMaterial({
        color: new Color(forca, forca, forca).multiplyScalar(COMPENSACAO_DO_PANO),
        map: pano,
        side: DoubleSide,
      }),
    );
    luz.position.set(...posicao);
    luz.rotation.set(giroX, giroY, 0);
    sala.add(luz);
  }

  // A faixa comprida no teto, ao longo do carro: o reflexo principal.
  softbox(18, 5, [0, 12.5, 0], 22, Math.PI / 2);
  // Duas inclinadas, uma de cada lado: acendem os flancos e os sidepods.
  softbox(10, 3, [0, 10, 8], 12, Math.PI / 2.6);
  softbox(10, 3, [0, 10, -8], 12, -Math.PI / 2.6);
  // Laterais altas: preenchem a frente e a traseira.
  softbox(6, 9, [14.5, 4, 0], 10, 0, -Math.PI / 2);
  softbox(6, 9, [-14.5, 4, 3], 6, 0, Math.PI / 2);
  // Riscos de luz baixos: o filete claro que contorna a borda dos pneus e das asas.
  softbox(22, 1.6, [0, 2, 14.5], 8, 0, Math.PI);
  softbox(22, 1.6, [0, 2, -14.5], 8);
  // Luz rebatida do piso: um brilho fraco por baixo, que tira o preto chapado
  // das laterais e do assoalho.
  softbox(16, 16, [0, -0.9, 0], 0.35, -Math.PI / 2);

  return sala;
}

/** Libera a geometria e os materiais do estúdio depois que os reflexos saíram. */
export function liberarEstudio(sala: Scene) {
  sala.traverse((objeto) => {
    if (objeto instanceof Mesh) {
      objeto.geometry.dispose();
      const material = objeto.material as MeshBasicMaterial;
      material.map?.dispose();
      material.dispose();
    }
  });
}

/** A mancha escura sob o carro, que assenta ele no chão. */
export function texturaDaSombraDeContato() {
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
