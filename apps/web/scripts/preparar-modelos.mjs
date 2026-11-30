/**
 * Prepara os carros 3D de public/modelos para o site.
 *
 * Para cada carro gera:
 * - a versão completa (.gltf + .bin + texturas), com a malha comprimida em
 *   meshopt. A forma e as texturas não mudam: só o arquivo fica menor;
 * - a versão leve (um .glb de ~100–200 KB), com a malha simplificada e as
 *   texturas em 256 px. É ela que aparece primeiro, enquanto a completa chega;
 * - a foto de lado (lado.webp), para quem não tem 3D.
 *
 * Todo arquivo leva no nome um pedaço do hash do conteúdo (rb22.3f9a1c2e.bin).
 * Assim o navegador pode guardar /modelos para sempre: um arquivo que muda
 * ganha outro nome. A lista de nomes vai para
 * src/features/garagem/arquivos-dos-modelos.json, que o site lê.
 *
 * Uso: pnpm --filter @drs/web preparar-modelos
 *
 * Para trocar um carro, ponha o novo <carro>.gltf (com o .bin e as texturas)
 * em public/modelos/<carro>/ e rode o comando. Sem esse arquivo, o script
 * parte da versão completa que já está lá.
 */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { Logger, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { compactPrimitive, meshopt, textureCompress, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';

const RAIZ = resolve(import.meta.dirname, '..');
const PASTA = join(RAIZ, 'public/modelos');
const LISTA = join(RAIZ, 'src/features/garagem/arquivos-dos-modelos.json');

// A versão leve fica com cerca de 8 mil triângulos (a completa tem ~170 mil).
const TRIANGULOS_DA_LEVE = 8000;
const TEXTURA_DA_LEVE = 256;

const antes = existsSync(LISTA) ? JSON.parse(readFileSync(LISTA, 'utf8')) : {};

await MeshoptDecoder.ready;
await MeshoptEncoder.ready;
await MeshoptSimplifier.ready;

const io = new NodeIO()
    .setLogger(new Logger(Logger.Verbosity.ERROR))
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

const curto = (bytes) => createHash('sha256').update(bytes).digest('hex').slice(0, 8);

function comHash(nome, bytes) {
    const ponto = nome.lastIndexOf('.');
    return `${nome.slice(0, ponto)}.${curto(bytes)}${nome.slice(ponto)}`;
}

function triangulos(documento) {
    let total = 0;
    for (const malha of documento.getRoot().listMeshes()) {
        for (const parte of malha.listPrimitives()) {
            const indices = parte.getIndices();
            total += (indices ? indices.getCount() : parte.getAttribute('POSITION').getCount()) / 3;
        }
    }
    return Math.round(total);
}

/** Nome sem hash: rb22.3f9a1c2e.bin → rb22.bin. */
const semHash = (nome) => nome.replace(/\.[0-9a-f]{8}(\.[a-z0-9]+)$/, '$1');

async function ler(carro) {
    const original = join(PASTA, carro, `${carro}.gltf`);
    const atual = antes[carro]?.completo && join(PASTA, carro, antes[carro].completo);
    const caminho = existsSync(original) ? original : atual;

    if (!caminho || !existsSync(caminho)) {
        throw new Error(`Não achei o modelo de ${carro} em ${join(PASTA, carro)}.`);
    }

    const documento = await io.read(caminho);
    // As texturas voltam a ter o nome sem hash, para o hash ser refeito.
    for (const textura of documento.getRoot().listTextures()) {
        textura.setURI(semHash(textura.getURI()));
    }
    // Um modelo que já passou por aqui não é comprimido de novo: quantizar duas
    // vezes mudaria os números e o nome dos arquivos a cada rodada.
    const preparado = documento
        .getRoot()
        .listExtensionsUsed()
        .some((extensao) => extensao.extensionName === 'EXT_meshopt_compression');
    return { documento, preparado };
}

// Posição em 16 bits, normal em 10 e coordenada de textura em 14: a diferença
// para o arquivo de antes fica abaixo de um décimo de milímetro e de meio pixel
// numa textura de 2048.
const QUANTIZACAO_DA_COMPLETA = {
    quantizePosition: 16,
    quantizeNormal: 10,
    quantizeTexcoord: 14,
    quantizeColor: 8,
    quantizeWeight: 8,
    quantizeGeneric: 12,
};

// Carros com a mesma malha (Alpine, Racing Bulls e Williams) usam um .bin só:
// quem troca entre eles baixa só as texturas.
const malhas = new Map();

async function completa(carro, arquivos) {
    const { documento, preparado } = await ler(carro);
    if (!preparado) {
        await documento.transform(
            meshopt({ encoder: MeshoptEncoder, level: 'medium', ...QUANTIZACAO_DA_COMPLETA }),
        );
    }

    const { json, resources } = await io.writeJSON(documento, { basename: carro });
    // A versão leve sai desta, e não do arquivo original: assim duas rodadas
    // seguidas dão os mesmos arquivos.
    const fonte = { json: structuredClone(json), resources };
    const renomear = new Map();
    for (const [uri, bytes] of Object.entries(resources)) {
        const novo = comHash(semHash(uri), bytes);
        const chave = curto(bytes);
        if (uri.endsWith('.bin') && malhas.has(chave)) {
            renomear.set(uri, malhas.get(chave));
            continue;
        }
        if (uri.endsWith('.bin')) malhas.set(chave, `../${carro}/${novo}`);
        renomear.set(uri, novo);
        arquivos.set(novo, bytes);
    }
    for (const lista of [json.buffers ?? [], json.images ?? []]) {
        for (const item of lista) {
            if (item.uri) item.uri = renomear.get(item.uri) ?? item.uri;
        }
    }

    const texto = Buffer.from(JSON.stringify(json));
    const nome = comHash(`${carro}.gltf`, texto);
    arquivos.set(nome, texto);
    return { nome, fonte };
}

/**
 * Simplifica cada parte da malha até a fração pedida de triângulos. O modo
 * "Permissive" deixa juntar vértices nas costuras da textura: sem ele, as
 * centenas de costuras dos carros travam a malha em ~25 mil triângulos.
 */
function simplificar(fracao) {
    return (documento) => {
        for (const malha of documento.getRoot().listMeshes()) {
            for (const parte of malha.listPrimitives()) {
                const indices = parte.getIndices();
                const posicao = parte.getAttribute('POSITION');
                if (!indices || indices.getCount() < 300) continue;

                const quantos = posicao.getCount();
                const pontos = new Float32Array(quantos * 3);
                const ponto = [0, 0, 0];
                for (let i = 0; i < quantos; i++) {
                    posicao.getElement(i, ponto);
                    pontos.set(ponto, i * 3);
                }

                const alvo = Math.max(3, Math.floor((indices.getCount() * fracao) / 3) * 3);
                const [novos] = MeshoptSimplifier.simplify(
                    new Uint32Array(indices.getArray()),
                    pontos,
                    3,
                    alvo,
                    0.05,
                    ['Permissive'],
                );
                if (novos.length === 0) continue;

                indices.setArray(quantos > 65535 ? novos : new Uint16Array(novos));
                compactPrimitive(parte);
            }
        }
    };
}

async function leve(carro, fonte, arquivos) {
    const documento = await io.readJSON(fonte);
    const total = triangulos(documento);
    await documento.transform(
        weld(),
        simplificar(Math.min(1, TRIANGULOS_DA_LEVE / total)),
        textureCompress({
            encoder: sharp,
            targetFormat: 'webp',
            resize: [TEXTURA_DA_LEVE, TEXTURA_DA_LEVE],
            quality: 70,
        }),
        meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizeNormal: 8 }),
    );

    const bytes = Buffer.from(await io.writeBinary(documento));
    const nome = comHash(`${carro}-leve.glb`, bytes);

    arquivos.set(nome, bytes);
    return { nome, triangulos: triangulos(documento), de: total };
}

