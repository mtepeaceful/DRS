/**
 * Transforma os carros históricos baixados do Sketchfab (CC BY 4.0) nos
 * arquivos que preparar-modelos.mjs espera: frente para +x, em metros, pneus
 * no chão, um nó por roda (com o eixo), o volante separado, a carroceria numa
 * malha só e os materiais com os nomes MAT_* (src/features/garagem/papeis.ts).
 *
 * As marcas de cigarro saem da pintura aqui: cada uma é coberta com a cor (ou
 * a faixa) que está em volta dela. As outras marcas ficam.
 *
 * Uso, de apps/web:
 *   node scripts/importar-lendarios.mjs <pasta com lotus98t.glb, fw16.glb e mp45.glb>
 *   pnpm preparar-modelos
 */
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { Document, Logger, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, simplify, weld } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';

const PASTA = resolve(import.meta.dirname, '../public/modelos');
const origem = process.argv[2];
if (!origem) throw new Error('Diga a pasta com os arquivos .glb originais.');

await MeshoptSimplifier.ready;
const io = new NodeIO()
    .setLogger(new Logger(Logger.Verbosity.ERROR))
    .registerExtensions(ALL_EXTENSIONS);

const RODAS = ['rodaFE', 'rodaFD', 'rodaTE', 'rodaTD'];
/** [x, z] do mundo do arquivo → a roda (frente para +z, y para cima). */
const rodaEm = (x, z) => `roda${z > 0 ? 'F' : 'T'}${x < 0 ? 'E' : 'D'}`;

/**
 * Cada carro: para onde vai cada pedaço (null = fica fora) e o que cobrir na pintura.
 * As medidas dos pedaços soltos de roda: r = distância ao eixo, x = distância ao
 * meio do carro, na escala do arquivo.
 */
