/**
 * Prepara os carros 3D de public/modelos para o site.
 *
 * Para cada carro gera:
 * - a versão completa (.gltf + .bin + texturas), com a malha comprimida em
 *   meshopt. A forma e as texturas não mudam: só o arquivo fica menor;
 * - a versão leve (um .glb de ~100–200 KB), com a malha simplificada e as
 *   texturas em 256 px. É ela que aparece primeiro, enquanto a completa chega;
 * - a foto de lado (lado.webp, de fotos-de-lado.mjs), para quem não tem 3D;
 * - o volante sozinho (volante.glb), para a página do volante e a montagem.
 *   No carro, o volante vira um nó próprio (volante, dentro da carroceria),
 *   que a montagem esconde para pôr o volante de outra equipe no lugar.
 *   Um carro sem volante separado no arquivo fica sem esse .glb.
 *
 * As texturas 4K (4k-*.webp), feitas por preparar-texturas-4k.mjs a partir
 * dos arquivos originais, são mantidas de uma rodada para a outra.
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
import {
    clearNodeParent,
    cloneDocument,
    compactPrimitive,
    getBounds,
    meshopt,
    prune,
    reorder,
    textureCompress,
    weld,
} from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { juntarRepetidos } from './juntar-repetidos.mjs';
import sharp from 'sharp';

const RAIZ = resolve(import.meta.dirname, '..');
const PASTA = join(RAIZ, 'public/modelos');
const LISTA = join(RAIZ, 'src/features/garagem/arquivos-dos-modelos.json');

// A versão leve fica com cerca de 8 mil triângulos (a completa tem ~170 mil).
const TRIANGULOS_DA_LEVE = 8000;
// Pneus e aros dos carros com materiais MAT_* não ficam com menos que isto:
// com poucos lados, a roda bamboleia ao rolar (rodas-da-corrida.test.ts).
// Pelo mesmo motivo, a borda do pneu quase não pode sair do lugar.
const MINIMO_NA_RODA = { MAT_TIRE: 600, MAT_RIM: 200 };
// Os carros de 2026 têm nomes próprios nos materiais (sidewall, tyre_sides, tread_medium...).
// O pneu inteiro (lateral e banda) e o aro ficam com cerca disto por roda, e o pneu só pode
// sair do lugar 0,3% do tamanho dele: com ~250 triângulos ele rolava facetado.
const PNEU_2026 = /^(?!MAT_).*(sidewall|tire|tyre|tread)/i;
const ARO_2026 = /wheel(_hub)?$/i;
const TRIANGULOS_DO_PNEU = 1000;
const TRIANGULOS_DO_ARO = 600;
const ERRO_DO_PNEU = 0.003;
// Pneus bem largos: com menos triângulos, a borda fica quadrada e a roda parece bambear.
// O kart traz as opções do kit no mesmo arquivo, e só uma de cada aparece.
const TRIANGULOS_POR_CARRO = { lotus98t: 13000, mp45: 13000, kart: 16000 };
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

// Os materiais do volante em cada carro: audi_steeringwheel, mcl39_sw,
// sw_decals, rtt_sw_buttons... (o resto do cockpit não passa nesse teste).
const MATERIAL_DO_VOLANTE = /steer|(^|_)sw($|[._])|^sw_/i;
// Folga em volta da caixa do volante, na escala da carroceria (0,001 ≈ 3 mm
// de verdade): pega a tela, as luzes e os botões, que usam materiais
// genéricos. Atrás (+x) não tem folga: ali começa a borda do cockpit.
const FOLGA_DO_VOLANTE = { min: [0.006, 0.004, 0.002], max: [0, 0.004, 0.002] };

/**
 * Tira o volante da malha da carroceria e põe num nó próprio (volante),
 * filho dela. Vai triângulo por triângulo: entra o que cabe inteiro na caixa
 * dos materiais do volante. Um carro que já tem o nó fica como está.
 */