const lista = {};
const carros = readdirSync(PASTA, { withFileTypes: true })
    .filter((item) => item.isDirectory())
    .map((item) => item.name)
    .sort();

for (const carro of carros) {
    const pasta = join(PASTA, carro);
    const arquivos = new Map();
    const { nome: nomeCompleta, fonte } = await completa(carro, arquivos);
    const { nome: nomeLeve, triangulos: tri, de } = await leve(carro, fonte, arquivos);

    const ladoAtual = existsSync(join(pasta, 'lado.webp')) ? 'lado.webp' : antes[carro]?.lado;
    const lado = readFileSync(join(pasta, ladoAtual));
    const nomeLado = comHash('lado.webp', lado);
    arquivos.set(nomeLado, lado);

    // Sai tudo o que não é desta rodada (a não ser os créditos).
    for (const nome of readdirSync(pasta)) {
        if (nome !== 'CREDITOS.txt' && !arquivos.has(nome)) {
            rmSync(join(pasta, nome));
        }
    }
    for (const [nome, bytes] of arquivos) {
        writeFileSync(join(pasta, nome), bytes);
    }

    lista[carro] = { completo: nomeCompleta, leve: nomeLeve, lado: nomeLado };
    const kb = (nome) => Math.round(arquivos.get(nome).length / 1024);
    const binario = [...arquivos.keys()].find((nome) => nome.endsWith('.bin'));
    console.log(
        `${carro}: malha ${binario ? `${kb(binario)} KB` : 'compartilhada'}; leve ${kb(nomeLeve)} KB (${tri} de ${de} triângulos)`,
    );
}

writeFileSync(LISTA, `${JSON.stringify(lista, null, 2)}\n`);
console.log(`Lista salva em ${LISTA}.`);