const CARROS = {
    // O arquivo traz dois carros lado a lado: o completo está em x < 0.
    lotus98t: {
        entreEixos: 2.72,
        frente: 1.4,
        meio: -1.5,
        cubos: { F: [0.33, 1.3775], T: [0.332, -1.3773] },
        destino({ no, x }) {
            if (x > 0 || /LIGHTS_LADX\.001/.test(no)) return null;
            const roda = /_(WHEEL|TIRE|DISC)_([LR])([FR])_/.exec(no);
            if (roda) return `roda${roda[3] === 'F' ? 'F' : 'T'}${roda[2] === 'L' ? 'D' : 'E'}`;
            return /STEERINGWHEEL/.test(no) ? 'volante' : 'carroceria';
        },
        materiais: {
            LOTUS_98T_PAINT: 'MAT_BODY_PRIMARY',
            LOTUS_98T_CARBON: 'MAT_TRIM',
            LOTUS_98T_TIRE: 'MAT_TIRE',
            LOTUS_98T_TREAD: 'MAT_TIRE_TREAD',
            LOTUS_98T_RIM: 'MAT_RIM',
            LOTUS_98T_SWHEEL: 'steer_centro',
            LOTUS_98T_SW_ALCANTARA: 'steer_aro',
        },
        texturas: {
            LOTUS_98T_PAINT: {
                // O relevo dela é só um grão, que na luz do estúdio vira mancha.
                semRelevo: true,
                ampliar: true,
                cobrir: [
                    [[300, 500], 'M248 472H282.3V777H248Z M477.5 472H514V777H477.5Z'],
                    [[300, 500], 'M126 528H199V601H126Z M559 528H633V601H559Z'],
                    [[300, 500], 'M134 646H168V718H134Z M588 646H624V718H588Z'],
                ],
                copiar: [{ caixa: [766, 346, 1010, 385], de: [0, -50] }],
            },
            LOTUS_98T_COCKPIT: {
                copiar: [{ caixa: [368, 558, 543, 711], de: [-52, 0] }],
            },
        },
        creditos: [
            '"Lotus 98T" por Tiaan.Pretorius (https://sketchfab.com/Tiaan.Pretorius)',
            'https://sketchfab.com/3d-models/lotus-98t-f46eed62ec6f4027b358330ed8edb798',
        ],
    },
    // O piloto do arquivo fica fora: os carros da garagem são mostrados vazios.
    fw16: {
        entreEixos: 2.92,
        frente: 1.45,
        meio: 0,
        cubos: { F: [0.3645, 1.4], T: [0.3645, -1.8715] },
        destino({ no, material, x, z }) {
            if (/^Senna_/.test(material)) return null;
            if (/_Wheel_/.test(material)) return rodaEm(x, z);
            return no === 'Object_31' ? 'volante' : 'carroceria';
        },
        ehPneu: ({ r, maior }) => maior > 0.3 && r > 0.19,
        materiais: {
            Williams_FW16_Body_PBS_SG: 'MAT_BODY_PRIMARY',
            Williams_FW16_Suspension_PBS_SG: 'suspensao',
        },
        texturas: {
            Williams_FW16_Body_PBS_SG: {
                cobrir: [
                    // Asas: flap, base, aleta da traseira e aletas da dianteira.
                    ['#ffffff', 'M1690 76H1976V132H1690Z M1690 163H1976V221H1690Z'],
                    [[2000, 235], 'M1686 222H1982V246H1686Z'],
                    ['#000000', 'M1330 66H1645V138H1330Z'],
                    ['#ffffff', 'M889 366H1037V395H889Z M1119 366H1269V395H1119Z'],
                    ['#000000', 'M886 585H959V633H886Z M1198 585H1271V633H1198Z'],
                    // Laterais.
                    [[600, 1500], 'M318 1528H540V1580H311Z M1026 1528H1254L1262 1580H1026Z'],
                    // Bico, na frente do cockpit.
                    [
                        '#ffffff',
                        'M1683 842L1700 837.5L1716 836L1733 837.5L1750 842L1752 847L1764 853L1776 854.5L1782 880V926H1750L1738 919H1695L1683 926H1651V880L1656 853L1668 852L1681 846Z',
                    ],
                    // Tampa do motor: o nome e o brasão, que cobria as faixas.
                    ['#ffffff', 'M838 1883.7H845V1902H838Z M855.5 1938H860V1952H855.5Z'],
                    ...[
                        [
                            '#ffffff',
                            'M536 1883.7H730V1904.5L716 1905.5L690 1906.8L654 1908.6L619 1910.6L600 1911.5L570 1912.5L536 1914Z',
                        ],
                        ['#ffffff', 'M616 1912H725V1940H716V1974H616Z'],
                        [[600, 1920], 'M616 1911.5H725V1914C690 1915.8 651 1916.6 616 1924.3Z'],
                        [
                            '#9c8843',
                            'M616 1928C651 1920.6 690 1918 725 1916.4V1920C690 1921.8 651 1921 616 1935Z',
                        ],
                        [
                            '#ff0000',
                            'M616 1938C651 1922.3 690 1923.8 725 1922V1925.2C690 1927 651 1924.5 616 1942Z',
                        ],
                    ].flatMap(([cor, caminho]) => [
                        [cor, caminho],
                        [cor, caminho, 1574],
                    ]),
                ],
            },
        },
        creditos: [
            '"Williams FW16 + Ayrton Senna" por GRIP420 (https://sketchfab.com/GRIP420)',
            'https://sketchfab.com/3d-models/williams-fw16-ayrton-senna-ba86f97de7184b6b836458815897156f',
        ],
    },
    mp45: {
        entreEixos: 2.896,
        frente: 1.4,
        meio: 0,
        cubos: { F: [0.4705, 2.0555], T: [0.51, -2.749] },
        destino({ no, x, z }) {
            if (/Object_(10|27)$/.test(no)) return Math.abs(x) > 0.95 ? rodaEm(x, z) : 'carroceria';
            return no === 'Object_23' ? 'volante' : 'carroceria';
        },
        ehPneu: ({ maior }) => maior > 0.5,
        materiais: {
            body_mat: 'MAT_BODY_PRIMARY',
            bottom_details_mat: 'assoalho',
            wheels_mat: 'suspensao',
            interior_mat: 'cockpit',
            glass_details_mat: 'vidro',
        },
        texturas: {
            body_mat: {
                ampliar: true,
                cobrir: [
                    [
                        [460, 100],
                        [
                            // Tampa do motor.
                            'M380 15L414 14L419 40L435 70L443 148L400 156Z M505 15L547 21L524 156L490 153L487 88Z',
                            'M556 10L592 15L588 44L555 38Z',
                            // Lados do cockpit.
                            'M329 337L362 335L372 419L345 421Z M554 341L580 345L566 428L541 424V372Z',
                            'M531 423L563 430L556 458L524 449Z',
                            // Bico e asa traseira.
                            'M33 424H62L66 505L44 507L42 470Z M834 588H873V706H834Z',
                            // Sobras de letras na borda das peças.
                            'M448 668H460V675.5H448Z M473 670H492V676H473Z M214 622H227.5V639.5H214Z',
                            'M626 379H724V383.4H626Z M418.5 725.5H430.5V740.5H418.5Z M27 538H34.5V588H27Z M9.5 270H13.5V278H9.5Z',
                            'M18 893H26L28 925L27 960H20L19 925Z',
                        ].join(' '),
                    ],
                ],
            },
        },
        creditos: [
            '"McLaren MP4/5 || Formula 1" por dark_igorek (https://sketchfab.com/dark_igorek)',
            'https://sketchfab.com/3d-models/mclaren-mp45-formula-1-3059d4532ecd48ca8da41e1cac971f22',
        ],
    },
};

