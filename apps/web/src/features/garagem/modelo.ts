import { Box3, Color, Group, type Material, Mesh, type Object3D, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { baixarLeve, type Detalhe, enderecoDoModelo, enderecoDoVolante } from './arquivos';
import type { ModeloDoSite } from './modelos';
import { materialRealista } from './materiais';
import { desenhoPorSoftware } from './suporte';

/**
 * Os carros 2026 baixados do Sketchfab (série de Dave Love, licença CC BY 4.0;
 * o crédito de cada um fica em public/modelos/<carro>/CREDITOS.txt). Cada
 * arquivo foi preparado antes de entrar no site: frente para +x, rodas no
 * mesmo lugar das do carro desenhado em código, peças separadas (asas, flap,
 * rodas, carroceria) e texturas em WebP. O eixo de cada peça que se mexe vem
 * nos extras do nó.
 *
 * Cada carro tem duas versões (scripts/preparar-modelos.mjs): a leve, um .glb
 * de ~300 KB com ~9 mil triângulos e texturas de 256 px, que aparece primeiro;
 * e a completa, com a malha e as texturas originais, que entra no lugar dela.
 * As duas vêm com a malha comprimida em meshopt.
 */
const prontos = new Map<string, Group>();
const pedidos = new Map<string, Promise<Group>>();

let carregador: GLTFLoader | undefined;

function oCarregador() {
  carregador ??= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  return carregador;
}

function preparar(raiz: Group) {
  raiz.updateMatrixWorld(true);

  // Cada peça que gira ganha um grupo no eixo dela, sem sair do lugar.
  const comEixo: { nome: string; peca: Object3D; eixo: [number, number, number] }[] = [];
  raiz.traverse((peca) => {
    const eixo = peca.userData.eixo as [number, number, number] | undefined;
    if (eixo) {
      comEixo.push({ nome: peca.name, peca, eixo });
    }
  });

  for (const { nome, peca, eixo } of comEixo) {
    // O grupo fica direto na raiz, que já está nas medidas do site.
    const pivo = new Group();
    pivo.name = `${nome}-eixo`;
    pivo.position.set(...eixo);
    raiz.add(pivo);
    pivo.updateMatrixWorld(true);
    pivo.attach(peca);
  }

  raiz.traverse((objeto) => {
    if (objeto instanceof Mesh) {
      objeto.castShadow = true;
      objeto.receiveShadow = true;
      objeto.userData.compartilhado = true;
      // Verniz, carbono, borracha e metal (materiais.ts). Sem placa de vídeo
      // o carro fica com os materiais simples, que pesam menos.
      if (!desenhoPorSoftware()) {
        objeto.material = Array.isArray(objeto.material)
          ? objeto.material.map(materialRealista)
          : materialRealista(objeto.material);
      }
      // O número vem sem alphaMode no .gltf: sem o corte, o fundo
      // transparente da textura aparece como uma caixa preta em volta dele.
      for (const material of Array.isArray(objeto.material) ? objeto.material : [objeto.material]) {
        if (/_number|^numbers/.test(material.name) && material.alphaTest === 0) {
          material.alphaTest = 0.35;
        }
        // Logos e números recortados: com o antisserrilhado ligado, a borda do
        // recorte vira um degradê de cobertura (alpha to coverage) em vez de
        // uma escadinha de pixels.
        if (material.alphaTest > 0) {
          material.alphaToCoverage = true;
        }
      }
    }
  });

  return raiz;
}

/** Carrega uma versão do modelo uma vez só; as garagens usam cópias dela. */
export function carregarModelo(modelo: ModeloDoSite, detalhe: Detalhe): Promise<Group> {
  const chave = `${modelo}:${detalhe}`;
  let pedido = pedidos.get(chave);

  if (!pedido) {
    const endereco = enderecoDoModelo(modelo, detalhe);
    const gltf =
      detalhe === 'leve'
        ? baixarLeve(modelo).then((dados) =>
            oCarregador().parseAsync(dados, endereco.slice(0, endereco.lastIndexOf('/') + 1)),
          )
        : oCarregador().loadAsync(endereco);

    pedido = gltf.then(({ scene }) => {
      const raiz = preparar(scene);
      raiz.userData.detalhe = detalhe;
      prontos.set(chave, raiz);
      performance.mark(`drs:carro:${detalhe}:${modelo}`);
      return raiz;
    });
    pedidos.set(chave, pedido);
    // Se a rede falhar, a próxima troca de equipe tenta de novo.
    pedido.catch(() => pedidos.delete(chave));
  }

  return pedido;
}

/** Uma versão do modelo que já chegou, ou null. */
export function versaoPronta(modelo: ModeloDoSite, detalhe: Detalhe) {
  return prontos.get(`${modelo}:${detalhe}`) ?? null;
}

const volantes = new Map<ModeloDoSite, Promise<Group>>();
const volantesProntos = new Map<ModeloDoSite, Group>();

/**
 * O volante de um carro sozinho (scripts/preparar-modelos.mjs), centrado na
 * origem e nas medidas do carro. Baixa uma vez só; quem usa faz cópias.
 */
export function carregarVolante(modelo: ModeloDoSite): Promise<Group> {
  let pedido = volantes.get(modelo);

  if (!pedido) {
    pedido = oCarregador()
      .loadAsync(enderecoDoVolante(modelo))
      .then(({ scene }) => {
        scene.traverse((objeto) => {
          objeto.userData.compartilhado = true;
        });
        volantesProntos.set(modelo, scene);
        return scene;
      });
    volantes.set(modelo, pedido);
    // Se a rede falhar, o próximo pedido tenta de novo.
    pedido.catch(() => volantes.delete(modelo));
  }

  return pedido;
}

/** O volante de um carro, se já chegou. */
export function volantePronto(modelo: ModeloDoSite) {
  return volantesProntos.get(modelo) ?? null;
}

/**
 * Troca o volante do carro pelo de outro: o original (o nó volante, dentro da
 * carroceria) some e o outro entra no centro dele.
 */
export function trocarVolante(copia: Object3D, outro: Group) {
  const original = copia.getObjectByName('volante');
  if (!original) {
    return;
  }

  copia.updateMatrixWorld(true);
  const centro = new Box3().setFromObject(original).getCenter(new Vector3());
  copia.worldToLocal(centro);
  original.visible = false;

  const novo = outro.clone(true);
  novo.name = 'volante-trocado';
  novo.position.copy(centro);
  copia.add(novo);
}

export interface CarroDoModelo {
  conjunto: Group;
  /** O flap da asa traseira: gira no mesmo ângulo do carro desenhado em código. */
  dobradica: Group;
}

export interface PecasDoModelo {
  asaDianteira: 'padrao' | 'carga' | 'arrasto' | 'evolucao';
  asaTraseira: 'padrao' | 'carga' | 'arrasto' | 'evolucao';
  corDoComposto: string | null;
  /** O volante de outro carro, já baixado, no lugar do original. */
  volante?: Group | null;
}

/**
 * Uma cópia do modelo com as peças escolhidas na montagem. A malha e os
 * materiais são do modelo carregado (não são liberados com o carro).
 */
export function carroDoModelo(
  modelo: Group,
  pecas: PecasDoModelo,
  flapFechado: number,
): CarroDoModelo {
  const conjunto = new Group();
  const copia = modelo.clone(true);
  conjunto.add(copia);

  // Asas: mais carga deixa a asa dianteira mais alta e o flap traseiro mais
  // inclinado; menos arrasto, o contrário. A peça do modelo é a mesma.
  const alturaDaDianteira = { padrao: 1, carga: 1.3, arrasto: 0.75, evolucao: 1.12 };
  const anguloDoFlap = { padrao: 0, carga: -0.14, arrasto: 0.16, evolucao: -0.06 };
  const dianteira = copia.getObjectByName('asaDianteira-eixo');
  if (dianteira) {
    dianteira.scale.y = alturaDaDianteira[pecas.asaDianteira];
  }

  // O flap do modelo já vem fechado. A dobradiça recebe o ângulo do carro
  // desenhado e o grupo de dentro desconta o ângulo de fechado.
  const dobradica = new Group();
  const flap = copia.getObjectByName('flap-eixo');
  if (flap) {
    dobradica.position.copy(flap.position);
    const dentro = new Group();
    dentro.rotation.z = -flapFechado + anguloDoFlap[pecas.asaTraseira];
    flap.position.set(0, 0, 0);
    dentro.add(flap);
    dobradica.add(dentro);
    copia.add(dobradica);
  }

  if (pecas.volante) {
    trocarVolante(copia, pecas.volante);
  }

  // Pneus: a faixa do composto faz parte da borracha (desenhada no material
  // do pneu), igual nas quatro rodas e rente ao flanco.
  if (pecas.corDoComposto) {
    for (const nome of ['rodaFE', 'rodaFD', 'rodaTE', 'rodaTD']) {
      copia.getObjectByName(`${nome}-eixo`)?.traverse((objeto) => {
        if (objeto instanceof Mesh && !Array.isArray(objeto.material)) {
          objeto.material = borrachaComFaixa(objeto.material, pecas.corDoComposto ?? '');
        }
      });
    }
  }

  return { conjunto, dobradica };
}

const PNEU = /sidewall|tread|tyre|tire/i;
const borrachas = new Map<string, Material>();

/**
 * O material do pneu com a faixa do composto pintada no flanco. A malha dos
 * pneus vem normalizada nos 11 modelos (centro no cubo, eixo z, raio 1 na
 * banda de rodagem), então a faixa sai do raio da própria malha. As marcas
 * coloridas que vêm desenhadas na textura (letras da Pirelli) tomam a cor do
 * composto escolhido. Um material por composto, reaproveitado entre os carros.
 */
function borrachaComFaixa(original: Material, cor: string): Material {
  if (!PNEU.test(original.name)) {
    return original;
  }

  const chave = `${original.uuid}:${cor}`;
  let pronto = borrachas.get(chave);

  if (!pronto) {
    const novo = original.clone();
    const corDaFaixa = { value: new Color(cor) };
    novo.onBeforeCompile = (shader) => {
      shader.uniforms.corDaFaixa = corDaFaixa;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vNoPneu;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvNoPneu = position;');
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nvarying vec3 vNoPneu;\nuniform vec3 corDaFaixa;',
        )
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
          {
            float raio = length(vNoPneu.xy);
            float borda = fwidth(raio) + 0.004;
            float faixa = smoothstep(0.80 - borda, 0.80, raio) * (1.0 - smoothstep(0.845, 0.845 + borda, raio));
            vec3 cor = diffuseColor.rgb;
            float maior = max(cor.r, max(cor.g, cor.b));
            float menor = min(cor.r, min(cor.g, cor.b));
            // Letras e tracinhos coloridos da Pirelli: a cor do composto entra
            // aos poucos na borda (sem corte duro) e guarda o claro e escuro do
            // desenho original.
            float marca = smoothstep(0.2, 0.6, (maior - menor) / max(maior, 0.001)) * smoothstep(0.04, 0.12, maior);
            vec3 tingida = corDaFaixa * clamp(maior / 0.6, 0.55, 1.15);
            diffuseColor.rgb = mix(mix(cor, tingida, marca), corDaFaixa, faixa);
          }`,
        );
    };
    novo.customProgramCacheKey = () => 'borracha-com-faixa';
    pronto = novo;
    borrachas.set(chave, pronto);
  }

  return pronto;
}
