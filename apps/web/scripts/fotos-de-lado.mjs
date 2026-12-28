/* global window */
/**
 * A foto de lado de cada carro (lado.webp), para quem não tem 3D e enquanto o
 * 3D chega: 1200 × 360, fundo transparente, frente para a direita. Os logos
 * são recortados como no 3D (alphaMode MASK).
 *
 * Grava public/modelos/<carro>/lado.webp; depois rode preparar-modelos, que
 * põe o hash no nome e atualiza a lista.
 *
 * Rodar de apps/web: node scripts/fotos-de-lado.mjs [carro...]
 * (sem carro, todos; outro Chromium: CHROMIUM=/caminho/do/chrome).
 */
import { createReadStream, existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MODELOS = join(raiz, 'public/modelos');
const lista = JSON.parse(
    readFileSync(join(raiz, 'src/features/garagem/arquivos-dos-modelos.json'), 'utf8'),
);

const TIPOS = {
    '.js': 'text/javascript',
    '.gltf': 'model/gltf+json',
    '.webp': 'image/webp',
};

const PAGINA = `<!doctype html><html><body style="margin:0;background:transparent">
<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>
<script type="module">
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
// O dobro do tamanho final: a foto é reduzida depois, e as bordas saem lisas.
const W = 2400, H = 720, MARGEM = 72, CHAO = 22;
const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
r.setSize(W, H); r.setClearColor(0x000000, 0);
// Neutral: o vermelho continua vermelho no brilho, sem virar salmão.
r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 0.72;
document.body.appendChild(r.domElement);
const s = new THREE.Scene();
s.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.03).texture;
const sol = new THREE.DirectionalLight('#ffffff', 1.3); sol.position.set(2, 6, 5); s.add(sol);
window.foto = async (url) => {
  const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url);
  // Das peças do kit (kart), só as de fábrica.
  const trocas = []; scene.traverse((n) => { if (n.userData.opcao && !n.userData.fabrica) trocas.push(n); });
  trocas.forEach((n) => n.removeFromParent());
  scene.traverse(({ material }) => { if (material?.map) material.map.anisotropy = 16; });
  s.add(scene); scene.updateMatrixWorld(true);
  const caixa = new THREE.Box3().setFromObject(scene, true);
  const tamanho = caixa.getSize(new THREE.Vector3()), centro = caixa.getCenter(new THREE.Vector3());
  const porMetro = Math.min((W - 2 * MARGEM) / tamanho.x, (H - 2 * CHAO) / tamanho.y);
  const camera = new THREE.OrthographicCamera(-W / 2 / porMetro, W / 2 / porMetro, (H - CHAO) / porMetro, -CHAO / porMetro, 0.1, 100);
  camera.position.set(centro.x, caixa.min.y, 20); camera.lookAt(centro.x, caixa.min.y, 0);
  r.render(s, camera);
  s.remove(scene);
  return r.domElement.toDataURL('image/png');
};
window.pronto = true;
</script></body></html>`;

const servidor = createServer((pedido, resposta) => {
    const caminho = decodeURIComponent(new URL(pedido.url, 'http://x').pathname);
    if (caminho === '/') {
        resposta.setHeader('content-type', 'text/html');
        resposta.end(PAGINA);
        return;
    }
    const arquivo = join(raiz, caminho.startsWith('/modelos/') ? 'public' : '', caminho);
    if (!arquivo.startsWith(raiz) || !existsSync(arquivo)) {
        resposta.writeHead(404).end();
        return;
    }
    resposta.setHeader('content-type', TIPOS[extname(arquivo)] ?? 'application/octet-stream');
    createReadStream(arquivo).pipe(resposta);
});
await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));

const navegador = await chromium.launch({
    executablePath: process.env.CHROMIUM,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const pagina = await navegador.newPage();
await pagina.goto(`http://127.0.0.1:${servidor.address().port}/`);
await pagina.waitForFunction('window.pronto');

const pedidos = process.argv.slice(2);
for (const carro of pedidos.length ? pedidos : readdirSync(MODELOS)) {
    const novo = `${carro}.gltf`;
    const modelo = existsSync(join(MODELOS, carro, novo)) ? novo : lista[carro].completo;
    const png = await pagina.evaluate((url) => window.foto(url), `/modelos/${carro}/${modelo}`);
    writeFileSync(
        join(MODELOS, carro, 'lado.webp'),
        await sharp(Buffer.from(png.split(',')[1], 'base64'))
            .resize(1200, 360)
            .webp({ quality: 86, alphaQuality: 90, effort: 6 })
            .toBuffer(),
    );
    console.log(`${carro}: lado.webp`);
}
await navegador.close();
servidor.close();
