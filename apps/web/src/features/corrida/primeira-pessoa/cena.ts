// 1ª pessoa: O renderizador, a cena e o sorteio fixo das texturas.
import * as THREE from 'three';
import lista from '../../garagem/arquivos-dos-modelos.json';
import { NIVEL, q } from './contexto';
import { QUALIDADE, escalaInicial } from './qualidade';

// ---------- v2: visual realista ----------

export const ARQ2 = lista as Record<string, { leve: string; volante?: string; completo: string }>;
export const leve = NIVEL === 'leve';
export const POS = q.get('pos') !== '0';

export const renderer = new THREE.WebGLRenderer({
  preserveDrawingBuffer: q.get('gravar') === '1',
  antialias: false,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(q.has('escala') ? Number(q.get('escala')) : escalaInicial(innerHeight));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
// Alto/Ultra: curva de cinema (ACES), com mais contraste e cor que a AgX dos níveis leves.
renderer.toneMapping = QUALIDADE.fotos ? THREE.ACESFilmicToneMapping : THREE.AgXToneMapping;
renderer.toneMappingExposure = Number(q.get('exp') ?? '1');
renderer.shadowMap.enabled = true;
// O three aposentou a PCFSoft: no primeiro quadro ele trocava para esta e compilava todos os
// materiais de novo.
renderer.shadowMap.type = THREE.PCFShadowMap;
// Primeiro filho: com o filtro das "Cores vivas" o canvas pinta como camada própria, e no
// fim do corpo cobriria o painel e os botões.
document.body.prepend(renderer.domElement);

export const cena = new THREE.Scene();
export let semente = 11;
export const sorte = () => (semente = (semente * 16807) % 2147483647) / 2147483647;