const semSufixo = (nome) => nome.replace(/\.\d+$/, '');

// ---------- pintura ----------

const hex = (rgb) => `#${rgb.map((v) => v.toString(16).padStart(2, '0')).join('')}`;

/** Copia um pedaço da textura para cima de outro. Em ordem: um passo curto vira repetição. */
function copiarPedaco({ data, info }, { caixa: [x0, y0, x1, y1], de: [dx, dy] }) {
    for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
            for (let c = 0; c < info.channels; c++) {
                data[(y * info.width + x) * info.channels + c] =
                    data[((y + dy) * info.width + x + dx) * info.channels + c];
            }
        }
    }
}

/**
 * Dobra o tamanho sem borrar os logos: na borda entre duas cores, a passagem de
 * uma para a outra é apertada. Onde não há borda (trama, sujeira) nada muda.
 */
async function ampliar(imagem) {
    const { data, info } = await sharp(imagem)
        .removeAlpha()
        .resize({ width: 2048, kernel: 'lanczos3' })
        .raw()
        .toBuffer({ resolveWithObject: true });
    const { width: L, height: A, channels: C } = info;
    const saida = Buffer.from(data);
    const RAIO = 3;
    const luz = new Float32Array(L * A);
    for (let i = 0; i < luz.length; i++) {
        luz[i] = data[i * C] * 0.3 + data[i * C + 1] * 0.6 + data[i * C + 2] * 0.1;
    }
    for (let y = RAIO; y < A - RAIO; y++) {
        for (let x = RAIO; x < L - RAIO; x++) {
            let menor = y * L + x;
            let maior = menor;
            const i = menor;
            for (let dy = -RAIO; dy <= RAIO; dy++) {
                for (let dx = -RAIO; dx <= RAIO; dx++) {
                    const j = i + dy * L + dx;
                    if (luz[j] < luz[menor]) menor = j;
                    if (luz[j] > luz[maior]) maior = j;
                }
            }
            const altura = luz[maior] - luz[menor];
            if (altura < 40) continue;
            const t = (luz[i] - luz[menor]) / altura;
            const apertado = Math.min(1, Math.max(0, (t - 0.5) * 2.4 + 0.5));
            for (let c = 0; c < C; c++) {
                const [a, b] = [data[menor * C + c], data[maior * C + c]];
                saida[i * C + c] = Math.round(a + (b - a) * apertado);
            }
        }
    }
    return sharp(saida, { raw: { width: L, height: A, channels: C } })
        .png()
        .toBuffer();
}

