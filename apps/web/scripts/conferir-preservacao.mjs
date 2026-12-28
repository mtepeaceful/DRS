/* global window, document, DBG */
/**
 * Conferência de preservação da corrida 3D: prova que uma mudança de visual não mexeu no
 * que não podia. Abre a página compilada, tira a "impressão digital" de cada área e
 * compara com a de referência (gravada antes da mudança).
 *
 *   tracado    pista, linha ideal, relevo, largura, muros, zebras e brita (24 circuitos)
 *   pit        paradas, planos e o caminho no pit lane (24 circuitos)
 *   mecanicas  posição, rumo, km/h e ordem dos carros quadro a quadro, mais o painel
 *   box        a parada: onde o carro está, quando para e sai, e quando o minigame aparece
 *   box-visual equipe, rodas, câmera e altura no macaco: muda quando se mexe no visual do pit
 *   oficina    peças, cores, acabamento e texturas de cada carro e das pinturas do jogador
 *   troca      abre uma pista atrás da outra e confere que cada uma solta a placa de vídeo
 *
 * Rodar de apps/web:
 *   npx vite build --outDir /tmp/dist
 *   node scripts/conferir-preservacao.mjs --dist /tmp/dist --gravar referencia.json
 *   (faça a mudança e compile de novo)
 *   node scripts/conferir-preservacao.mjs --dist /tmp/dist --contra referencia.json
 *
 * Opções: --areas tracado,pit   --pistas spa,monaco   --sorte 2 (outra semente para o
 * Math.random das partículas: o resultado tem de ser o mesmo)   --fotos pasta (com
 * --contra-fotos pasta compara os prints ponto a ponto: só para mudança sem efeito visual).
 * --areas nenhuma roda só as fotos; --juntas N muda quantas páginas rodam ao mesmo tempo.
 * CHROMIUM=/caminho usa um navegador já instalado no lugar do baixado pelo Playwright.
 * Sai com código 1 se algo mudou ou se a página deu erro.
 */
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { availableParallelism } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const opcoes = {};
for (let k = 2; k < process.argv.length; k += 2)
    opcoes[process.argv[k].replace(/^--/, '')] = process.argv[k + 1];
const DIST = resolve(opcoes.dist ?? 'dist');
// box-visual fica de fora do padrão: serve a quem mexe em outra coisa que não o pit stop.
const AREAS = (opcoes.areas ?? 'tracado,pit,mecanicas,box,oficina,troca').split(',');
const SORTE = Number(opcoes.sorte ?? 1);
if (!existsSync(join(DIST, 'primeira-pessoa.html')))
    throw new Error(`Sem site compilado em ${DIST}: rode "npx vite build --outDir ${DIST}".`);

const PISTAS = (
    opcoes.pistas ??
    'albert_park,americas,bahrain,baku,catalunya,hungaroring,interlagos,jeddah,losail,madring,' +
        'marina_bay,miami,monaco,monza,red_bull_ring,rodriguez,shanghai,silverstone,spa,suzuka,' +
        'vegas,villeneuve,yas_marina,zandvoort'
).split(',');
/** Corridas acompanhadas quadro a quadro: floresta com relevo, rua, noite e chuva. */
const CORRIDAS = [
    { nome: 'spa', url: 'pista=spa' },
    { nome: 'spa-chuva', url: 'pista=spa&chuva=1' },
    { nome: 'monaco', url: 'pista=monaco' },
    { nome: 'vegas', url: 'pista=vegas' },
    { nome: 'classificacao', url: 'pista=interlagos&modo=classificacao' },
];
/** Carros da oficina: as 11 equipes no grid, e o seu com pintura especial e com a sua. */
const CARROS = [
    { nome: 'grid', url: 'equipe=mclaren' },
    { nome: 'especial', url: 'equipe=mclaren&pintura=mclaren-silverstone-2026' },
    { nome: 'sua', url: 'equipe=mclaren&pintura=sua.1155cc.ffdd00.111114.ffffff.c.li.ffffff' },
    { nome: 'sua-fosca', url: 'equipe=ferrari&pintura=sua.0a7a3c.f2f2f2.222222.x.f.x.ffffff' },
];
const FOTOS = [
    { nome: 'spa', url: 'pista=spa&nivel=alto&volta=2' },
    { nome: 'spa-chuva', url: 'pista=spa&nivel=alto&volta=2&chuva=1' },
    {
        nome: 'spa-muda',
        url: 'pista=spa&nivel=alto&volta=2&clima=muda&tempestadeEm=0',
        passos: 300,
    },
    { nome: 'monaco', url: 'pista=monaco&nivel=medio' },
    { nome: 'vegas', url: 'pista=vegas&nivel=alto' },
    { nome: 'bahrain', url: 'pista=bahrain&nivel=leve' },
];

