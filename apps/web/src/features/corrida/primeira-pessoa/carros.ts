// 1ª pessoa: Carregar e montar os carros (rodas, volante, sombra).
/* eslint-disable @typescript-eslint/no-non-null-assertion -- tabelas numéricas da pista e das malhas: os índices são sempre válidos */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { materialRealista } from '../../garagem/materiais';
import { montarKit } from '../../garagem/kit';
import { porPiloto } from '../../garagem/piloto/no-carro';
import type { NoCarro } from '../../garagem/piloto/quem-pilota';
import { limparATela } from '../../garagem/piloto/volante';
import { padronizar } from '../../garagem/veiculo3d';
import { receitaDo, veiculoDoModelo } from '../../garagem/veiculos-do-site';
import { ARQ2, cena, leve } from './cena';
import { NOITE } from './ceu';
import { type MaosDoPiloto, porAsMaos } from './maos';
import { montarRoda } from './rodas';
import type { Inclinacao } from './carroceria';
import { tela } from './texturas';

// ---------- carros ----------
export const carregador = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
export interface Carro {
  raiz: THREE.Group;
  /** O giro de cada roda: só rola (rodas.ts). */
  rodas: THREE.Object3D[];
  /** O pivô das rodas da frente: só esterça. */
  dianteiras: THREE.Object3D[];
  /** Só gira em volta da coluna (rotation.x); as mãos vão junto (maos.ts). */
  volante?: THREE.Object3D | undefined;
  maos?: MaosDoPiloto;
  tela?: { ctx: CanvasRenderingContext2D; tex: THREE.CanvasTexture; ultimo: string } | undefined;
  sombra: THREE.Mesh;
  s: number;
  ritmo: number;
  lado: number;
  raioRoda: number;
  altura: number;
  esterco: number;
  /** O contra-esterço da traseira que escapou, por cima do esterço da curva (rad). */
  contra?: number;
  rumoAnterior?: number;
  /** Piloto: velocidade de lado (m/s), deriva (rad) e ângulo da roda. */
  vl?: number;
  deriva?: number;
  /** O quanto a carroceria mergulha e rola por cima das rodas (carroceria.ts). */
  inclinacao?: Inclinacao;
  kmhAntes?: number;
  angRoda?: number;
}
/** No leve as fotos 4K do seu carro encolhem: pesavam 170 MB a mais de memória. */
const LADO_NO_LEVE = 512;
const encolhidas = new Set<THREE.Texture>();
function encolher(m: THREE.Material) {
  for (const t of Object.values(m)) {
    if (!(t instanceof THREE.Texture) || encolhidas.has(t)) continue;
    encolhidas.add(t);
    const foto = t.image as ImageBitmap | HTMLImageElement | undefined;
    const fator = LADO_NO_LEVE / Math.max(foto?.width ?? 0, foto?.height ?? 0);
    if (!foto || !(fator < 1)) continue;
    const tela = document.createElement('canvas');
    tela.width = Math.max(1, Math.round(foto.width * fator));
    tela.height = Math.max(1, Math.round(foto.height * fator));
    tela.getContext('2d')!.drawImage(foto, 0, 0, tela.width, tela.height);
    t.image = tela;
    t.needsUpdate = true;
  }
}
export const cache = new Map<string, Promise<THREE.Group>>();
export function baixar(modelo: string, detalhe: 'leve' | 'completo') {
  const chave = modelo + detalhe;
  let p = cache.get(chave);
  if (!p) {
    p = carregador.loadAsync(`/modelos/${modelo}/${ARQ2[modelo]![detalhe]}`).then(({ scene }) => {
      const pronto = padronizar(scene, receitaDo(modelo));
      pronto.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.material = Array.isArray(o.material)
            ? o.material.map(materialRealista)
            : materialRealista(o.material);
          for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
            if (/_number|^numbers/.test(m.name) && m.alphaTest === 0) m.alphaTest = 0.35;
            if (leve) encolher(m);
          }
        }
      });
      return pronto;
    });
    cache.set(chave, p);
  }
  return p;
}
// Sombra de contato: escurece o asfalto bem embaixo do carro (o sol sozinho deixava o carro "flutuando").
export const sombraTex = (() => {
  const [c, g] = tela(128);
  const gr = g.createRadialGradient(64, 64, 8, 64, 64, 64);
  gr.addColorStop(0, 'rgba(0,0,0,0.75)');
  gr.addColorStop(0.6, 'rgba(0,0,0,0.45)');
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();
export const sombraMat = new THREE.MeshBasicMaterial({
  map: sombraTex,
  transparent: true,
  depthWrite: false,
  opacity: NOITE ? 0.85 : 0.7,
  polygonOffset: true,
  polygonOffsetFactor: -4,
  polygonOffsetUnits: -12,
});
export async function montarCarro(
  modelo: string,
  s: number,
  ritmo: number,
  meu: boolean,
  // O seu carro é sempre o completo: o modelo leve, visto de perto, aparece furado.
  detalhe: 'leve' | 'completo' = meu ? 'completo' : 'leve',
  kit?: string | null,
  quem: Omit<NoCarro, 'modelo'> = {},
): Promise<Carro> {
  const spec = veiculoDoModelo(modelo);
  const { dimensoes, rodas: fichaDasRodas } = spec;
  const raiz = (await baixar(modelo, detalhe)).clone(true);
  montarKit(raiz, spec.id, kit);
  const sentado = porPiloto(raiz, { modelo, ...quem }, detalhe);
  sentado.volante.giro.userData.categoria = spec.categoria;
  const rodas: THREE.Object3D[] = [];
  const dianteiras: THREE.Object3D[] = [];
  const comEixo: THREE.Object3D[] = [];
  raiz.traverse((o) => {
    if (o.userData.eixo && /^roda/.test(o.name)) comEixo.push(o);
    if (o instanceof THREE.Mesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  // Raio de verdade do pneu e a altura para ele tocar o asfalto.
  let raioRoda = fichaDasRodas.dianteira.raio;
  let baixo = Infinity;
  for (const peca of comEixo) {
    const { pivo, giro, ...pneu } = montarRoda(raiz, peca);
    raioRoda = pneu.raio;
    baixo = Math.min(baixo, pneu.baixo);
    rodas.push(giro);
    if (/^rodaF/.test(peca.name)) dianteiras.push(pivo);
  }
  const altura = 0.02 - (Number.isFinite(baixo) ? baixo : 0) - 0.008; // 8 mm de pneu amassado
  // O que a lente deixa nítido no borrão de velocidade (efeitos.ts): só o carro, sem as luzes e
  // os brilhos pendurados nele, que faziam a caixa ter o dobro da largura.
  raiz.userData.caixaLocal = new THREE.Box3(
    new THREE.Vector3(dimensoes.frente - dimensoes.comprimento, -altura, -dimensoes.largura / 2),
    new THREE.Vector3(dimensoes.frente, dimensoes.altura - altura, dimensoes.largura / 2),
  );
  let telaV: Carro['tela'];
  // Quem não tem o arquivo do volante detalhado corre com o do próprio modelo.
  const arquivoDoVolante = ARQ2[modelo]?.volante;
  if (meu && arquivoDoVolante) {
    const original = raiz.getObjectByName('volante');
    const detalhado = (await carregador.loadAsync(`/modelos/${modelo}/${arquivoDoVolante}`)).scene;
    montarKit(detalhado, spec.id, kit);
    detalhado.traverse((o) => {
      if (o instanceof THREE.Mesh)
        o.material = Array.isArray(o.material)
          ? o.material.map(materialRealista)
          : materialRealista(o.material);
    });
    if (original) {
      original.visible = false;
      // O arquivo vem em pé, centrado no cubo: desfaz a inclinação da coluna, que o giro já tem.
      const pivo = sentado.volante.giro;
      detalhado.rotation.z = -sentado.volante.pivo.rotation.z;
      pivo.add(detalhado);
      // A tela do volante (LCD) mostra a marcha e o km/h, como no carro de verdade.
      pivo.updateMatrixWorld(true);
      let lcd: THREE.Mesh | undefined;
      detalhado.traverse((o) => {
        if (o instanceof THREE.Mesh && /lcd/i.test((o.material as THREE.Material).name ?? ''))
          lcd = o;
      });
      if (lcd) {
        const caixa = new THREE.Box3();
        lcd.geometry.computeBoundingBox();
        caixa
          .copy(lcd.geometry.boundingBox!)
          .applyMatrix4(
            new THREE.Matrix4().copy(pivo.matrixWorld).invert().multiply(lcd.matrixWorld),
          );
        limparATela(detalhado, caixa, pivo.matrixWorld.clone().invert());
        const tam = caixa.getSize(new THREE.Vector3());
        const c = document.createElement('canvas');
        c.width = 256;
        c.height = 128;
        const ctx = c.getContext('2d')!;
        const tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 8;
        const plano = new THREE.Mesh(
          new THREE.PlaneGeometry(Math.max(tam.z, 0.05), Math.max(tam.y, 0.03)),
          new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }),
        );
        plano.rotation.y = -Math.PI / 2; // de frente para o piloto (olhando para +x)
        plano.position.copy(caixa.getCenter(new THREE.Vector3())).setX(caixa.min.x - 0.002);
        pivo.add(plano);
        telaV = { ctx, tex, ultimo: '' };
      }
    }
  }
  // Um pouco maior que o carro: a borda da sombra some em degradê.
  const sombra = new THREE.Mesh(
    new THREE.PlaneGeometry(dimensoes.comprimento + 0.6, dimensoes.largura * 1.3).rotateX(
      -Math.PI / 2,
    ),
    sombraMat,
  );
  sombra.renderOrder = -2;
  cena.add(sombra);
  cena.add(raiz);
  return {
    raiz,
    rodas,
    dianteiras,
    volante: sentado.volante.giro,
    maos: porAsMaos(sentado),
    tela: telaV,
    sombra,
    s,
    ritmo,
    lado: 0,
    raioRoda,
    altura,
    esterco: 0,
  };
}
