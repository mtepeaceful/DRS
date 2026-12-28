/* global window */
/**
 * Fotos de cima dos carros para o Pit Pop (a parada no box vista de perto).
 * Abre cada modelo 3D no Chromium, tira a foto de cima sem os pneus (o jogo
 * desenha os pneus girando por cima) com a luz do dia da pista, e mede onde
 * fica cada roda. Grava public/pit-pop/cima-<carro>.<hash>.webp e
 * src/features/corrida/ao-vivo/pit-pop-fotos.json.
 *
 * Rodar de apps/web: node scripts/fotos-de-cima.mjs [carro...]
 * (sem nomes, refaz todos; com nomes, só aqueles)
 * (o Chromium do Playwright; outro: CHROMIUM=/caminho/do/chrome).
 */
import { createHash } from 'node:crypto';
import {
    createReadStream,
    existsSync,
    mkdirSync,
    readdirSync,
    readFileSync,
    rmSync,
    writeFileSync,
} from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const lista = JSON.parse(
    await import('node:fs').then((fs) =>
        fs.readFileSync(join(raiz, 'src/features/garagem/arquivos-dos-modelos.json'), 'utf8'),
    ),
);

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
const W = 1400, H = 700;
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
  const gl = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url);
  const o = gl.scene; s.add(o);
  // Das peças do kit (kart), só as de fábrica.
  const trocas = []; o.traverse((n) => { if (n.userData.opcao && !n.userData.fabrica) trocas.push(n); });
  trocas.forEach((n) => n.removeFromParent());
  o.updateMatrixWorld(true);
  const rodas = ['rodaFE', 'rodaFD', 'rodaTE', 'rodaTD'].map((n) => o.getObjectByName(n));
  const caixas = rodas.map((n) => n ? new THREE.Box3().setFromObject(n) : null);
  rodas.forEach((n) => { if (n) n.visible = false; });
  // Os pneus de algumas malhas não estão nos nós das rodas: some com o que for borracha.
  o.traverse((m) => { if (m.isMesh && /tyre|tire|pneu|rubber/i.test(m.material?.name || '')) m.visible = false; });
  const b = new THREE.Box3().setFromObject(o);
  for (const c of caixas) if (c) b.union(c);
  const sz = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
  const L = sz.x * 0.5, A = sz.z * 0.5;
  const cam = new THREE.OrthographicCamera(-L, L, A, -A, 0.01, 1000);
  // De cima, frente (+x) para a direita da foto.
  cam.position.set(c.x, c.y + 50, c.z); cam.up.set(0, 0, -1); cam.lookAt(c); cam.updateProjectionMatrix();
  const el = 62 * Math.PI / 180, az = -2.2;
  sol.position.set(c.x + Math.cos(el) * Math.cos(az) * 20, c.y + Math.sin(el) * 20, c.z + Math.cos(el) * Math.sin(az) * 20);
  sol.target.position.copy(c); sol.target.updateMatrixWorld();
  const w = Math.round(W), h = Math.round(W * sz.z / sz.x);
  r.setSize(w, h);
  r.render(s, cam);
  const url2 = r.domElement.toDataURL('image/png');
  // As rodas: caixa de cada uma, de 0 a 1 na foto (x pela frente, y de cima para baixo).
  const medidas = caixas.map((cx) => cx && [
    (cx.min.x - b.min.x) / sz.x, (cx.max.x - b.min.x) / sz.x,
    (cx.min.z - b.min.z) / sz.z, (cx.max.z - b.min.z) / sz.z,
  ]);
  s.remove(o);
  return { png: url2, w, h, rodas: medidas, comprimento: sz.x, largura: sz.z };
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

const pasta = join(raiz, 'public/pit-pop');
mkdirSync(pasta, { recursive: true });
const pedidos = process.argv.slice(2);
const carros = pedidos.length ? pedidos : Object.keys(lista);
for (const f of readdirSync(pasta))
    if (!pedidos.length || carros.some((carro) => f.startsWith(`cima-${carro}.`)))
        rmSync(join(pasta, f));
const JSON_DAS_FOTOS = join(raiz, 'src/features/corrida/ao-vivo/pit-pop-fotos.json');
const saida = pedidos.length ? JSON.parse(readFileSync(JSON_DAS_FOTOS, 'utf8')) : {};
const sharp = (await import('sharp').catch(() => null))?.default;
for (const carro of carros) {
    const arquivos = lista[carro];
    const foto = await pagina.evaluate(
        (url) => window.foto(url),
        `/modelos/${carro}/${arquivos.completo}`,
    );
    let bytes = Buffer.from(foto.png.split(',')[1], 'base64');
    let largura = foto.w;
    if (sharp) {
        bytes = await sharp(bytes)
            .resize({ width: 1200 })
            .webp({ quality: 86, alphaQuality: 90 })
            .toBuffer();
        largura = 1200;
    }
    const ext = sharp ? 'webp' : 'png';
    const nome = `cima-${carro}.${createHash('sha256').update(bytes).digest('hex').slice(0, 8)}.${ext}`;
    writeFileSync(join(pasta, nome), bytes);
    saida[carro] = {
        foto: nome,
        proporcao: Math.round((foto.h / foto.w) * 10000) / 10000,
        rodas: foto.rodas.map((r) => r && r.map((v) => Math.round(v * 10000) / 10000)),
    };
    console.log(carro, nome, largura, bytes.length);
}
writeFileSync(JSON_DAS_FOTOS, `${JSON.stringify(saida, null, 2)}\n`);
await navegador.close();
servidor.close();