async function limparPintura(imagem, { cobrir = [], copiar = [], ampliar: dobrar }) {
    const crua = await sharp(imagem).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const { data, info } = crua;
    for (const pedaco of copiar) copiarPedaco(crua, pedaco);
    const corEm = ([x, y]) => {
        const i = (y * info.width + x) * info.channels;
        return hex([data[i], data[i + 1], data[i + 2]]);
    };
    const formas = cobrir.map(([cor, caminho, espelho]) => {
        const girar = espelho ? ` transform="matrix(-1 0 0 1 ${espelho} 0)"` : '';
        return `<path fill="${Array.isArray(cor) ? corEm(cor) : cor}" d="${caminho}"${girar}/>`;
    });
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${info.width}" height="${info.height}">${formas.join('')}</svg>`;
    const limpa = await sharp(data, { raw: info })
        .composite([{ input: Buffer.from(svg) }])
        .png()
        .toBuffer();
    return dobrar ? ampliar(limpa) : limpa;
}

// ---------- malha ----------

const aplicar = (m, [x, y, z], w) =>
    [0, 1, 2].map((i) => m[i] * x + m[4 + i] * y + m[8 + i] * z + w * m[12 + i]);

/** Os pedaços soltos de uma malha: triângulos ligados por vértices no mesmo lugar. */
function pedacos(pontos, indices) {
    const pai = [];
    const lugares = new Map();
    const id = pontos.map((ponto) => {
        const chave = ponto.map((v) => Math.round(v * 2000)).join();
        if (!lugares.has(chave)) {
            lugares.set(chave, pai.length);
            pai.push(pai.length);
        }
        return lugares.get(chave);
    });
    const raiz = (i) => {
        while (pai[i] !== i) i = pai[i] = pai[pai[i]];
        return i;
    };
    for (let i = 0; i < indices.length; i += 3) {
        pai[raiz(id[indices[i + 1]])] = raiz(id[indices[i]]);
        pai[raiz(id[indices[i + 2]])] = raiz(id[indices[i]]);
    }
    const grupos = new Map();
    for (let i = 0; i < indices.length; i += 3) {
        const chave = raiz(id[indices[i]]);
        if (!grupos.has(chave)) grupos.set(chave, []);
        grupos.get(chave).push(i);
    }
    return [...grupos.values()];
}

const media = (valores) => valores.reduce((a, b) => a + b, 0) / valores.length;