const TIPOS = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.svg': 'image/svg+xml',
    '.webp': 'image/webp',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.wasm': 'application/wasm',
};
const servidor = createServer((pedido, resposta) => {
    if (pedido.url === '/troca') {
        resposta.writeHead(200, { 'content-type': TIPOS['.html'] }).end('<!doctype html><body>');
        return;
    }
    const arquivo = join(DIST, decodeURIComponent(new URL(pedido.url, 'http://x').pathname));
    if (!arquivo.startsWith(DIST + sep) || !existsSync(arquivo) || !statSync(arquivo).isFile()) {
        resposta.writeHead(404).end();
        return;
    }
    resposta.writeHead(200, {
        'content-type': TIPOS[extname(arquivo)] ?? 'application/octet-stream',
    });
    resposta.end(readFileSync(arquivo));
});
await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
const BASE = `http://127.0.0.1:${servidor.address().port}/primeira-pessoa.html`;

const navegador = await chromium.launch({
    ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}),
    args: [
        '--use-gl=angle',
        '--use-angle=swiftshader',
        '--enable-unsafe-swiftshader',
        '--ignore-gpu-blocklist',
    ],
});
const erros = [];

/** Tudo o que roda dentro da página: sorteio fixo e as contas da impressão digital. */
function preparar(sorte) {
    let s = sorte * 7919 + 1;
    Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647;
    // Montar a página gasta sorteios (cada objeto do three gasta alguns): a foto recomeça
    // daqui, senão criar um objeto a mais já mudaria o lugar de cada sopro de spray.
    window.recomecarSorteio = () => (s = sorte * 7919 + 1);
    window.IMPRESSAO = {
        /** FNV-1a dos números arredondados (1/1000) ou dos textos. */
        resumo(valores) {
            let h = 2166136261;
            let n = 0;
            const por = (v) => {
                h = Math.imul(h ^ (v & 0xffff), 16777619);
                h = Math.imul(h ^ (v >>> 16), 16777619);
            };
            const andar = (v) => {
                n += 1;
                if (typeof v === 'number')
                    por(Number.isFinite(v) ? Math.round(v * 1000) | 0 : 0x7fffffff);
                else if (typeof v === 'string') for (const c of v) por(c.charCodeAt(0));
                else if (v === null || v === undefined || typeof v === 'boolean') por(v ? 1 : 2);
                else if (ArrayBuffer.isView(v) || Array.isArray(v)) for (const x of v) andar(x);
                else
                    for (const k of Object.keys(v).sort()) {
                        andar(k);
                        andar(v[k]);
                    }
            };
            andar(valores);
            return `${(h >>> 0).toString(16).padStart(8, '0')}:${n}`;
        },
        semDesenhar() {
            if (window.desenhos) return;
            window.desenhos = [DBG.renderer.render, DBG.compositor.render];
            // Só a cena da corrida: os desenhos pequenos (mistura dos reflexos) mudam poucas
            // vezes e fazem falta na foto que vem depois.
            const [desenhar] = window.desenhos;
            DBG.renderer.render = function (cena, ...resto) {
                if (cena !== DBG.cena) desenhar.call(this, cena, ...resto);
            };
            DBG.compositor.render = () => {};
        },
        desenhar() {
            [DBG.renderer.render, DBG.compositor.render] = window.desenhos;
            window.desenhos = undefined;
        },
        pose: (o) => [...o.position.toArray(), ...o.quaternion.toArray()],
    };
}