function separarVolante(documento, carro) {
    const carroceria = documento
        .getRoot()
        .listNodes()
        .find((no) => no.getName() === 'carroceria');
    if (!carroceria || carroceria.listChildren().some((no) => no.getName() === 'volante')) {
        return false;
    }

    const minimo = [Infinity, Infinity, Infinity];
    const maximo = [-Infinity, -Infinity, -Infinity];
    const ponto = [0, 0, 0];
    const partes = carroceria.getMesh().listPrimitives();
    for (const parte of partes) {
        if (!MATERIAL_DO_VOLANTE.test(parte.getMaterial()?.getName() ?? '')) continue;
        const posicao = parte.getAttribute('POSITION');
        for (let i = 0; i < posicao.getCount(); i++) {
            posicao.getElement(i, ponto);
            for (let eixo = 0; eixo < 3; eixo++) {
                minimo[eixo] = Math.min(minimo[eixo], ponto[eixo] - FOLGA_DO_VOLANTE.min[eixo]);
                maximo[eixo] = Math.max(maximo[eixo], ponto[eixo] + FOLGA_DO_VOLANTE.max[eixo]);
            }
        }
    }
    if (minimo[0] === Infinity) {
        // Os carros de coleção vêm com o volante preso ao cockpit: ficam sem volante.glb.
        console.log(`${carro}: sem volante separado`);
        return false;
    }

    const malha = documento.createMesh('volante');
    for (const parte of partes) {
        const indices = parte.getIndices();
        const posicao = parte.getAttribute('POSITION');
        const dentro = new Array(posicao.getCount());
        for (let i = 0; i < posicao.getCount(); i++) {
            posicao.getElement(i, ponto);
            dentro[i] = ponto.every(
                (valor, eixo) => valor >= minimo[eixo] && valor <= maximo[eixo],
            );
        }

        const doVolante = [];
        const resto = [];
        const lista = indices.getArray();
        for (let i = 0; i < lista.length; i += 3) {
            const alvo =
                dentro[lista[i]] && dentro[lista[i + 1]] && dentro[lista[i + 2]]
                    ? doVolante
                    : resto;
            alvo.push(lista[i], lista[i + 1], lista[i + 2]);
        }
        if (doVolante.length === 0) continue;

        const Tipo = lista.constructor;
        const copia = parte.clone();
        copia.setIndices(
            documento.createAccessor().setType('SCALAR').setArray(new Tipo(doVolante)),
        );
        malha.addPrimitive(compactPrimitive(copia));

        if (resto.length === 0) {
            carroceria.getMesh().removePrimitive(parte);
            parte.dispose();
        } else {
            parte.setIndices(
                documento.createAccessor().setType('SCALAR').setArray(new Tipo(resto)),
            );
            compactPrimitive(parte);
        }
    }

    carroceria.addChild(documento.createNode('volante').setMesh(malha));
    return true;
}

/**
 * O volante sozinho, num .glb: centrado na origem, nas medidas do site
 * (1 unidade = 1 metro), com a frente do carro para +x e texturas de até 1024 px.
 */
// A barbatana em cima da tampa do motor: a crista fica no meio do carro
// (z perto de 0), atrás do cockpit. Medidas do site (metros).
const CRISTA = { meiaLargura: 0.012, alturaMinima: 0.85, deX: -2.4, ateX: 0 };
// Um degrau sobe entre 8 mm e 3 cm; menos que isso é a curva da própria peça.
const DEGRAU = { minimo: 0.008, maximo: 0.03, juntar: 0.004, encaixe: 0.006 };

/**
 * Alisa a barbatana da tampa do motor quando ela vem em degraus. No SF-26 do
 * Sketchfab cada estação da crista tem dois pontos na mesma posição, um
 * embaixo e um em cima: a borda sobe em escada. Aqui os dois pontos de cada
 * degrau vão para a altura do meio, e a borda vira uma rampa lisa. Só mexe
 * quando acha pelo menos três degraus seguidos; os outros carros ficam iguais.
 */
