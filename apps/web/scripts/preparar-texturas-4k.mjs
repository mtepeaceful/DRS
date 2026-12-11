/**
 * Gera as texturas 4K de um carro, que o site só baixa quando a pessoa chega
 * perto (src/features/garagem/texturas-4k.ts).
 *
 * A versão completa do carro tem as texturas em até 2048 px; os arquivos
 * originais do Sketchfab têm a pintura e os logos em 4096. Este script acha,
 * para cada material de pintura e de logos do carro, o arquivo original que
 * corresponde à textura dele (comparando as duas em miniatura) e grava a
 * versão 4K em WebP: public/modelos/<carro>/4k-<n>.<hash>.webp. A lista vai
 * para arquivos-dos-modelos.json, em em4k (nome do material → arquivo).
 *
 * Uso: node scripts/preparar-texturas-4k.mjs <carro> <pasta com as texturas
 * originais do .zip do Sketchfab (a pasta textures/)>
 *
 * preparar-modelos.mjs mantém esses arquivos nas rodadas seguintes.
 */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import sharp from 'sharp';

const RAIZ = resolve(import.meta.dirname, '..');
const LISTA = join(RAIZ, 'src/features/garagem/arquivos-dos-modelos.json');
const [carro, pastaOriginal] = process.argv.slice(2);

if (!carro || !pastaOriginal) {
    console.error('Uso: node scripts/preparar-texturas-4k.mjs <carro> <pasta textures/ do .zip>');
    process.exit(1);
}

// Pintura e logos: é onde o 4K aparece. O volante (sw_*) e o número ficam como estão.
const MATERIAL_EM_4K = /(_paints?|_decals?\d*|^decal|^chasis|^chassis2)(\.\d+)?$/i;
const MATERIAL_DO_VOLANTE = /(^|_)sw(_|$)|steer/i;
// Diferença média máxima (0–255) entre as miniaturas para dizer que é a mesma
// imagem. Os logos passam de 10 só pelas bordas recortadas da transparência.
const PARECIDA = 18;
// Logos só casam com arquivo de logos, e pintura com arquivo de pintura.
const tipo = (nome) =>
    /decal/i.test(nome) ? 'logos' : /paint|chas/i.test(nome) ? 'pintura' : null;

const lista = JSON.parse(readFileSync(LISTA, 'utf8'));
const pasta = join(RAIZ, 'public/modelos', carro);
const gltf = JSON.parse(readFileSync(join(pasta, lista[carro].completo), 'utf8'));

const miniatura = (entrada, virar = false) =>
    sharp(entrada)
        .flip(virar)
        .flatten({ background: '#000' })
        .resize(32, 32, { fit: 'fill' })
        .raw()
        .toBuffer();

function diferenca(a, b) {
    let soma = 0;
    for (let i = 0; i < a.length; i++) soma += Math.abs(a[i] - b[i]);
    return soma / a.length;
}

const originais = [];
for (const nome of readdirSync(pastaOriginal)) {
    const caminho = join(pastaOriginal, nome);
    const { width } = await sharp(caminho).metadata();
    if (width < 4096) continue;
    // Os arquivos soltos do .zip vêm de cabeça para baixo em relação aos de
    // dentro do .glb: as duas posições entram na comparação.
    for (const virar of [false, true]) {
        originais.push({ nome, caminho, virar, mini: await miniatura(caminho, virar) });
    }
}

const em4k = {};
const gerados = new Map();
for (const material of gltf.materials) {
    const nome = material.name ?? '';
    const indice = material.pbrMetallicRoughness?.baseColorTexture?.index;
    if (indice === undefined || !MATERIAL_EM_4K.test(nome) || MATERIAL_DO_VOLANTE.test(nome)) {
        continue;
    }

    const textura = gltf.textures[indice];
    const uri = gltf.images[textura.extensions?.EXT_texture_webp?.source ?? textura.source].uri;
    if (!gerados.has(uri)) {
        const mini = await miniatura(join(pasta, uri));
        const [melhor] = originais
            .filter((original) => tipo(original.nome) === tipo(nome))
            .map((original) => ({ ...original, d: diferenca(mini, original.mini) }))
            .sort((a, b) => a.d - b.d);
        if (!melhor || melhor.d > PARECIDA) {
            gerados.set(uri, null);
            console.log(`${carro}: ${nome} sem original em 4K`);
            continue;
        }

        const bytes = await sharp(melhor.caminho)
            .flip(melhor.virar)
            .webp({ quality: 88, alphaQuality: 100, effort: 6 })
            .toBuffer();
        const arquivo = `4k-${uri.replace(/\.[0-9a-f]{8}\.webp$/, '')}.${createHash('sha256').update(bytes).digest('hex').slice(0, 8)}.webp`;
        writeFileSync(join(pasta, arquivo), bytes);
        gerados.set(uri, arquivo);
        console.log(
            `${carro}: ${nome} ← ${melhor.nome} (diferença ${melhor.d.toFixed(1)}${melhor.virar ? ', virada' : ''}), ${Math.round(bytes.length / 1024)} KB`,
        );
    }
    if (gerados.get(uri)) em4k[nome] = gerados.get(uri);
}

lista[carro].em4k = em4k;
writeFileSync(LISTA, `${JSON.stringify(lista, null, 2)}\n`);
