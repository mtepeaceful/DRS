import {
  BackSide,
  BoxGeometry,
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
export function estudioDeFoto() {
  const sala = new Scene();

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
      new MeshBasicMaterial({ color: new Color(forca, forca, forca), side: DoubleSide }),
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

  return sala;
}

/** Libera a geometria e os materiais do estúdio depois que os reflexos saíram. */
export function liberarEstudio(sala: Scene) {
  sala.traverse((objeto) => {
    if (objeto instanceof Mesh) {
      objeto.geometry.dispose();
      (objeto.material as MeshBasicMaterial).dispose();
    }
  });
}
