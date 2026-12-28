/* global window, document */
/**
 * A foto de lado de cada carro (lado.webp), para quem não tem 3D e enquanto o
 * 3D chega: 1200 × 360, fundo transparente, frente para a direita. Os logos
 * são recortados como no 3D (alphaMode MASK). Leva o piloto, posto pelo código
 * do site.
 *
 * Troca a foto em public/modelos/<carro>/ e atualiza a lista. Num carro novo
 * (<carro>.gltf ainda sem hash), grava lado.webp; depois rode preparar-modelos.
 *
 * Rodar de apps/web: node scripts/fotos-de-lado.mjs [carro...]
 * (sem carro, todos; outro Chromium: CHROMIUM=/caminho/do/chrome).
 */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { createServer } from 'vite';

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MODELOS = join(raiz, 'public/modelos');
const LISTA = join(raiz, 'src/features/garagem/arquivos-dos-modelos.json');
const lista = JSON.parse(readFileSync(LISTA, 'utf8'));
const curto = (bytes) => createHash('sha256').update(bytes).digest('hex').slice(0, 8);

const PAGINA = `<!doctype html><html><body style="margin:0;background:transparent">
<script type="module">
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { porPiloto } from '/src/features/garagem/piloto/no-carro.ts';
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
window.foto = async (url, modelo) => {
  const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url);
  // Das peças do kit (kart), só as de fábrica.
  const trocas = []; scene.traverse((n) => { if (n.userData.opcao && !n.userData.fabrica) trocas.push(n); });
  trocas.forEach((n) => n.removeFromParent());
  scene.traverse(({ material }) => { if (material?.map) material.map.anisotropy = 16; });
  porPiloto(scene, { modelo });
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
document.title = 'pronto';
</script></body></html>`;

const servidor = await createServer({
    root: raiz,
    logLevel: 'error',
    server: { port: 0 },
    plugins: [
        {
            name: 'pagina-das-fotos',
            configureServer(vite) {
                vite.middlewares.use('/__fotos', (_, resposta) => {
                    resposta.setHeader('content-type', 'text/html');
                    // O vite resolve os nomes dos pacotes (three) no HTML que ele transforma.
                    void vite
                        .transformIndexHtml('/__fotos', PAGINA)
                        .then((html) => resposta.end(html));
                });
            },
        },
    ],
});
await servidor.listen();

const navegador = await chromium.launch({
    executablePath: process.env.CHROMIUM,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const pagina = await navegador.newPage();
pagina.on('pageerror', (erro) => console.error(erro.message));
await pagina.goto(new URL('__fotos', servidor.resolvedUrls?.local[0]).href);
await pagina.waitForFunction(() => document.title === 'pronto', null, { timeout: 120_000 });

const pedidos = process.argv.slice(2);
for (const carro of pedidos.length ? pedidos : readdirSync(MODELOS)) {
    const novo = existsSync(join(MODELOS, carro, `${carro}.gltf`));
    const modelo = novo ? `${carro}.gltf` : lista[carro].completo;
    const png = await pagina.evaluate(
        ([url, nome]) => window.foto(url, nome),
        [`/modelos/${carro}/${modelo}`, carro],
    );
    const foto = await sharp(Buffer.from(png.split(',')[1], 'base64'))
        .resize(1200, 360)
        .webp({ quality: 86, alphaQuality: 90, effort: 6 })
        .toBuffer();
    // Carro que já passou pelo preparar-modelos: a foto nova entra no lugar da velha.
    const nome = novo ? 'lado.webp' : `lado.${curto(foto)}.webp`;
    if (!novo && lista[carro].lado !== nome) {
        rmSync(join(MODELOS, carro, lista[carro].lado), { force: true });
        lista[carro].lado = nome;
    }
    writeFileSync(join(MODELOS, carro, nome), foto);
    console.log(`${carro}: ${nome}`);
}
writeFileSync(LISTA, `${JSON.stringify(lista, null, 2)}\n`);
await navegador.close();
await servidor.close();
