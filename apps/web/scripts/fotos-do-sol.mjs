/* global window */
/**
 * As fotos do sol: cada carro de cima, sem os pneus, com a luz da pista em 3
 * horários (dia, tarde e noite) e o sol em 8 lados (a cada 45°). Na corrida, o
 * jogo mistura as 2 fotos mais perto do ângulo entre o carro e o sol: quando o
 * carro vira, o brilho anda pela pintura. Mesmo enquadramento das fotos do Pit
 * Pop (scripts/fotos-de-cima.mjs): as rodas ficam no mesmo lugar.
 * Grava public/corrida-sol/<carro>-<hora>-<k>.<hash>.webp e
 * src/features/corrida/ao-vivo/fotos-do-sol.json.
 *
 * Rodar de apps/web: node scripts/fotos-do-sol.mjs [carro...]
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
const W = 900;
const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
r.setClearColor(0x000000, 0);
r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping;
document.body.appendChild(r.domElement);
// Cada horário: o céu e o chão que a pintura reflete (nada de estúdio) e o sol.
const HORAS = {
  dia: { topo: '#4f86c6', horizonte: '#cfdbe6', chao: '#4a4b4e', sol: '#fff3df', forca: 3.2, alt: 62, exp: 0.9, ceu: 0.55, rebote: '#55604f' },
  tarde: { topo: '#3b4f7a', horizonte: '#f2a65a', chao: '#3f3a36', sol: '#ffb36b', forca: 2.6, alt: 14, exp: 0.95, ceu: 0.45, rebote: '#5a4a3c' },
  noite: { topo: '#05070d', horizonte: '#1c2233', chao: '#1d1e21', sol: '#dfe8ff', forca: 1.3, alt: 75, exp: 0.9, ceu: 0.25, rebote: '#202428', postes: true },
};
const pm = new THREE.PMREMGenerator(r);
const ambientes = {};
function ambiente(nome) {
  if (ambientes[nome]) return ambientes[nome];
  const h = HORAS[nome];
  const cena = new THREE.Scene();
  const cv = document.createElement('canvas'); cv.width = 16; cv.height = 256;
  const x = cv.getContext('2d'); const g = x.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, h.topo); g.addColorStop(0.47, h.horizonte); g.addColorStop(0.5, h.chao); g.addColorStop(1, h.chao);
  x.fillStyle = g; x.fillRect(0, 0, 16, 256);
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
  cena.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.MeshBasicMaterial({ map: tx, side: THREE.BackSide })));
  if (h.postes) {
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(2.2, 8, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe2b0').multiplyScalar(6) }));
      const a = (i / 6) * Math.PI * 2; m.position.set(Math.cos(a) * 40, 22, Math.sin(a) * 40); cena.add(m);
    }
  }
  ambientes[nome] = pm.fromScene(cena, 0.02).texture;
  return ambientes[nome];
}
const s = new THREE.Scene();
const sol = new THREE.DirectionalLight('#ffffff', 1); s.add(sol); s.add(sol.target);
const hemi = new THREE.HemisphereLight('#ffffff', '#444444', 0.5); s.add(hemi);
let atual = null;
window.carregar = async (url) => {
  if (atual) s.remove(atual.o);
  const gl = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url);
  const o = gl.scene; s.add(o);
  // Das peças do kit (kart), só as de fábrica.
  const trocas = []; o.traverse((n) => { if (n.userData.opcao && !n.userData.fabrica) trocas.push(n); });
  trocas.forEach((n) => n.removeFromParent());
  o.updateMatrixWorld(true);
  const rodas = ['rodaFE', 'rodaFD', 'rodaTE', 'rodaTD'].map((n) => o.getObjectByName(n));
  const caixas = rodas.map((n) => n ? new THREE.Box3().setFromObject(n) : null);
  rodas.forEach((n) => { if (n) n.visible = false; });
  o.traverse((m) => { if (m.isMesh && /tyre|tire|pneu|rubber/i.test(m.material?.name || '')) m.visible = false; });
  const b = new THREE.Box3().setFromObject(o);
  for (const c of caixas) if (c) b.union(c);
  const sz = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
  const L = sz.x * 0.5, A = sz.z * 0.5;
  const cam = new THREE.OrthographicCamera(-L, L, A, -A, 0.01, 1000);
  cam.position.set(c.x, c.y + 50, c.z); cam.up.set(0, 0, -1); cam.lookAt(c); cam.updateProjectionMatrix();
  atual = { o, cam, c, w: W, h: Math.round(W * sz.z / sz.x) };
  return true;
};
// az: o lado do sol no desenho do carro (0 = na frente, π/2 = embaixo da foto).
window.tirar = (hora, az) => {
  const h = HORAS[hora]; const { cam, c, w, h: alt } = atual;
  s.environment = ambiente(hora); s.environmentRotation = new THREE.Euler(0, -az, 0);
  sol.color.set(h.sol); sol.intensity = h.forca;
  const el = h.alt * Math.PI / 180;
  sol.position.set(c.x + Math.cos(el) * Math.cos(az) * 20, c.y + Math.sin(el) * 20, c.z + Math.cos(el) * Math.sin(az) * 20);
  sol.target.position.copy(c); sol.target.updateMatrixWorld();
  hemi.color.set(h.horizonte); hemi.groundColor.set(h.rebote); hemi.intensity = h.ceu;
  r.toneMappingExposure = h.exp;
  r.setSize(w, alt); r.render(s, cam);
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

const pasta = join(raiz, 'public/corrida-sol');
mkdirSync(pasta, { recursive: true });
const pedidos = process.argv.slice(2);
const carros = pedidos.length ? pedidos : Object.keys(lista);
for (const f of readdirSync(pasta))
    if (!pedidos.length || carros.some((carro) => f.startsWith(`${carro}-`)))
        rmSync(join(pasta, f));
const sharp = (await import('sharp')).default;
const HORAS = ['dia', 'tarde', 'noite'];
const LADOS = 8;
const LARGURA = 400;
const JSON_DAS_FOTOS = join(raiz, 'src/features/corrida/ao-vivo/fotos-do-sol.json');
const saida = pedidos.length ? JSON.parse(readFileSync(JSON_DAS_FOTOS, 'utf8')) : {};
for (const carro of carros) {
    const arquivos = lista[carro];
    await pagina.evaluate((url) => window.carregar(url), `/modelos/${carro}/${arquivos.completo}`);
    saida[carro] = {};
    for (const hora of HORAS) {
        saida[carro][hora] = [];
        for (let k = 0; k < LADOS; k += 1) {
            const png = await pagina.evaluate(
                ([h, az]) => window.tirar(h, az),
                [hora, (k / LADOS) * Math.PI * 2],
            );
            const bytes = await sharp(Buffer.from(png.split(',')[1], 'base64'))
                .resize({ width: LARGURA })
                .webp({ quality: 82, alphaQuality: 90 })
                .toBuffer();
            const nome = `${carro}-${hora}-${k}.${createHash('sha256').update(bytes).digest('hex').slice(0, 8)}.webp`;
            writeFileSync(join(pasta, nome), bytes);
            saida[carro][hora].push(nome);
        }
        console.log(carro, hora);
    }
}
writeFileSync(JSON_DAS_FOTOS, `${JSON.stringify(saida, null, 2)}\n`);
await navegador.close();
servidor.close();