function alisarCrista(documento) {
    const carroceria = documento
        .getRoot()
        .listNodes()
        .find((no) => no.getName() === 'carroceria');
    if (!carroceria) return 0;
    const m = carroceria.getWorldMatrix();
    // A carroceria só tem escala e deslocamento; com rotação, fica como está.
    if ([1, 2, 4, 6, 8, 9].some((i) => Math.abs(m[i]) > 1e-6)) return 0;
    const mundo = (ponto) => [0, 1, 2].map((eixo) => ponto[eixo] * m[eixo * 5] + m[12 + eixo]);

    // Pontos da crista, agrupados por estação (a cada 5 mm no comprimento).
    const estacoes = new Map();
    const ponto = [0, 0, 0];
    for (const parte of carroceria.getMesh().listPrimitives()) {
        const posicao = parte.getAttribute('POSITION');
        for (let i = 0; i < posicao.getCount(); i++) {
            posicao.getElement(i, ponto);
            const [x, y, z] = mundo(ponto);
            if (
                Math.abs(z) > CRISTA.meiaLargura ||
                y < CRISTA.alturaMinima ||
                x < CRISTA.deX ||
                x > CRISTA.ateX
            ) {
                continue;
            }
            const chave = Math.round(x * 200);
            const lista = estacoes.get(chave) ?? [];
            lista.push({ posicao, i, y });
            estacoes.set(chave, lista);
        }
    }

    // Em cada estação: a altura mais alta (topo) e a de baixo dela (segundo).
    const ordem = [...estacoes.keys()].sort((a, b) => a - b);
    const info = ordem.map((chave) => {
        const alturas = [...new Set(estacoes.get(chave).map(({ y }) => y))].sort((a, b) => b - a);
        const topo = alturas[0];
        const segundo = alturas.find((y) => topo - y > DEGRAU.juntar);
        return { chave, topo, segundo };
    });

    // Um degrau de verdade encaixa no anterior: a parte de baixo dele fica na
    // altura do topo do degrau de trás. Só conta uma escada de três ou mais.
    const candidatos = info.filter(({ topo, segundo }) => {
        const subida = topo - (segundo ?? topo);
        return subida > DEGRAU.minimo && subida < DEGRAU.maximo;
    });
    const degraus = [];
    let escada = [];
    for (const atual of candidatos) {
        const ultimo = escada.at(-1);
        const encaixa =
            ultimo &&
            atual.chave - ultimo.chave <= 30 &&
            Math.abs(atual.segundo - ultimo.topo) < DEGRAU.encaixe;
        if (!encaixa) {
            if (escada.length >= 3) degraus.push(...escada);
            escada = [];
        }
        escada.push(atual);
    }
    if (escada.length >= 3) degraus.push(...escada);
    if (degraus.length === 0) return 0;

    for (const { chave, topo, segundo } of degraus) {
        const meio = (topo + segundo) / 2;
        for (const { posicao, i, y } of estacoes.get(chave)) {
            let nova;
            if (y > topo - DEGRAU.juntar) nova = y - (topo - meio);
            else if (y > segundo - DEGRAU.juntar) nova = y + (meio - segundo);
            else continue;
            posicao.getElement(i, ponto);
            ponto[1] = (nova - m[13]) / m[5];
            posicao.setElement(i, ponto);
        }
    }
    return degraus.length;
}

/**
 * Os modelos do Sketchfab chegam com o relevo (normal map) de todas as peças
 * em força 0: o arquivo vem junto, mas não aparece. Liga em força 1: as
 * letras e frisos dos pneus, a trama do carbono e as lanternas ganham relevo.
 */
function ligarRelevo(documento) {
    let ligados = 0;
    for (const material of documento.getRoot().listMaterials()) {
        if (material.getNormalTexture() && material.getNormalScale() === 0) {
            material.setNormalScale(1);
            ligados++;
        }
    }
    return ligados;
}

async function volante(documento, arquivos) {
    const copia = cloneDocument(documento);
    const cena = copia.getRoot().listScenes()[0];
    const no = copia
        .getRoot()
        .listNodes()
        .find((candidato) => candidato.getName() === 'volante');
    if (!no) return null;

    clearNodeParent(no);
    for (const filho of cena.listChildren()) {
        if (filho !== no) cena.removeChild(filho);
    }
    cena.addChild(no);

    const { min, max } = getBounds(cena);
    const centro = min.map((valor, eixo) => (valor + max[eixo]) / 2);
    const posicao = no.getTranslation();
    no.setTranslation(posicao.map((valor, eixo) => valor - centro[eixo]));

    await copia.transform(
        prune(),
        textureCompress({
            encoder: sharp,
            targetFormat: 'webp',
            resize: [1024, 1024],
            quality: 80,
        }),
    );

    const bytes = Buffer.from(await io.writeBinary(copia));
    const nome = comHash('volante.glb', bytes);
    arquivos.set(nome, bytes);
    return nome;
}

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
    const { documento, preparado } = lidos.get(carro);
    const separado = separarVolante(documento, carro);
    // Uma vez só: de novo, a crista que já é rampa mudaria a cada rodada.
    const degraus = preparado ? 0 : alisarCrista(documento);
    const relevos = ligarRelevo(documento);
    if (degraus || relevos) {
        console.log(
            `${carro}: ${degraus} degraus alisados na barbatana; relevo ligado em ${relevos} materiais`,
        );
    }
    if (separado && preparado) {
        // Os triângulos que saíram do lugar voltam para a ordem que o meshopt
        // comprime melhor.
        await documento.transform(reorder({ encoder: MeshoptEncoder, target: 'size' }));
    }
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
    return { nome, fonte, volante: await volante(documento, arquivos) };
}

/** O nome do material sem o número que o Blender põe no fim (tyre_sides.008). */
const nomeDoMaterial = (parte) => (parte.getMaterial()?.getName() ?? '').replace(/\.\d+$/, '');

