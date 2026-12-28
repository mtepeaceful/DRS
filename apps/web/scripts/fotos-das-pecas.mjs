/* global window */
/**
 * As fotos da garagem de peças: cada carro de perto, uma por categoria de
 * peça (as cartas mostram a peça no carro da pessoa), e o fundo da garagem.
 * Grava public/pecas/<carro>-<categoria>.<hash>.webp, public/pecas/fundo.<hash>.webp
 * e src/features/oficina/fotos-das-pecas.json.
 *
 * Rodar de apps/web: node scripts/fotos-das-pecas.mjs [carro ...]
 * Sem nenhum carro, refaz todos os que já estão na lista (os das equipes; os de
 * coleção não têm peças). Com carros, só eles.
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
import sharp from 'sharp';

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const modelos = JSON.parse(
    readFileSync(join(raiz, 'src/features/garagem/arquivos-dos-modelos.json'), 'utf8'),
);

const TIPOS = {
    '.js': 'text/javascript',
    '.glb': 'model/gltf-binary',
    '.gltf': 'model/gltf+json',
    '.webp': 'image/webp',
};

/** De onde a câmera olha e para onde, em metros (o carro tem 5,6 m; o bico fica em +x). */
const CAMERAS = {
    'asa-dianteira': { pos: [5.6, 1.4, 2.2], alvo: [2.1, 0.3, 0], fov: 21 },
    'asa-traseira': { pos: [-5.2, 1.9, 2.6], alvo: [-2.35, 0.72, 0], fov: 19 },
    assoalho: { pos: [0.6, 0.55, 5.2], alvo: [-0.6, 0.22, 0.7], fov: 24 },
    laterais: { pos: [2.4, 1.5, 4.2], alvo: [-0.2, 0.5, 0.5], fov: 23 },
    'suspensao-dianteira': { pos: [3.6, 1.7, 2.2], alvo: [1.45, 0.42, 0.35], fov: 26 },
    'suspensao-traseira': { pos: [-4.4, 1.1, 2.6], alvo: [-2, 0.42, 0.3], fov: 24 },
    freios: { pos: [2.2, 0.6, 3.6], alvo: [1.5, 0.37, 0.8], fov: 17 },
    cambio: { pos: [-5.4, 1.1, 0.9], alvo: [-2.4, 0.42, 0], fov: 18 },
    motor: { pos: [-2, 2.4, 3], alvo: [-0.75, 0.62, 0], fov: 30 },
    bateria: { pos: [0.4, 3.2, 2.6], alvo: [-0.4, 0.55, 0], fov: 24 },
    ecu: { pos: [2.6, 2.3, 1.7], alvo: [0.35, 0.62, 0], fov: 21 },
    rodas: { pos: [-3.6, 0.9, 3.4], alvo: [-2, 0.38, 0.7], fov: 20 },
};
const FUNDO = { pos: [6, 2.7, 6.2], alvo: [0, 0.9, 0], fov: 38 };