async function abrir(url, { pronto = true, tamanho = { width: 320, height: 180 } } = {}) {
    const pagina = await navegador.newPage({ viewport: tamanho });
    pagina.setDefaultTimeout(300_000);
    pagina.on('pageerror', (e) => erros.push(`${url}: ${e.message}`));
    pagina.on('console', (m) => {
        if (m.type() === 'error') erros.push(`${url}: ${m.text()}`);
    });
    await pagina.addInitScript(preparar, SORTE);
    await pagina.goto(`${BASE}?gravar=1&semente=7&${url}`);
    await pagina.waitForFunction(
        (p) => window.DBG && (!p || document.body.dataset.pronto === '1'),
        pronto,
    );
    return pagina;
}

const impressao = {};
const guardar = (area, nome, valor) => ((impressao[area] ??= {})[nome] = valor);
const emOrdem = (o) =>
    typeof o === 'object'
        ? Object.fromEntries(
              Object.keys(o)
                  .sort()
                  .map((k) => [k, emOrdem(o[k])]),
          )
        : o;
const relogio = Date.now();
/** Cada conferência é uma página à parte: rodam várias ao mesmo tempo. */
const tarefas = [];
const contar = (texto) => console.log(`${((Date.now() - relogio) / 1000).toFixed(0)}s  ${texto}`);

if (AREAS.includes('tracado') || AREAS.includes('pit')) {
    for (const pista of PISTAS)
        tarefas.push(async () => {
            const pagina = await abrir(`pista=${pista}&nivel=leve`, { pronto: false });
            const r = await pagina.evaluate(() => {
                const D = DBG;
                const { resumo } = window.IMPRESSAO;
                const amostras = Array.from({ length: 400 }, (_, k) => (k / 400) * D.COMPRIMENTO);
                const lados = (t) => [t[1], t[-1]];
                const pit = [];
                D.PARADAS.forEach((lista, k) =>
                    lista.forEach((parada) => {
                        const plano = D.planoDe(k, parada);
                        pit.push(plano);
                        for (let t = plano.entrada; t < plano.saida; t += 1) {
                            const onde = D.ondeNoPit3D(plano, t);
                            pit.push(onde, D.noPitLane(onde.x, plano.box, 0));
                        }
                    }),
                );
                const i = Array.from({ length: D.N }, (_, k) => k);
                return {
                    tracado: {
                        linhaDoMeio: resumo([D.N, D.PASSO, D.COMPRIMENTO, D.X, D.Z]),
                        linhaIdeal: resumo([D.LINHA_LISA, D.LXs, D.LZs, D.curvaLisa]),
                        relevo: resumo([D.ALTURA, amostras.map(D.alturaEm)]),
                        chao: resumo(amostras.map((s, k) => D.CHAO.H(D.X[k] + 30, D.Z[k] - 30))),
                        largura: resumo(D.MEIA_EM),
                        muros: resumo([lados(D.MURO), lados(D.TEM_MURO), lados(D.ATE)]),
                        bordas: resumo([lados(D.ZEBRA), lados(D.BRITA)]),
                        velocidade: resumo(amostras.map(D.kmhEm)),
                    },
                    pit: {
                        faixa: resumo([
                            D.LANE,
                            D.PIT_DE,
                            D.PIT_ATE,
                            i.map(D.pitDist),
                            i.map(D.pitFora),
                            i.map(D.pitSeparado),
                        ]),
                        paradas: resumo(pit),
                    },
                };
            });
            if (AREAS.includes('tracado')) guardar('tracado', pista, r.tracado);
            if (AREAS.includes('pit')) guardar('pit', pista, r.pit);
            await pagina.close();
            contar(`traçado e pit: ${pista}`);
        });
}

