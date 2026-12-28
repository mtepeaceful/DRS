import { mkdir, readFile } from 'node:fs/promises';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';

/**
 * Recorta os patrocinadores que já vêm na textura de logos dos carros e guarda
 * cada um em public/decalques, para virarem adesivos da garagem. As caixas
 * foram medidas na textura de 2048 px: [esquerda, topo, direita, base, giro].
 *
 * Uso: node scripts/recortar-patrocinadores.mjs
 */
const LOGOS = {
    rb22: {
        material: 'redbull_decals',
        recortes: {
            oracle: [166, 1800, 1262, 1966, 0],
            gate: [206, 602, 480, 1692, 270],
            visa: [768, 268, 1092, 392, 0],
            att: [778, 72, 1130, 206, 0],
        },
    },
    mcl40: {
        material: 'mclaren_decals',
        recortes: {
            mastercard: [1424, 1474, 1760, 1690, 0],
            okx: [328, 378, 796, 540, 0],
            etihad: [358, 1042, 1176, 1170, 180],
            cisco: [406, 140, 718, 316, 180],
        },
    },
    w17: {
        material: 'mercedes_decals',
        recortes: {
            petronas: [316, 1530, 1312, 1690, 180],
            crowdstrike: [160, 1786, 1304, 2012, 0],
            microsoft: [374, 1010, 980, 1166, 180],
        },
    },
    sf26: { material: 'sf25_decals', recortes: { shell: [802, 244, 940, 374, 0] } },
};

const LADO = 2048;
const lista = JSON.parse(await readFile('src/features/garagem/arquivos-dos-modelos.json', 'utf8'));
await MeshoptDecoder.ready;
const leitor = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });

await mkdir('public/decalques', { recursive: true });

for (const [modelo, { material, recortes }] of Object.entries(LOGOS)) {
    const documento = await leitor.read(`public/modelos/${modelo}/${lista[modelo].completo}`);
    const textura = documento
        .getRoot()
        .listMaterials()
        .find((item) => item.getName().replace(/\.\d+$/, '') === material)
        ?.getBaseColorTexture()
        ?.getImage();
    if (!textura) {
        throw new Error(`Sem a textura de logos em ${modelo}.`);
    }

    for (const [nome, [esquerda, topo, direita, base, giro]] of Object.entries(recortes)) {
        const recorte = await sharp(textura)
            .resize(LADO, LADO)
            .extract({
                left: esquerda,
                top: topo,
                width: direita - esquerda,
                height: Math.min(LADO, base) - topo,
            })
            .png()
            .toBuffer();
        const { width, height, size } = await sharp(await sharp(recorte).rotate(giro).toBuffer())
            .resize({ width: 1000, height: 500, fit: 'inside', withoutEnlargement: true })
            .webp({ quality: 90, alphaQuality: 95 })
            .toFile(`public/decalques/${nome}.webp`);
        console.log(`${nome}: ${width}x${height}, ${(size / 1024).toFixed(1)} KB`);
    }
}
