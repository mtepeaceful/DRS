/* global window */
/**
 * A foto de lado (lado.webp) dos carros que não vieram com uma: aparece antes
 * de o 3D chegar e para quem não tem 3D. Tirada do modelo pronto, com o fundo
 * transparente, do tamanho das outras (1200 × 360).
 *
 * Uso, de apps/web, depois de preparar-modelos:
 *   node scripts/fotos-de-lado.mjs lotus98t fw16 mp45 kart
 */
import { createHash } from 'node:crypto';
import { createReadStream, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const LISTA = join(raiz, 'src/features/garagem/arquivos-dos-modelos.json');
const lista = JSON.parse(readFileSync(LISTA, 'utf8'));

const TIPOS = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.glb': 'model/gltf-binary',
    '.gltf': 'model/gltf+json',
    '.bin': 'application/octet-stream',
    '.webp': 'image/webp',
    '.png': 'image/png',
};

const PAGINA = `<!doctype html><html><body style="margin:0;background:transparent">
<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>
<script type="module">
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
const W = 2400, H = 720;
const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
r.setSize(W, H); r.setClearColor(0x000000, 0);
r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.9;
document.body.appendChild(r.domElement);
// Dia: céu em gradiente + chão de asfalto (é o que a pintura reflete), sol alto.
const amb = new THREE.Scene();
const cv = document.createElement('canvas'); cv.width = 16; cv.height = 256;
const x = cv.getContext('2d'); const g = x.createLinearGradient(0, 0, 0, 256);
g.addColorStop(0, '#4f86c6'); g.addColorStop(0.47, '#cfdbe6'); g.addColorStop(0.5, '#4a4b4e'); g.addColorStop(1, '#4a4b4e');
x.fillStyle = g; x.fillRect(0, 0, 16, 256);
const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
amb.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.MeshBasicMaterial({ map: tx, side: THREE.BackSide })));
const pm = new THREE.PMREMGenerator(r);
const s = new THREE.Scene(); s.environment = pm.fromScene(amb, 0.02).texture;
const sol = new THREE.DirectionalLight('#fff3df', 3.2); s.add(sol); s.add(sol.target);
const hemi = new THREE.HemisphereLight('#cfdbe6', '#55604f', 0.55); s.add(hemi);
window.foto = async (url) => {
  const { scene: o } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url);
  s.add(o); o.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(o);
  const sz = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
  // O carro ocupa a mesma parte da foto dos outros, com os pneus na mesma linha.
  const m = Math.max(sz.x / 1134, sz.y / 330);
  const cam = new THREE.OrthographicCamera(-600 * m, 600 * m, 352 * m, -8 * m, 0.01, 100);
  cam.position.set(c.x, b.min.y, c.z + 20); cam.updateProjectionMatrix();
  sol.position.set(c.x + 4, 9, c.z + 9); sol.target.position.copy(c); sol.target.updateMatrixWorld();
  r.setSize(W, H); r.render(s, cam);
  s.remove(o);
  return r.domElement.toDataURL('image/png');
};
window.pronto = true;
</script></body></html>`;

const servidor = createServer((pedido, resposta) => {
    const caminho = decodeURIComponent(new URL(pedido.url, 'http://x').pathname);
    if (caminho === '/') {
        resposta.writeHead(200, { 'content-type': 'text/html' });
        resposta.end(PAGINA);
        return;
    }
    const arquivo = caminho.startsWith('/node_modules/')
        ? join(raiz, caminho)
        : join(raiz, 'public', caminho);
    if (!existsSync(arquivo)) {
        resposta.writeHead(404);
        resposta.end();
        return;
    }
    resposta.writeHead(200, {
        'content-type': TIPOS[extname(arquivo)] ?? 'application/octet-stream',
    });
    createReadStream(arquivo).pipe(resposta);
});
await new Promise((ok) => servidor.listen(0, ok));
const porta = servidor.address().port;

const navegador = await chromium.launch({
    ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}),
    args: ['--use-gl=angle', '--use-angle=swiftshader'],
});
const pagina = await navegador.newPage();
pagina.on('console', (m) => m.type() === 'error' && console.error(m.text()));
await pagina.goto(`http://localhost:${porta}/`);
await pagina.waitForFunction(() => window.pronto === true);

for (const carro of process.argv.slice(2)) {
    const pasta = join(raiz, 'public/modelos', carro);
    const png = await pagina.evaluate(
        (url) => window.foto(url),
        `/modelos/${carro}/${lista[carro].completo}`,
    );
    const bytes = await sharp(Buffer.from(png.split(',')[1], 'base64'))
        .resize({ width: 1200 })
        .webp({ quality: 84, alphaQuality: 90 })
        .toBuffer();
    const nome = `lado.${createHash('sha256').update(bytes).digest('hex').slice(0, 8)}.webp`;
    rmSync(join(pasta, lista[carro].lado), { force: true });
    writeFileSync(join(pasta, nome), bytes);
    lista[carro].lado = nome;
    console.log(carro, nome, bytes.length);
}
writeFileSync(LISTA, `${JSON.stringify(lista, null, 2)}\n`);
await navegador.close();
servidor.close();