if (AREAS.includes('mecanicas'))
    for (const { nome, url } of CORRIDAS)
        tarefas.push(async () => {
            const pagina = await abrir(`${url}&nivel=medio&volta=1&t=-0.02`);
            guardar(
                'mecanicas',
                nome,
                await pagina.evaluate(() => {
                    const D = DBG;
                    const { resumo, semDesenhar, pose } = window.IMPRESSAO;
                    semDesenhar();
                    const carros = [];
                    const painel = [];
                    const camera = [];
                    // 40 s de corrida, medindo a cada meio segundo (largada, curvas e disputas).
                    for (let k = 0; k < 1200; k += 1) {
                        window.passo();
                        if (k % 15) continue;
                        for (const c of [D.eu, ...D.outros])
                            carros.push(
                                c.k,
                                pose(c.raiz),
                                c.kmh,
                                c.esterco,
                                c.raiz.visible,
                                c.noPit,
                            );
                        for (const id of [
                            'kmh',
                            'rpm',
                            'marcha',
                            'pos',
                            'volta',
                            'ers',
                            'asa',
                            'lim',
                        ])
                            painel.push(document.getElementById(id).textContent);
                        camera.push(pose(D.camera), D.camera.fov);
                    }
                    return {
                        voltas: resumo(D.VOLTAS),
                        carros: resumo(carros),
                        painel: resumo(painel),
                        camera: resumo(camera),
                    };
                }),
            );
            await pagina.close();
            contar(`mecânicas: ${nome}`);
        });

if (AREAS.includes('box') || AREAS.includes('box-visual'))
    for (const pista of ['spa', 'red_bull_ring', 'monaco'])
        tarefas.push(async () => {
            const pagina = await abrir(`pista=${pista}&nivel=medio&box=1&antes=3`);
            const { box, visual } = await pagina.evaluate(() => {
                const D = DBG;
                const { resumo, semDesenhar, pose } = window.IMPRESSAO;
                semDesenhar();
                const parada = D.PARADAS[D.eu.k][0];
                const equipe = () => D.cena.getObjectByName('equipe-do-box');
                const box = { carro: [], minigame: [] };
                const visual = { altura: [], rodas: [], equipe: [], camera: [] };
                const frente = new D.THREE.Vector3();
                let vista = 0;
                const quadros = Math.ceil((parada.plano.saida - D.relogio + 4) * 30);
                for (let k = 0; k < quadros; k += 1) {
                    window.passo();
                    if (k % 5) continue;
                    const { raiz, kmh, noPit } = D.eu;
                    frente.set(1, 0, 0).applyQuaternion(raiz.quaternion);
                    const { x, y, z } = raiz.position;
                    box.carro.push(x, z, Math.atan2(-frente.z, frente.x), kmh, noPit);
                    // Andando, a pose inteira: o macaco só pode mexer no carro parado.
                    if (kmh > 1) box.carro.push(pose(raiz));
                    box.minigame.push(document.getElementById('pitpop').hidden);
                    visual.altura.push(y);
                    visual.rodas.push(D.eu.rodas.map((o) => o.visible));
                    const g = equipe();
                    if (g?.visible) vista += 1;
                    visual.equipe.push(g ? [g.visible, pose(g)] : 0);
                    if (g?.visible) g.traverse((o) => visual.equipe.push(o.visible, pose(o)));
                    visual.camera.push(pose(D.camera));
                }
                // A equipe tem de aparecer: sem isto a conferência passaria sem ver a parada.
                if (D.pit && !vista) throw new Error('a equipe do box não apareceu');
                const resumir = (r) =>
                    Object.fromEntries(Object.entries(r).map(([k, v]) => [k, resumo(v)]));
                return { box: resumir(box), visual: resumir(visual) };
            });
            if (AREAS.includes('box')) guardar('box', pista, box);
            if (AREAS.includes('box-visual')) guardar('box-visual', pista, visual);
            await pagina.close();
            contar(`box: ${pista}`);
        });