async function importar(carro, receita) {
    const original = await io.read(join(origem, `${carro}.glb`));
    const { entreEixos, frente, meio, cubos } = receita;
    const escala = entreEixos / (cubos.F[1] - cubos.T[1]);
    // Do arquivo (frente +z) para o site (frente +x): um giro, sem espelhar.
    const noSite = ([x, y, z]) => [
        (z - cubos.F[1]) * escala + frente,
        y * escala,
        -(x - meio) * escala,
    ];

    /** parte → material novo → { posições, normais, uvs, índices } */
    const partes = new Map();
    const materiais = new Map();
    const gaveta = (parte, nome, material) => {
        materiais.set(nome, material);
        if (!partes.has(parte)) partes.set(parte, new Map());
        const gavetas = partes.get(parte);
        if (!gavetas.has(nome)) gavetas.set(nome, { p: [], n: [], t: [], i: [], novos: new Map() });
        return gavetas.get(nome);
    };

    for (const no of original.getRoot().listNodes()) {
        const matriz = no.getWorldMatrix();
        const caminho = `${no.getParentNode()?.getName() ?? ''}>${no.getName()}`;
        for (const [k, malha] of (no.getMesh()?.listPrimitives() ?? []).entries()) {
            const material = malha.getMaterial();
            const nomeAntigo = semSufixo(material.getName());
            const [P, N, T] = ['POSITION', 'NORMAL', 'TEXCOORD_0'].map((a) =>
                malha.getAttribute(a),
            );
            const indices = malha.getIndices().getArray();
            const mundo = Array.from({ length: P.getCount() }, (_, i) =>
                aplicar(matriz, P.getElement(i, []), 1),
            );
            // Só as rodas precisam ser olhadas pedaço a pedaço.
            const inteira = indices.length
                ? [Array.from({ length: indices.length / 3 }, (_, i) => i * 3)]
                : [];
            const ehRoda = receita.ehPneu && /wheel/i.test(nomeAntigo);
            for (const grupo of ehRoda ? pedacos(mundo, indices) : inteira) {
                const pontos = grupo.flatMap((i) => [0, 1, 2].map((j) => mundo[indices[i + j]]));
                const centro = [0, 1, 2].map((e) => media(pontos.map((ponto) => ponto[e])));
                const parte = receita.destino({
                    no: receita.meio ? caminho : no.getName(),
                    material: nomeAntigo,
                    x: centro[0],
                    z: centro[2],
                });
                if (!parte) continue;
                const naRoda = RODAS.includes(parte);
                const cubo = cubos[centro[2] > 0 ? 'F' : 'T'];
                const raio = ([, y, z]) => Math.hypot(y - cubo[0], z - cubo[1]);
                const maior = naRoda ? Math.max(...pontos.map(raio)) : 0;
                for (const i of grupo) {
                    const cantos = [0, 1, 2].map((j) => indices[i + j]);
                    let nome = receita.materiais[nomeAntigo] ?? nomeAntigo.toLowerCase();
                    if (naRoda && receita.ehPneu) {
                        const r = Math.min(...cantos.map((v) => raio(mundo[v])));
                        nome = receita.ehPneu({ r, maior }) ? 'MAT_TIRE' : 'MAT_RIM';
                    }
                    const g = gaveta(parte, nome, material);
                    for (const v of cantos) {
                        const chave = `${no.getName()}:${k}:${v}`;
                        if (!g.novos.has(chave)) {
                            g.novos.set(chave, g.p.length / 3);
                            g.p.push(...noSite(mundo[v]));
                            const [x, y, z] = aplicar(matriz, N.getElement(v, []), 0);
                            const tamanho = Math.hypot(x, y, z) || 1;
                            g.n.push(z / tamanho, y / tamanho, -x / tamanho);
                            g.t.push(...(T ? T.getElement(v, []) : [0, 0]));
                        }
                        g.i.push(g.novos.get(chave));
                    }
                }
            }
        }
    }

    // Pneus no chão.
    const chao = Math.min(
        ...RODAS.flatMap((roda) =>
            [...partes.get(roda).values()].map(({ p }) => {
                let menor = Infinity;
                for (let i = 1; i < p.length; i += 3) menor = Math.min(menor, p[i]);
                return menor;
            }),
        ),
    );

    const novo = new Document();
    const buffer = novo.createBuffer();
    const cena = novo.createScene(carro);
    const raiz = novo.createNode('carro');
    cena.addChild(raiz);

    const texturas = new Map();
    const textura = async (antiga, nome, opcoes = {}) => {
        if (!antiga) return null;
        if (!texturas.has(antiga)) {
            const { lado = 2048, limpar, qualidade = 90 } = opcoes;
            const fonte = limpar
                ? await limparPintura(antiga.getImage(), limpar)
                : antiga.getImage();
            const bytes = await sharp(fonte)
                .resize({ width: lado, withoutEnlargement: true })
                .webp({ quality: qualidade, smartSubsample: true })
                .toBuffer();
            const nova = novo.createTexture(nome).setImage(bytes).setMimeType('image/webp');
            texturas.set(antiga, nova.setURI(`${nome}.webp`));
        }
        return texturas.get(antiga);
    };
    const usados = new Map();
    for (const [nome, antigo] of materiais) {
        const base = semSufixo(antigo.getName()).toLowerCase();
        const material = novo
            .createMaterial(nome)
            .setBaseColorFactor(antigo.getBaseColorFactor())
            .setMetallicFactor(antigo.getMetallicFactor())
            .setRoughnessFactor(antigo.getRoughnessFactor())
            .setEmissiveFactor(antigo.getEmissiveFactor())
            .setAlphaMode(antigo.getAlphaMode())
            .setDoubleSided(antigo.getDoubleSided())
            .setBaseColorTexture(
                await textura(antigo.getBaseColorTexture(), `${base}-cor`, {
                    limpar: receita.texturas[semSufixo(antigo.getName())],
                    qualidade: 92,
                }),
            )
            .setMetallicRoughnessTexture(
                await textura(antigo.getMetallicRoughnessTexture(), `${base}-metal`, {
                    lado: 1024,
                }),
            )
            .setNormalTexture(
                receita.texturas[semSufixo(antigo.getName())]?.semRelevo
                    ? null
                    : await textura(antigo.getNormalTexture(), `${base}-relevo`, { lado: 512 }),
            );
        const luz = antigo.getEmissiveTexture();
        if (luz) material.setEmissiveTexture(await textura(luz, `${base}-luz`, { lado: 512 }));
        // Pintura sem mapa de brilho: tinta comum, e não metal puro.
        if (nome.startsWith('MAT_BODY') && !material.getMetallicRoughnessTexture()) {
            material.setMetallicFactor(0.08).setRoughnessFactor(0.42);
        }
        usados.set(nome, material);
    }

    const criar = (parte, eixo) => {
        const malha = novo.createMesh(parte);
        const de = eixo ?? [0, 0, 0];
        for (const [nome, { p, n, t, i }] of partes.get(parte)) {
            const acessor = (tipo, dados) =>
                novo.createAccessor().setType(tipo).setArray(dados).setBuffer(buffer);
            const posicoes = Float32Array.from(
                p,
                (v, k) => v - de[k % 3] - (k % 3 === 1 ? chao : 0),
            );
            malha.addPrimitive(
                novo
                    .createPrimitive()
                    .setAttribute('POSITION', acessor('VEC3', posicoes))
                    .setAttribute('NORMAL', acessor('VEC3', new Float32Array(n)))
                    .setAttribute('TEXCOORD_0', acessor('VEC2', new Float32Array(t)))
                    .setIndices(acessor('SCALAR', new Uint32Array(i)))
                    .setMaterial(usados.get(nome)),
            );
        }
        return novo.createNode(parte).setMesh(malha).setTranslation(de);
    };
    const carroceria = criar('carroceria');
    raiz.addChild(carroceria.addChild(criar('volante')));
    for (const roda of RODAS) {
        // O eixo é o meio da banda de rodagem: o pneu inteiro.
        const caixa = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
        for (const [nome, { p }] of partes.get(roda)) {
            if (!nome.startsWith('MAT_TIRE')) continue;
            p.forEach((v, k) => {
                caixa[k % 3] = Math.min(caixa[k % 3], v);
                caixa[3 + (k % 3)] = Math.max(caixa[3 + (k % 3)], v);
            });
        }
        const eixo = [0, 1, 2].map((e) => (caixa[e] + caixa[e + 3]) / 2 - (e === 1 ? chao : 0));
        raiz.addChild(criar(roda, eixo).setExtras({ eixo }));
        console.log(
            `${carro} ${roda}: eixo ${eixo.map((v) => v.toFixed(3))}, raio ${((caixa[4] - caixa[1]) / 2).toFixed(3)}, largura ${(caixa[5] - caixa[2]).toFixed(3)}`,
        );
    }

    await novo.transform(
        weld(),
        // Meio milésimo do tamanho da peça: a forma não muda, só sai o que não se vê.
        simplify({ simplifier: MeshoptSimplifier, ratio: 0.55, error: 0.0004 }),
        prune(),
    );

    const pasta = join(PASTA, carro);
    if (existsSync(pasta)) {
        for (const nome of readdirSync(pasta)) rmSync(join(pasta, nome));
    }
    mkdirSync(pasta, { recursive: true });
    await io.write(join(pasta, `${carro}.gltf`), novo);
    // A foto de lado definitiva é tirada do modelo pronto (fotos-de-lado.mjs).
    await sharp({ create: { width: 8, height: 8, channels: 4, background: '#0000' } })
        .webp()
        .toFile(join(pasta, 'lado.webp'));
    writeFileSync(
        join(pasta, 'CREDITOS.txt'),
        `${[
            ...receita.creditos,
            'Licença: CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/)',
            'Alterações: medidas acertadas pelo carro real, rodas e volante separados, malha simplificada, marcas de cigarro removidas da pintura e texturas convertidas para WebP.',
        ].join('\n')}\n`,
    );
}

for (const [carro, receita] of Object.entries(CARROS)) await importar(carro, receita);