/** O mínimo de triângulos de cada parte da roda de 2026, dividido pelo tamanho de cada uma. */
function minimosDaRoda(malha) {
    const minimos = new Map();
    const partes = malha.listPrimitives().filter((parte) => parte.getIndices());
    if (!partes.some((parte) => PNEU_2026.test(nomeDoMaterial(parte)))) return minimos;
    for (const [quais, total] of [
        [PNEU_2026, TRIANGULOS_DO_PNEU],
        [ARO_2026, TRIANGULOS_DO_ARO],
    ]) {
        const grupo = partes.filter((parte) => quais.test(nomeDoMaterial(parte)));
        const soma = grupo.reduce((n, parte) => n + parte.getIndices().getCount(), 0);
        for (const parte of grupo) {
            minimos.set(parte, (total * parte.getIndices().getCount()) / soma);
        }
    }
    return minimos;
}

/**
 * Simplifica cada parte da malha até a fração pedida de triângulos. O modo
 * "Permissive" deixa juntar vértices nas costuras da textura: sem ele, as
 * centenas de costuras dos carros travam a malha em ~25 mil triângulos.
 */
function simplificar(fracao) {
    return (documento) => {
        for (const malha of documento.getRoot().listMeshes()) {
            const roda = minimosDaRoda(malha);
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

                const material = nomeDoMaterial(parte);
                const minimo = Math.ceil(MINIMO_NA_RODA[material] ?? roda.get(parte) ?? 1) * 3;
                const alvo = Math.min(
                    indices.getCount(),
                    Math.max(minimo, Math.floor((indices.getCount() * fracao) / 3) * 3),
                );
                const [novos] = MeshoptSimplifier.simplify(
                    new Uint32Array(indices.getArray()),
                    pontos,
                    3,
                    alvo,
                    material === 'MAT_TIRE'
                        ? 0.0015
                        : PNEU_2026.test(material)
                          ? ERRO_DO_PNEU
                          : 0.05,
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
        simplificar(Math.min(1, (TRIANGULOS_POR_CARRO[carro] ?? TRIANGULOS_DA_LEVE) / total)),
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

// Todos os carros são lidos antes de qualquer arquivo sair: carros com a malha
// compartilhada leem o .bin da pasta de outro carro.
const lidos = new Map();
for (const carro of carros) {
    lidos.set(carro, await ler(carro));
}

for (const carro of carros) {
    const pasta = join(PASTA, carro);
    const arquivos = new Map();
    const { nome: nomeCompleta, fonte, volante: nomeVolante } = await completa(carro, arquivos);
    const { nome: nomeLeve, triangulos: tri, de } = await leve(carro, fonte, arquivos);

    const ladoAtual = existsSync(join(pasta, 'lado.webp')) ? 'lado.webp' : antes[carro]?.lado;
    const lado = readFileSync(join(pasta, ladoAtual));
    const nomeLado = comHash('lado.webp', lado);
    arquivos.set(nomeLado, lado);

    // As texturas 4K (preparar-texturas-4k.mjs) ficam como estão.
    const em4k = antes[carro]?.em4k;
    const de4k = new Set(Object.values(em4k ?? {}));

    // Sai tudo o que não é desta rodada (a não ser os créditos e o 4K).
    for (const nome of readdirSync(pasta)) {
        if (nome !== 'CREDITOS.txt' && !de4k.has(nome) && !arquivos.has(nome)) {
            rmSync(join(pasta, nome));
        }
    }
    for (const [nome, bytes] of arquivos) {
        writeFileSync(join(pasta, nome), bytes);
    }

    lista[carro] = {
        completo: nomeCompleta,
        leve: nomeLeve,
        lado: nomeLado,
        ...(nomeVolante ? { volante: nomeVolante } : {}),
        ...(em4k ? { em4k } : {}),
    };
    const kb = (nome) => Math.round(arquivos.get(nome).length / 1024);
    const binario = [...arquivos.keys()].find((nome) => nome.endsWith('.bin'));
    console.log(
        `${carro}: malha ${binario ? `${kb(binario)} KB` : 'compartilhada'}; leve ${kb(nomeLeve)} KB (${tri} de ${de} triângulos)${nomeVolante ? `; volante ${kb(nomeVolante)} KB` : ''}`,
    );
}

writeFileSync(LISTA, `${JSON.stringify(lista, null, 2)}\n`);
console.log(`Lista salva em ${LISTA}.`);

// Texturas e volantes iguais entre equipes ficam numa cópia só.
juntarRepetidos();