if (AREAS.includes('oficina'))
    for (const { nome, url } of CARROS)
        tarefas.push(async () => {
            const pagina = await abrir(`pista=monza&nivel=medio&${url}`);
            guardar(
                'oficina',
                nome,
                await pagina.evaluate(() => {
                    const D = DBG;
                    const { resumo } = window.IMPRESSAO;
                    const tela = document.createElement('canvas');
                    tela.width = tela.height = 32;
                    const g = tela.getContext('2d', { willReadFrequently: true });
                    const vistas = new Map();
                    const daTextura = (t) => {
                        if (!t) return null;
                        if (!vistas.has(t)) {
                            const m = t.image;
                            let pontos = m?.data ?? t.mipmaps?.[0]?.data ?? 'sem-imagem';
                            if (m && !m.data && m.width) {
                                g.clearRect(0, 0, 32, 32);
                                g.drawImage(m, 0, 0, 32, 32);
                                pontos = g.getImageData(0, 0, 32, 32).data;
                            }
                            vistas.set(t, [
                                m?.width,
                                m?.height,
                                resumo(pontos),
                                t.repeat.toArray(),
                            ]);
                        }
                        return vistas.get(t);
                    };
                    // A pintura da garagem entra pelo shader (tinta.ts): vale o código que ela
                    // injeta e cada valor que manda (cores, desenho, acabamento).
                    const doShader = (m) => {
                        if (!Object.hasOwn(m, 'onBeforeCompile')) return null;
                        const { vertexShader, fragmentShader } = D.THREE.ShaderLib.physical;
                        const s = { uniforms: {}, vertexShader, fragmentShader };
                        m.onBeforeCompile(s, D.renderer);
                        const valor = (v) =>
                            v?.isTexture
                                ? daTextura(v)
                                : v?.isColor
                                  ? v.getHexString()
                                  : Array.isArray(v)
                                    ? v.map(valor)
                                    : typeof v === 'object'
                                      ? null
                                      : v;
                        return [
                            s.vertexShader,
                            s.fragmentShader,
                            Object.keys(s.uniforms)
                                .sort()
                                .map((k) => [k, valor(s.uniforms[k].value)]),
                        ];
                    };
                    const doMaterial = (m) => [
                        m.name,
                        m.userData.tinta,
                        doShader(m),
                        m.color?.getHexString(),
                        m.metalness,
                        m.roughness,
                        m.clearcoat,
                        m.iridescence,
                        m.opacity,
                        ...['map', 'normalMap', 'roughnessMap', 'metalnessMap'].map((c) =>
                            daTextura(m[c]),
                        ),
                    ];
                    const saida = {};
                    for (const c of [D.eu, ...D.outros]) {
                        const pecas = [];
                        let malhas = 0;
                        c.raiz.traverse((o) => {
                            // Só as peças do modelo (têm nome no arquivo ou no material): o que os
                            // efeitos penduram no carro (halo, borrão, brasa) pode mudar.
                            if (!o.isMesh) return;
                            const lista = [o.material].flat();
                            if (!o.name && !lista.some((m) => m.name)) return;
                            malhas += 1;
                            pecas.push(
                                o.name,
                                o.visible,
                                o.geometry.attributes.position.count,
                                lista.map(doMaterial),
                            );
                        });
                        const chave = c === D.eu ? `seu:${c.modelo}` : c.modelo;
                        if (chave in saida) continue;
                        saida[chave] = `${malhas} peças ${resumo(pecas)}`;
                    }
                    return saida;
                }),
            );
            await pagina.close();
            contar(`oficina: ${nome}`);
        });

