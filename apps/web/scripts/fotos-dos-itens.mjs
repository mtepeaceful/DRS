/* global window, document */
/**
 * As fotos dos prêmios dos baús que são pintura ou acabamento: cada pintura no
 * carro dela, cada acabamento no mesmo carro vermelho, e o carro do Senna
 * grande para a hora em que ele sai; os desenhos da "sua pintura"; e as peças
 * trocáveis do kart e os capacetes, de perto. Usa o carregador e o shader do site.
 * Grava public/itens/<nome>.webp e a folha dos capacetes vistos de cima, para o 2D.
 *
 * Rodar de apps/web: node scripts/fotos-dos-itens.mjs [começo do nome]
 * (sem nada, refaz todas; com `kart-` ou `capacete-`, só essas)
 * (o Chromium do Playwright; outro: CHROMIUM=/caminho/do/chrome).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { KITS } from '@drs/contracts';
import sharp from 'sharp';
import { createServer } from 'vite';

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const PAGINA = `<!doctype html><body style="margin:0"><script type="module">
import * as THREE from 'three';
import { criarAdesivos } from '/src/features/garagem/decalques.ts';
import { carregarModelo, carroDoModelo } from '/src/features/garagem/modelo.ts';
import { carroDaEquipe } from '/src/features/garagem/modelos.ts';
import { tintaDoCarro } from '/src/features/garagem/sua-pintura.ts';
import { paletaDaPintura } from '/src/features/garagem/paleta.ts';
import { pintarVeiculo } from '/src/features/garagem/pintura-do-veiculo.ts';
import { aplicarTinta } from '/src/features/garagem/tinta.ts';
import { montarCapacete } from '/src/features/garagem/piloto/capacete.ts';
import { lugarDaCabeca } from '/src/features/garagem/piloto/lugar.ts';
import { porPiloto } from '/src/features/garagem/piloto/no-carro.ts';
import { DOS_PILOTOS, DOS_VEICULOS, SKINS } from '/src/features/garagem/piloto/capacetes.ts';
import { TINTA_TRIBUTO, TINTAS } from '/src/features/garagem/tintas.ts';

const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
r.setClearColor(0, 0);
r.toneMapping = THREE.ACESFilmicToneMapping;
r.toneMappingExposure = 1.45;
// O mesmo estúdio escuro das fotos das peças (fotos-das-pecas.mjs).
const estudio = new THREE.Scene();
estudio.background = new THREE.Color('#34343c');
const painel = (cor, forca, w, h, pos) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(cor).multiplyScalar(forca), side: 2 }));
  m.position.set(...pos); m.lookAt(0, 0, 0); estudio.add(m);
};
painel('#fff1dc', 9, 9, 1.2, [0, 8, 2.5]); painel('#fff1dc', 7, 9, 0.8, [0, 8, -3]);
painel('#ffffff', 3, 2, 6, [9, 3, 4]); painel('#ffe3cc', 5, 1.5, 5, [-9, 3, 3]); painel('#c5a35a', 4, 5, 1, [3, 3, -9]);
const cena = new THREE.Scene();
cena.environment = new THREE.PMREMGenerator(r).fromScene(estudio, 0.02).texture;
cena.environmentIntensity = 2.4;
const teto = new THREE.SpotLight('#fff0dc', 220, 30, 0.5, 0.8); teto.position.set(1, 9, 3); cena.add(teto);

window.pinturas = [...TINTAS, TINTA_TRIBUTO].map(({ id, equipe }) => ({ id, modelo: carroDaEquipe(equipe) }));
window.tirar = async ({ modelo, tinta, kit, camera: { pos, alvo, fov, luz = 1 }, w, h }) => {
  r.toneMappingExposure = 1.45 * luz;
  cena.environmentIntensity = 2.4 * luz;
  const { conjunto } = carroDoModelo(await carregarModelo(modelo, 'completo'), { asaDianteira: 'padrao', asaTraseira: 'padrao', composto: null, kit }, 0);
  // Os acabamentos aparecem no carro limpo, sem as marcas de fábrica.
  const limpo = tinta.startsWith('sua.') ? criarAdesivos({ semOriginais: true, camadas: [] }) : null;
  if (kit) pintarVeiculo(conjunto, { tinta: tintaDoCarro(tinta, modelo), paleta: paletaDaPintura(tinta), adesivos: null });
  else aplicarTinta(conjunto, tintaDoCarro(tinta, modelo), limpo);
  cena.add(conjunto);
  const camera = new THREE.PerspectiveCamera(fov, w / h, 0.05, 100);
  camera.position.set(...pos); camera.lookAt(...alvo);
  r.setSize(w, h); r.render(cena, camera);
  cena.remove(conjunto);
  return r.domElement.toDataURL('image/png');
};
const CAPACETES = { ...DOS_VEICULOS, ...DOS_PILOTOS, ...SKINS };
window.capacetes = Object.keys(CAPACETES);
window.tirarCapacete = ({ capacete, camera: { pos, alvo, fov }, w, h }) => {
  const conjunto = montarCapacete(capacete, CAPACETES[capacete]);
  cena.add(conjunto);
  const camera = new THREE.PerspectiveCamera(fov, w / h, 0.05, 100);
  camera.position.set(...pos); camera.lookAt(...alvo);
  r.setSize(w, h); r.render(cena, camera);
  cena.remove(conjunto);
  return r.domElement.toDataURL('image/png');
};
// Todos de cima, com a frente para a direita, cada um no seu quadrado da folha.
window.tirarDeCima = ({ colunas, lado, metros }) => {
  const linhas = Math.ceil(window.capacetes.length / colunas);
  const camera = new THREE.OrthographicCamera(-metros / 2, metros / 2, metros / 2, -metros / 2, 0.01, 10);
  camera.position.set(0, 5, 0); camera.up.set(0, 0, -1); camera.lookAt(0, 0, 0);
  r.setSize(colunas * lado, linhas * lado); r.setScissorTest(true);
  window.capacetes.forEach((capacete, k) => {
    const conjunto = montarCapacete(capacete, CAPACETES[capacete]);
    cena.add(conjunto);
    const quadro = [(k % colunas) * lado, (linhas - 1 - Math.floor(k / colunas)) * lado, lado, lado];
    r.setViewport(...quadro); r.setScissor(...quadro);
    r.render(cena, camera);
    cena.remove(conjunto);
  });
  r.setScissorTest(false);
  return r.domElement.toDataURL('image/png');
};
// O piloto do kart de cima, sem o kart e sem a cabeça.
window.tirarPilotoDeKart = async (metros) => {
  const { conjunto } = carroDoModelo(await carregarModelo('kart', 'completo'), { asaDianteira: 'padrao', asaTraseira: 'padrao', composto: null, kit: null }, 0);
  const { piloto, cabeca, bracos } = porPiloto(conjunto, { modelo: 'kart' });
  cena.add(conjunto); conjunto.updateMatrixWorld(true);
  const fica = new Set();
  for (const o of [piloto, bracos.malha]) o.traverse((n) => fica.add(n));
  cabeca.traverse((n) => fica.delete(n));
  conjunto.traverse((n) => { if (n.isMesh && !fica.has(n)) n.visible = false; });
  const [x] = lugarDaCabeca('kart');
  const camera = new THREE.OrthographicCamera(-metros / 2, metros / 2, metros / 2, -metros / 2, 0.01, 10);
  camera.position.set(x + metros * 0.35, 5, 0); camera.up.set(0, 0, -1); camera.lookAt(x + metros * 0.35, 0, 0);
  r.setViewport(0, 0, 640, 640); r.setSize(640, 640); r.render(cena, camera);
  cena.remove(conjunto);
  return r.domElement.toDataURL('image/png');
};
document.title = 'pronto';
</script>`;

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
    ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}),
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const pagina = await navegador.newPage();
pagina.on('pageerror', (erro) => console.error(erro.message));
await pagina.goto(new URL('__fotos', servidor.resolvedUrls?.local[0]).href);
await pagina.waitForFunction(() => document.title === 'pronto', null, { timeout: 120_000 });

const pasta = join(raiz, 'public/itens');
mkdirSync(pasta, { recursive: true });

const comeco = process.argv[2] ?? '';
async function fotografar(nome, pedido, largura) {
    if (!nome.startsWith(comeco)) return;
    const png = await pagina.evaluate(
        (p) => (p.capacete ? window.tirarCapacete(p) : window.tirar(p)),
        pedido,
    );
    let foto = sharp(Buffer.from(png.split(',')[1], 'base64'));
    // O carro enche o quadro: sem a sobra transparente e com a mesma margem em todos.
    if (pedido.camera === CARTA) {
        const justa = await foto.trim().modulate({ saturation: 1.15 }).png().toBuffer();
        foto = sharp(
            await sharp(justa)
                .resize({ width: 424, height: 264, fit: 'contain', background: '#0000' })
                .extend({ top: 8, bottom: 8, left: 8, right: 8, background: '#0000' })
                .png()
                .toBuffer(),
        );
    }
    await foto
        .resize({ width: largura })
        .webp({ quality: 74, alphaQuality: 85 })
        .toFile(join(pasta, `${nome}.webp`));
}

const INTEIRO = { pos: [6.6, 2.7, 7.2], alvo: [0.3, 0.44, 0], fov: 16.6 };
// Mais de frente e de cima que a foto grande: o carro fica alto o bastante para a carta.
const CARTA = { pos: [8.6, 4.1, 5.0], alvo: [0.1, 0.4, 0], fov: 18.5, luz: 1.6 };

for (const { id, modelo } of await pagina.evaluate(() => window.pinturas)) {
    await fotografar(id, { modelo, tinta: id, camera: CARTA, w: 960, h: 600 }, 440);
}
await fotografar(
    'tributo-senna-grande',
    { modelo: 'mcl40', tinta: 'tributo-senna', camera: INTEIRO, w: 1600, h: 800 },
    1400,
);
for (const [nome, sigla] of [
    ['padrao', 'p'],
    ['fosco', 'f'],
    ['acetinado', 'a'],
    ['metalico', 'm'],
    ['cromado', 'c'],
    ['iridescente', 'i'],
]) {
    const tinta = `sua.c4121c.111114.101014.x.${sigla}.x.ffffff`;
    await fotografar(
        `acabamento-${nome}`,
        { modelo: 'rb22', tinta, camera: CARTA, w: 960, h: 600 },
        440,
    );
}

for (const [nome, sigla] of [
    ['nenhum', 'x'],
    ['listras', 'li'],
    ['faixa', 'fa'],
    ['xadrez', 'xa'],
    ['estrelas', 'es'],
    ['ondas', 'on'],
    ['hexagonos', 'hx'],
    ['estilhacos', 'ei'],
    ['circuito', 'ci'],
]) {
    const tinta = `sua.c4121c.111114.101014.x.p.${sigla}.ffffff`;
    await fotografar(
        `desenho-${nome}`,
        { modelo: 'rb22', tinta, camera: CARTA, w: 960, h: 600 },
        440,
    );
}

// As peças do kart, cada uma de onde ela aparece melhor.
const DO_KART = {
    bico: { pos: [3.2, 1.35, 1.7], alvo: [0.72, 0.17, 0.02], fov: 17 },
    traseira: { pos: [-3.1, 1.5, 1.7], alvo: [-0.74, 0.36, 0.05], fov: 17.5 },
    volante: { pos: [-0.75, 1.15, 0.12], alvo: [0.22, 0.49, 0], fov: 18 },
    rodas: { pos: [-0.35, 0.3, 2.6], alvo: [-0.5, 0.145, 0.6], fov: 7.5 },
};
for (const { id, opcoes } of KITS['kart-padrao']) {
    for (const opcao of opcoes) {
        await fotografar(
            `kart-${id}-${opcao}`,
            {
                modelo: 'kart',
                tinta: 'sua.c4121c.f2f2ee.101014.x.p.x.ffffff',
                kit: { veiculo: 'kart-padrao', texto: `${id}-${opcao}` },
                camera: DO_KART[id],
                w: 960,
                h: 480,
            },
            440,
        );
    }
}

for (const capacete of await pagina.evaluate(() => window.capacetes)) {
    await fotografar(
        `capacete-${capacete}`,
        {
            capacete,
            camera: { pos: [1.05, 0.32, 1.15], alvo: [0.01, 0, 0], fov: 12.5 },
            w: 960,
            h: 720,
        },
        320,
    );
}

if ('capacetes-de-cima'.startsWith(comeco)) {
    const folha = { colunas: 8, lado: 128, metros: 0.36 };
    const png = await pagina.evaluate((p) => window.tirarDeCima(p), folha);
    await sharp(Buffer.from(png.split(',')[1], 'base64'))
        .resize({ width: folha.colunas * 64 })
        .webp({ quality: 80, alphaQuality: 90 })
        .toFile(join(pasta, 'capacetes-de-cima.webp'));
    const nomes = await pagina.evaluate(() => window.capacetes);
    writeFileSync(
        join(raiz, 'src/features/garagem/piloto/capacetes-de-cima.json'),
        `${JSON.stringify({ colunas: folha.colunas, lado: 64, metros: folha.metros, nomes }, null, 2)}\n`,
    );
}

if ('piloto-de-kart-de-cima'.startsWith(comeco)) {
    const png = await pagina.evaluate(() => window.tirarPilotoDeKart(1.2));
    await sharp(Buffer.from(png.split(',')[1], 'base64'))
        .resize({ width: 256 })
        .webp({ quality: 80, alphaQuality: 90 })
        .toFile(join(pasta, 'piloto-de-kart-de-cima.webp'));
}

await navegador.close();
await servidor.close();
