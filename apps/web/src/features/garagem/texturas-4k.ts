import { Mesh, MeshStandardMaterial, type Object3D, type Texture } from 'three';
import { texturasEm4kDo } from './arquivos';
import type { ModeloDoSite } from './modelos';

/**
 * Pintura e logos em 4K, só quando a pessoa chega perto do carro.
 *
 * A versão completa tem as texturas em 2048 px, que de longe já sobram. De
 * perto, os logos pequenos borram. Aí o site baixa a textura 4K da pintura e
 * dos logos (scripts/preparar-texturas-4k.mjs) e troca a imagem dentro da
 * mesma textura: todas as cópias do carro (pinturas especiais inclusive)
 * passam a usar o 4K de uma vez. Cada carro troca uma vez só por visita.
 */
const trocas = new Map<ModeloDoSite, Promise<void>>();

const proximoQuadro = () => new Promise((pronto) => requestAnimationFrame(pronto));

export function trocarPor4k(
  modelo: ModeloDoSite,
  raiz: Object3D,
  /** Manda a textura para a placa de vídeo (uma por quadro, para não travar). */
  enviar: (textura: Texture) => void,
): Promise<void> {
  const existente = trocas.get(modelo);
  if (existente) {
    return existente;
  }

  const enderecos = texturasEm4kDo(modelo);
  const alvos = new Map<Texture, string>();
  raiz.traverse((objeto) => {
    if (!(objeto instanceof Mesh)) {
      return;
    }
    for (const material of [objeto.material].flat()) {
      const endereco = enderecos[material.name];
      if (endereco && material instanceof MeshStandardMaterial && material.map) {
        alvos.set(material.map, endereco);
      }
    }
  });

  const troca = (async () => {
    for (const [textura, endereco] of alvos) {
      const resposta = await fetch(endereco);
      if (!resposta.ok) {
        throw new Error(`Não deu para baixar a textura 4K (${resposta.status}).`);
      }
      // As mesmas opções do GLTFLoader: sem pré-multiplicar e sem converter cor.
      const imagem = await createImageBitmap(await resposta.blob(), {
        premultiplyAlpha: 'none',
        colorSpaceConversion: 'none',
      });
      await proximoQuadro();
      textura.image = imagem;
      // Outro tamanho: a textura da placa é refeita do zero.
      textura.dispose();
      textura.needsUpdate = true;
      enviar(textura);
    }
  })();

  trocas.set(modelo, troca);
  // Se a rede falhar, tenta de novo na próxima aproximação.
  troca.catch(() => trocas.delete(modelo));
  return troca;
}