if (AREAS.includes('troca'))
    tarefas.push(async () => {
        const pagina = await navegador.newPage({ viewport: { width: 320, height: 180 } });
        pagina.setDefaultTimeout(300_000);
        pagina.on('pageerror', (e) => erros.push(`troca: ${e.message}`));
        await pagina.goto(new URL('/troca', BASE).href);
        // A última sai no meio do carregamento: o que chegar depois não pode dar erro.
        for (const [pista, esperar] of [
            ['spa', true],
            ['monaco', true],
            ['vegas', true],
            ['suzuka', false],
        ]) {
            const r = await pagina.evaluate(
                async ({ pista, esperar }) => {
                    const quadro = document.createElement('iframe');
                    quadro.style.cssText = 'width:320px;height:180px;border:0';
                    quadro.src = `/primeira-pessoa.html?nivel=alto&semente=7&pista=${pista}`;
                    document.body.append(quadro);
                    const pronto = () => {
                        const w = quadro.contentWindow;
                        return w.DBG && (!esperar || w.document.body.dataset.pronto === '1');
                    };
                    while (!pronto()) await new Promise((ok) => setTimeout(ok, 50));
                    if (esperar) await new Promise((ok) => setTimeout(ok, 1500));
                    const { renderer, visual, cena } = quadro.contentWindow.DBG;
                    const antes = { ...renderer.info.memory };
                    quadro.remove();
                    await new Promise((ok) => setTimeout(ok, 300));
                    return {
                        antes,
                        depois: { ...renderer.info.memory },
                        limpo: visual?.limpo === true,
                        naCena: cena.children.length,
                        contextoSolto: renderer.getContext().isContextLost(),
                    };
                },
                { pista, esperar },
            );
            const sobrou = r.depois.geometries + r.depois.textures + r.naCena;
            const bom = r.limpo && r.contextoSolto && sobrou === 0;
            if (!bom) erros.push(`troca: ${pista} não soltou tudo ${JSON.stringify(r)}`);
            contar(
                `troca: ${pista} tinha ${r.antes.geometries} malhas e ${r.antes.textures} ` +
                    `texturas; sobraram ${r.depois.geometries} e ${r.depois.textures}`,
            );
        }
        await pagina.close();
    });

let diferentes = 0;
if (opcoes.fotos) {
    mkdirSync(opcoes.fotos, { recursive: true });
    for (const { nome, url, passos = 12 } of FOTOS)
        tarefas.push(async () => {
            const pagina = await abrir(`${url}&camera=chase`, {
                tamanho: { width: 640, height: 360 },
            });
            const dados = await pagina.evaluate((n) => {
                window.recomecarSorteio();
                window.IMPRESSAO.semDesenhar();
                for (let k = 0; k < n; k += 1) window.passo();
                window.IMPRESSAO.desenhar();
                window.passo();
                return DBG.renderer.domElement.toDataURL('image/png');
            }, passos);
            const png = Buffer.from(dados.split(',')[1], 'base64');
            writeFileSync(join(opcoes.fotos, `${nome}.png`), png);
            await pagina.close();
            let nota = '';
            if (opcoes['contra-fotos']) {
                const antes = join(opcoes['contra-fotos'], `${nome}.png`);
                const [a, b] = await Promise.all(
                    [antes, png].map((x) => sharp(x).removeAlpha().raw().toBuffer()),
                );
                let pontos = 0;
                for (let k = 0; k < b.length; k += 1) if (Math.abs(a[k] - b[k]) > 1) pontos += 1;
                // O mesmo build contra ele mesmo já varia em até 8 valores, por arredondamento.
                const mudou = a.length !== b.length || pontos > 30;
                if (mudou) diferentes += 1;
                nota = ` ${mudou ? 'DIFERENTE' : 'igual'} (${pontos} valores de ${b.length})`;
            }
            contar(`foto: ${nome}${nota}`);
        });
}
await Promise.all(
    Array.from(
        { length: Number(opcoes.juntas ?? Math.max(1, availableParallelism() - 1)) },
        async () => {
            for (let t = tarefas.shift(); t; t = tarefas.shift()) await t();
        },
    ),
);
await navegador.close();
servidor.close();

if (opcoes.gravar) {
    writeFileSync(opcoes.gravar, `${JSON.stringify(emOrdem(impressao), null, 2)}\n`);
    console.log(`Referência gravada em ${opcoes.gravar}`);
}
if (opcoes.contra) {
    const referencia = JSON.parse(readFileSync(opcoes.contra, 'utf8'));
    let iguais = 0;
    for (const [area, itens] of Object.entries(impressao))
        for (const [nome, valores] of Object.entries(itens))
            for (const [chave, valor] of Object.entries(valores)) {
                const antes = referencia[area]?.[nome]?.[chave];
                if (antes === valor) iguais += 1;
                else {
                    diferentes += 1;
                    console.log(`MUDOU  ${area} / ${nome} / ${chave}: ${antes} -> ${valor}`);
                }
            }
    console.log(`${iguais} conferências iguais, ${diferentes} diferentes.`);
}
for (const e of new Set(erros)) console.log(`ERRO NA PÁGINA  ${e}`);
process.exit(diferentes || erros.length ? 1 : 0);