const PAGINA = `<!doctype html><body style="margin:0">
<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>
<script type="module">
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
r.setClearColor(0, 0);
r.toneMapping = THREE.ACESFilmicToneMapping;

// O estúdio escuro que a pintura reflete: luz quente no teto, vermelha de um lado, dourada do outro.
const estudio = new THREE.Scene();
const painel = (cor, forca, w, h, pos) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(cor).multiplyScalar(forca), side: 2 }));
  m.position.set(...pos); m.lookAt(0, 0, 0); estudio.add(m);
};
painel('#fff1dc', 9, 9, 1.2, [0, 8, 2.5]); painel('#fff1dc', 7, 9, 0.8, [0, 8, -3]);
painel('#ffffff', 3, 2, 6, [9, 3, 4]); painel('#ff2a14', 7, 1.5, 5, [-9, 3, 3]); painel('#c5a35a', 4, 5, 1, [3, 3, -9]);
const reflexos = new THREE.PMREMGenerator(r).fromScene(estudio, 0.02).texture;

const cena = new THREE.Scene();
cena.environment = reflexos;
const teto = new THREE.SpotLight('#fff0dc', 220, 30, 0.5, 0.8); teto.position.set(1, 9, 3); cena.add(teto);
const frente = new THREE.DirectionalLight('#ffe9cf', 1.6); frente.position.set(5, 4, 7); cena.add(frente);
const lado = new THREE.PointLight('#ff2a14', 14, 14); lado.position.set(-5, 2, 3.5); cena.add(lado);

// A garagem vazia.
const garagem = new THREE.Group(); cena.add(garagem);
const material = (color, roughness, metalness) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const caixa = (w, h, d, pos, m) => { const x = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); x.position.set(...pos); garagem.add(x); };
const luz = (cor, forca) => new THREE.MeshBasicMaterial({ color: new THREE.Color(cor).multiplyScalar(forca) });
const parede = material('#33333a', 0.75, 0.1);
const chao = new THREE.Mesh(new THREE.CircleGeometry(40, 64), material('#26262b', 0.42, 0.3)); chao.rotation.x = -Math.PI / 2; garagem.add(chao);
const aro = (raio, cor, forca) => { const x = new THREE.Mesh(new THREE.RingGeometry(raio, raio + 0.035, 128), luz(cor, forca)); x.rotation.x = -Math.PI / 2; x.position.y = 0.01; garagem.add(x); };
aro(3.5, '#ff5a3c', 0.6); aro(3.85, '#8a8a92', 0.2);
caixa(34, 9, 0.3, [0, 4.5, -7], parede); caixa(0.3, 9, 34, [-7, 4.5, 0], parede);
// Portas de enrolar nas duas paredes, com os trilhos.
const lamina = material('#4a4a52', 0.45, 0.55), trilho = material('#17171a', 0.6, 0.4);
for (let i = 0; i < 22; i++) { caixa(0.12, 0.15, 6.4, [-6.8, 0.12 + i * 0.2, 0.4], lamina); caixa(6.4, 0.15, 0.12, [0.4, 0.12 + i * 0.2, -6.8], lamina); }
for (const z of [-2.95, 3.75]) { caixa(0.3, 4.7, 0.18, [-6.75, 2.35, z], trilho); caixa(0.18, 4.7, 0.3, [z, 2.35, -6.75], trilho); }
// Armários de ferramentas no canto.
for (let i = 0; i < 2; i++) for (let g = 0; g < 4; g++) { caixa(1.1, 0.26, 0.7, [-6 + i * 1.2, 0.2 + g * 0.3, -6.4], material(i ? '#2c2c31' : '#7a1a10', 0.35, 0.5)); }
// Tubos de luz: vermelho de um lado, âmbar do outro, brancos no teto.
caixa(0.08, 0.08, 6.4, [-6.6, 4.75, 0.4], luz('#ff3a22', 3)); caixa(6.4, 0.08, 0.08, [0.4, 4.75, -6.6], luz('#ffb45c', 2.6));
for (let i = 0; i < 6; i++) {
  const p = -3 + i * 1.35;
  const v = new THREE.PointLight('#ff3a22', 9, 12); v.position.set(-5.7, 4.2, p); garagem.add(v);
  const a = new THREE.PointLight('#ffb45c', 7, 12); a.position.set(p, 4.2, -5.7); garagem.add(a);
}
const ceu = new THREE.HemisphereLight('#ffe3cc', '#5a2a20', 1.6); garagem.add(ceu);

let carro = null;
window.carregar = async (url) => {
  if (carro) cena.remove(carro);
  const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url);
  carro = scene; cena.add(carro); carro.updateMatrixWorld(true);
  const medida = new THREE.Box3().setFromObject(carro).getSize(new THREE.Vector3());
  carro.scale.multiplyScalar(5.6 / medida.x); carro.updateMatrixWorld(true);
  const caixaDele = new THREE.Box3().setFromObject(carro), centro = caixaDele.getCenter(new THREE.Vector3());
  carro.position.x -= centro.x; carro.position.z -= centro.z; carro.position.y -= caixaDele.min.y;
};
window.tirar = ({ pos, alvo, fov }, [w, h], vazia) => {
  garagem.visible = vazia; teto.visible = frente.visible = lado.visible = !vazia; if (carro) carro.visible = !vazia;
  cena.environmentIntensity = vazia ? 0.25 : 2.4; r.toneMappingExposure = vazia ? 1.7 : 1.5;
  const camera = new THREE.PerspectiveCamera(fov, w / h, 0.05, 100);
  camera.position.set(...pos); camera.lookAt(...alvo);
  r.setSize(w, h); r.render(cena, camera);
  return r.domElement.toDataURL('image/png');
};
window.pronto = true;
</script>`;

const servidor = createServer((pedido, resposta) => {
    const caminho = decodeURIComponent(new URL(pedido.url, 'http://x').pathname);
    if (caminho === '/') {
        resposta.writeHead(200, { 'content-type': 'text/html' });
        resposta.end(PAGINA);
        return;
    }
    const arquivo = join(raiz, caminho.startsWith('/node_modules/') ? '' : 'public', caminho);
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

const navegador = await chromium.launch({
    ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}),
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const pagina = await navegador.newPage();
await pagina.goto(`http://localhost:${servidor.address().port}/`);
await pagina.waitForFunction(() => window.pronto === true);

const pasta = join(raiz, 'public/pecas');
mkdirSync(pasta, { recursive: true });
const LISTA = join(raiz, 'src/features/oficina/fotos-das-pecas.json');
const antes = JSON.parse(readFileSync(LISTA, 'utf8'));
const pedidos = process.argv.slice(2);
const refazer = pedidos.length > 0 ? pedidos : Object.keys(antes.carros);
for (const f of readdirSync(pasta)) {
    if (pedidos.length === 0 || pedidos.some((carro) => f.startsWith(`${carro}-`))) {
        rmSync(join(pasta, f));
    }
}

async function fotografar(nome, camera, tamanho, { vazia = false, largura, qualidade }) {
    const png = await pagina.evaluate(
        ([c, t, v]) => window.tirar(c, t, v),
        [camera, tamanho, vazia],
    );
    const bytes = await sharp(Buffer.from(png.split(',')[1], 'base64'))
        .resize({ width: largura })
        .webp({ quality: qualidade, alphaQuality: 85 })
        .toBuffer();
    const arquivo = `${nome}.${createHash('sha256').update(bytes).digest('hex').slice(0, 8)}.webp`;
    writeFileSync(join(pasta, arquivo), bytes);
    return arquivo;
}

const fundo =
    pedidos.length > 0
        ? antes.fundo
        : await fotografar('fundo', FUNDO, [1920, 1200], {
              vazia: true,
              largura: 1600,
              qualidade: 70,
          });
const carros = { ...antes.carros };
for (const carro of refazer) {
    const arquivos = modelos[carro];
    await pagina.evaluate((url) => window.carregar(url), `/modelos/${carro}/${arquivos.completo}`);
    carros[carro] = {};
    for (const [categoria, camera] of Object.entries(CAMERAS)) {
        carros[carro][categoria] = await fotografar(`${carro}-${categoria}`, camera, [960, 600], {
            largura: 420,
            qualidade: 70,
        });
    }
}

writeFileSync(LISTA, `${JSON.stringify({ fundo, carros }, null, 2)}\n`);
await navegador.close();
servidor.close();
