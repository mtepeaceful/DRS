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
 * Logos e números passam também por suavizar-logos.mjs, que alisa as bordas
 * em escadinha que vêm dos próprios arquivos originais. Os que não têm
 * original em 4K (ou o carro sem .zip) são ampliados a partir da textura do
 * site. A versão normal (até 2048 px) dos logos e números é trocada pela
 * alisada também, para quem não chega a baixar o 4K.
 *
 * Uso: node scripts/preparar-texturas-4k.mjs <carro> [pasta com as texturas
 * originais do .zip do Sketchfab (a pasta textures/)]
 *
 * Rode uma vez por carro novo. preparar-modelos.mjs mantém esses arquivos
 * nas rodadas seguintes.
 */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import sharp from 'sharp';
import { suavizarLogos } from './suavizar-logos.mjs';

const RAIZ = resolve(import.meta.dirname, '..');
const LISTA = join(RAIZ, 'src/features/garagem/arquivos-dos-modelos.json');
const [carro, pastaOriginal] = process.argv.slice(2);

if (!carro) {
    console.error('Uso: node scripts/preparar-texturas-4k.mjs <carro> [pasta textures/ do .zip]');
    process.exit(1);
}

// Pintura, logos e número: é onde o 4K aparece. O volante (sw_*) fica como está.
const MATERIAL_EM_4K =
    /(_paints?|_decals?\d*|^decal|^chasis|^chassis2|_number_\d+|^numbers)(\.\d+)?$/i;
const DE_LOGOS = /decal|number/i;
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
for (const nome of pastaOriginal ? readdirSync(pastaOriginal) : []) {
    const caminho = join(pastaOriginal, nome);
    const { width } = await sharp(caminho).metadata();
    if (width < 4096) continue;
    // Os arquivos soltos do .zip vêm de cabeça para baixo em relação aos de
    // dentro do .glb: as duas posições entram na comparação.
    for (const virar of [false, true]) {
        originais.push({ nome, caminho, virar, mini: await miniatura(caminho, virar) });
    }
}

const comHash = (base, bytes) =>
    `${base}.${createHash('sha256').update(bytes).digest('hex').slice(0, 8)}.webp`;
const WEBP = { quality: 88, alphaQuality: 100, effort: 6 };

async function pixels(entrada, virar = false) {
    const { data, info } = await sharp(entrada)
        .flip(virar)
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });
    return { data, largura: info.width, altura: info.height };
}

const em4k = {};
const gerados = new Map();
const trocadas = new Map();
for (const material of gltf.materials) {
    const nome = material.name ?? '';
    const indice = material.pbrMetallicRoughness?.baseColorTexture?.index;
    if (indice === undefined || !MATERIAL_EM_4K.test(nome) || MATERIAL_DO_VOLANTE.test(nome)) {
        continue;
    }

    const textura = gltf.textures[indice];
    const imagem = gltf.images[textura.extensions?.EXT_texture_webp?.source ?? textura.source];
    const uri = imagem.uri;
    if (!gerados.has(uri)) {
        const logos = DE_LOGOS.test(nome);
        const site = join(pasta, uri);
        const mini = await miniatura(site);
        const [melhor] = originais
            .filter((original) => tipo(original.nome) === tipo(nome))
            .map((original) => ({ ...original, d: diferenca(mini, original.mini) }))
            .sort((a, b) => a.d - b.d);
        const temOriginal = melhor && melhor.d <= PARECIDA;
        const { width: larguraDoSite, height: alturaDoSite } = await sharp(site).metadata();

        // Pintura sem original em 4K fica como está; logos e números são
        // ampliados a partir da textura do site.
        if (!temOriginal && (!logos || larguraDoSite >= 4096)) {
            gerados.set(uri, null);
            console.log(`${carro}: ${nome} sem original em 4K`);
            continue;
        }

        let grande;
        if (temOriginal) {
            grande = await pixels(melhor.caminho, melhor.virar);
        } else {
            // Ampliada sem filtro: os degraus viram blocos de 4 px, que o
            // alisamento transforma em curvas.
            const vezes = Math.min(4, 4096 / Math.max(larguraDoSite, alturaDoSite));
            const { data, info } = await sharp(site)
                .ensureAlpha()
                .resize(larguraDoSite * vezes, alturaDoSite * vezes, { kernel: 'nearest' })
                .raw()
                .toBuffer({ resolveWithObject: true });
            grande = { data, largura: info.width, altura: info.height };
        }
        const formato = { raw: { width: grande.largura, height: grande.altura, channels: 4 } };
        const dados = logos
            ? await suavizarLogos(grande.data, grande.largura, grande.altura)
            : grande.data;

        const bytes = await sharp(dados, formato).webp(WEBP).toBuffer();
        const arquivo = comHash(`4k-${uri.replace(/\.[0-9a-f]{8}\.webp$/, '')}`, bytes);
        writeFileSync(join(pasta, arquivo), bytes);
        gerados.set(uri, arquivo);
        console.log(
            `${carro}: ${nome} ← ${temOriginal ? `${melhor.nome}${melhor.virar ? ' (virada)' : ''}` : 'ampliada do site'}${logos ? ', alisada' : ''}, ${Math.round(bytes.length / 1024)} KB`,
        );

        // A versão normal dos logos e números sai da alisada, no tamanho de antes.
        if (logos) {
            const menor = await sharp(dados, formato)
                .resize(larguraDoSite, alturaDoSite, { kernel: 'lanczos3' })
                .webp(WEBP)
                .toBuffer();
            const novo = comHash(uri.replace(/\.[0-9a-f]{8}\.webp$/, ''), menor);
            writeFileSync(join(pasta, novo), menor);
            trocadas.set(uri, novo);
        }
    }
    if (gerados.get(uri)) em4k[nome] = gerados.get(uri);
}

// O .gltf passa a apontar para as texturas normais alisadas.
let nomeDoGltf = lista[carro].completo;
if (trocadas.size > 0) {
    for (const imagem of gltf.images) {
        if (trocadas.has(imagem.uri)) imagem.uri = trocadas.get(imagem.uri);
    }
    const texto = Buffer.from(JSON.stringify(gltf));
    nomeDoGltf = comHash(carro, texto).replace(/\.webp$/, '.gltf');
    writeFileSync(join(pasta, nomeDoGltf), texto);
}

// Sai o que ficou sem uso: o .gltf antigo, as texturas trocadas e o 4K antigo.
const emUso = new Set([...Object.values(em4k), ...gltf.images.map((imagem) => imagem.uri)]);
for (const nome of readdirSync(pasta)) {
    const antigo4k = nome.startsWith('4k-') && !emUso.has(nome);
    const texturaTrocada = [...trocadas.keys()].includes(nome) && !emUso.has(nome);
    const gltfAntigo = nome.endsWith('.gltf') && nome !== nomeDoGltf;
    if ((antigo4k || texturaTrocada || gltfAntigo) && existsSync(join(pasta, nome))) {
        rmSync(join(pasta, nome));
    }
}

lista[carro].completo = nomeDoGltf;
lista[carro].em4k = em4k;
writeFileSync(LISTA, `${JSON.stringify(lista, null, 2)}\n`);
