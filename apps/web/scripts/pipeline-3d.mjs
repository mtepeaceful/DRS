/**
 * Converte e otimiza modelos 3D para a web.
 *
 * Etapa 1: .blend, .fbx e .obj viram .glb pelo Blender (converter-para-glb.py);
 * .gltf vira .glb pelo gltf-transform, sem mudar nada. O .glb pula esta etapa.
 *
 * Etapa 2, com o gltf-transform:
 * - dedup e prune, sem juntar malhas nem materiais: todo nó, malha e material
 *   continua com o nome dele;
 * - texturas em WebP de qualidade 92. A cor (baseColor), onde ficam a pintura e
 *   os patrocínios, vai até 4096 px; as outras, até 2048. Nada é ampliado, e
 *   nenhuma textura cai para menos que isso;
 * - malha comprimida em Draco (ou em meshopt, com --malha=meshopt).
 *
 * No fim confere se algum nome sumiu e mostra o relatório de cada carro.
 *
 * Uso: pnpm --filter @drs/web pipeline-3d [entrada] [saída] [opções]
 *   entrada          padrão: modelos-3d/entrada, na raiz do repositório (lê as subpastas)
 *   saída            padrão: modelos-3d/saida
 *   --qualidade=92   qualidade do WebP, de 1 a 100
 *   --malha=draco    draco ou meshopt
 *   --blender=...    caminho do Blender, se ele não for achado sozinho
 *
 * O site só abre Draco com o DRACOLoader ligado: docs/pipeline-3d.md.
 */
import { execFile } from 'node:child_process';
import {
    copyFileSync,
    existsSync,
    mkdirSync,
    mkdtempSync,
    readdirSync,
    readFileSync,
    rmSync,
    statSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, promisify } from 'node:util';
import { Logger, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { listTextureSlots } from '@gltf-transform/functions';
import draco3d from 'draco3dgltf';
import { MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';

const executar = promisify(execFile);

const RAIZ = resolve(import.meta.dirname, '../../..');
const CONVERSOR = join(import.meta.dirname, 'converter-para-glb.py');
const CLI = join(
    dirname(fileURLToPath(import.meta.resolve('@gltf-transform/cli'))),
    '../bin/cli.js',
);

const DO_BLENDER = new Set(['.blend', '.fbx', '.obj']);
const FORMATOS = new Set([...DO_BLENDER, '.gltf', '.glb']);

const LIMITE_DA_COR = 4096;
const LIMITE_DAS_OUTRAS = 2048;

// Posição em 16 bits: os adesivos ficam a menos de 1 mm da carroceria, e com
// menos precisão os dois se misturam. UV em 16: em 12, o padrão, o erro chega a
// um pixel inteiro numa textura de 4096 e entorta as letras.
const PRECISAO = [
    ['--quantize-position', '16'],
    ['--quantize-texcoord', '16'],
    ['--quantize-normal', '12'],
].flat();

// Nomes que não dizem que carro é: vale o da pasta.
const SEM_NOME = /^(scene|source|untitled|model|modelo|car|textures)$/i;

const mb = (bytes) => `${(bytes / 1024 / 1024).toFixed(2)} MB`;
const milhar = (numero) => numero.toLocaleString('pt-BR');

const { values: opcoes, positionals } = parseArgs({
    // O pnpm repassa o -- que separa as opções dele das do script.
    args: process.argv.slice(2).filter((item) => item !== '--'),
    allowPositionals: true,
    options: {
        qualidade: { type: 'string', default: '92' },
        malha: { type: 'string', default: 'draco' },
        blender: { type: 'string', default: process.env.BLENDER },
    },
});
// O pnpm roda o script dentro de apps/web; os caminhos valem a partir de onde a pessoa está.
const aqui = process.env.INIT_CWD ?? process.cwd();
const ENTRADA = positionals[0] ? resolve(aqui, positionals[0]) : join(RAIZ, 'modelos-3d/entrada');
const SAIDA = positionals[1] ? resolve(aqui, positionals[1]) : join(RAIZ, 'modelos-3d/saida');
const QUALIDADE = Number(opcoes.qualidade);

function parar(motivo) {
    console.error(motivo);
    process.exit(1);
}
if (!(QUALIDADE >= 1 && QUALIDADE <= 100)) parar('--qualidade vai de 1 a 100.');
if (!['draco', 'meshopt'].includes(opcoes.malha)) parar('--malha aceita draco ou meshopt.');
if (!existsSync(ENTRADA)) parar(`A pasta de entrada não existe: ${ENTRADA}`);
if (ENTRADA === SAIDA) parar('A saída precisa ser outra pasta: os originais não são alterados.');

const gltfTransform = (...args) =>
    executar(process.execPath, [CLI, ...args], { maxBuffer: 64 * 1024 * 1024 });

function acharModelos(pasta) {
    return readdirSync(pasta, { withFileTypes: true })
        .sort((a, b) => a.name.localeCompare(b.name))
        .flatMap((item) => {
            const caminho = join(pasta, item.name);
            if (caminho === SAIDA) return [];
            if (item.isDirectory()) return acharModelos(caminho);
            return FORMATOS.has(extname(item.name).toLowerCase()) ? [caminho] : [];
        });
}

/** Um nome de saída por arquivo, sem dois iguais. */
function darNomes(arquivos) {
    const usados = new Set();
    return arquivos.map((arquivo) => {
        const formato = extname(arquivo).toLowerCase();
        const pastas = relative(ENTRADA, dirname(arquivo)).split(sep).filter(Boolean);
        const candidatos = [basename(arquivo, extname(arquivo)), ...pastas.reverse()];
        const base = candidatos.find((nome) => !SEM_NOME.test(nome)) ?? candidatos[0];
        let nome = base;
        if (usados.has(nome.toLowerCase())) nome = `${base}-${formato.slice(1)}`;
        for (let i = 2; usados.has(nome.toLowerCase()); i++) nome = `${base}-${i}`;
        usados.add(nome.toLowerCase());
        return { arquivo, formato, nome };
    });
}

let blenderAchado;
async function acharBlender() {
    if (blenderAchado) return blenderAchado;
    const doWindows = join(process.env.ProgramFiles ?? 'C:\\Program Files', 'Blender Foundation');
    const candidatos = opcoes.blender
        ? [opcoes.blender]
        : [
              'blender',
              '/Applications/Blender.app/Contents/MacOS/Blender',
              // A versão mais nova primeiro.
              ...(existsSync(doWindows) ? readdirSync(doWindows) : [])
                  .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }))
                  .map((versao) => join(doWindows, versao, 'blender.exe')),
          ];
    for (const candidato of candidatos) {
        try {
            await executar(candidato, ['--version']);
            blenderAchado = candidato;
            return candidato;
        } catch {
            // Não é este.
        }
    }
    throw new Error(
        'precisa do Blender (blender.org). Se já está instalado, passe --blender="caminho do blender".',
    );
}

/** Etapa 1: qualquer formato vira .glb. Devolve o caminho dele e os avisos. */
async function converter({ arquivo, formato }, pasta) {
    if (formato === '.glb') return { glb: arquivo, avisos: [] };
    const glb = join(pasta, 'convertido.glb');
    if (formato === '.gltf') {
        await gltfTransform('copy', arquivo, glb);
        return { glb, avisos: [] };
    }

    const avisos = join(pasta, 'avisos.json');
    const blender = await acharBlender();
    let conversa;
    try {
        const { stdout, stderr } = await executar(
            blender,
            [
                ...['--background', '--factory-startup', '--disable-autoexec'],
                ...['--python-exit-code', '1', '--python', CONVERSOR, '--', arquivo, glb, avisos],
            ],
            { maxBuffer: 64 * 1024 * 1024 },
        );
        conversa = stdout + stderr;
    } catch (erro) {
        conversa = `${erro.stdout ?? ''}${erro.stderr ?? erro.message}`;
    }
    if (!existsSync(glb) || !existsSync(avisos)) {
        throw new Error(
            `o Blender não converteu:\n${conversa.trim().split('\n').slice(-8).join('\n')}`,
        );
    }
    return { glb, avisos: JSON.parse(readFileSync(avisos, 'utf8')) };
}

await MeshoptDecoder.ready;
const io = new NodeIO()
    .setLogger(new Logger(Logger.Verbosity.ERROR))
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({
        'draco3d.decoder': await draco3d.createDecoderModule(),
        'draco3d.encoder': await draco3d.createEncoderModule(),
        'meshopt.decoder': MeshoptDecoder,
    });

/**
 * Diminui sem perder a cor que está embaixo do transparente. Ao reduzir, o
 * sharp apaga essa cor, mas muitos carros guardam outra coisa na transparência
 * e o material a ignora: a pintura sairia preta.
 */
async function reduzir(imagem, { width, height, hasAlpha }, limite) {
    const escala = limite / Math.max(width, height);
    const [largura, altura] = [width, height].map((lado) => Math.max(1, Math.round(lado * escala)));
    const menor = (origem) => origem.resize(largura, altura, { fit: 'fill', kernel: 'lanczos3' });
    if (!hasAlpha)
        return menor(sharp(imagem, { ignoreIcc: true }))
            .png()
            .toBuffer();

    // Em duas passadas: numa só, o sharp reduz antes de tirar a transparência.
    const cor = await sharp(imagem, { ignoreIcc: true })
        .toColourspace('srgb')
        .removeAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });
    const alfa = await menor(sharp(imagem).extractChannel('alpha')).raw().toBuffer();
    return sharp(
        await menor(sharp(cor.data, { raw: cor.info }))
            .png()
            .toBuffer(),
    )
        .joinChannel(alfa, { raw: { width: largura, height: altura, channels: 1 } })
        .png()
        .toBuffer();
}

/** O gltf-transform não separa a cor das outras ao reduzir nem protege a borda dos logos. */
async function comprimirTexturas(entrada, saida) {
    const documento = await io.read(entrada);
    const relatorio = [];
    for (const [i, textura] of documento.getRoot().listTextures().entries()) {
        const original = Buffer.from(textura.getImage() ?? []);
        const usos = listTextureSlots(textura).map((uso) => uso.replace(/Texture$/, ''));
        const nome = textura.getName() || textura.getURI() || `textura ${i}`;
        const linha = { nome, usos, antes: original.length, depois: original.length };
        relatorio.push(linha);
        if (!/^image\/(png|jpeg|webp)$/.test(textura.getMimeType())) {
            linha.nota = `${textura.getMimeType()}, sem mudança`;
            continue;
        }

        const dados = await sharp(original).metadata();
        const limite = usos.includes('baseColor') ? LIMITE_DA_COR : LIMITE_DAS_OUTRAS;
        const maior = Math.max(dados.width, dados.height);
        const novo = Math.min(maior, limite);
        linha.tamanho = maior > novo ? `${maior} → ${novo} px` : `${maior} px`;
        // Comprimir de novo o que já é WebP só tira qualidade.
        if (dados.format === 'webp' && maior <= limite) continue;

        const imagem = maior > limite ? await reduzir(original, dados, limite) : original;
        // smartSubsample: sem ele, a borda de um logo colorido sai borrada.
        // exact: guarda a cor embaixo do transparente (veja reduzir).
        const webp = (extra) =>
            sharp(imagem, { ignoreIcc: true })
                .webp({ effort: 5, exact: true, ...extra })
                .toBuffer();
        let melhor = await webp({ quality: QUALIDADE, alphaQuality: 100, smartSubsample: true });
        // Desenho chapado costuma ficar menor sem perda nenhuma do que com perda.
        if (dados.format !== 'jpeg') {
            const semPerda = await webp({ lossless: true });
            if (semPerda.length <= melhor.length) {
                melhor = semPerda;
                linha.nota = 'sem perda';
            }
        }
        textura.setImage(melhor).setMimeType('image/webp');
        if (textura.getURI()) textura.setURI(textura.getURI().replace(/\.\w+$/, '.webp'));
        linha.depois = melhor.length;
    }

    const extensoes = documento.getRoot().listExtensionsUsed();
    // A compressão da malha que veio no arquivo sai; a nova entra no próximo passo.
    for (const extensao of extensoes) {
        if (/draco|meshopt/.test(extensao.extensionName)) extensao.dispose();
    }
    if (relatorio.length > 0) {
        const WebP = ALL_EXTENSIONS.find(({ EXTENSION_NAME: n }) => n === 'EXT_texture_webp');
        documento.createExtension(WebP).setRequired(true);
    }
    await io.write(saida, documento);
    return relatorio;
}

/** Etapa 2. */
async function otimizar(entrada, pasta) {
    const passo = (nome) => join(pasta, `${nome}.glb`);
    // Juntar malhas ou materiais iguais apagaria o nome de um deles.
    await gltfTransform(
        ...['dedup', entrada, passo('dedup')],
        ...['--meshes', 'false', '--materials', 'false'],
    );
    await gltfTransform(
        ...['prune', passo('dedup'), passo('prune')],
        ...['--keep-leaves', 'true', '--keep-solid-textures', 'true', '--keep-attributes', 'false'],
    );
    const texturas = await comprimirTexturas(passo('prune'), passo('texturas'));
    await gltfTransform(opcoes.malha, passo('texturas'), passo('final'), ...PRECISAO);
    return { pronto: passo('final'), texturas };
}

/** O JSON de um .glb, sem abrir a malha. */
function lerJson(caminho) {
    const bytes = readFileSync(caminho);
    if (bytes.toString('latin1', 0, 4) !== 'glTF') throw new Error('o arquivo não é um .glb.');
    return JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)));
}

function triangulosDa(json, malha) {
    return json.meshes[malha].primitives.reduce((total, { mode = 4, indices, attributes }) => {
        const pontos = json.accessors[indices ?? attributes.POSITION].count;
        // 4 = triângulos soltos; 5 e 6 = tira e leque.
        return total + (mode === 4 ? pontos / 3 : mode > 4 ? pontos - 2 : 0);
    }, 0);
}

function resumir(caminho) {
    const json = lerJson(caminho);
    const nos = json.nodes ?? [];
    const comNome = (lista) => (lista ?? []).map(({ name }) => name).filter(Boolean);
    return {
        json,
        nos: comNome(nos),
        malhas: comNome(json.meshes),
        materiais: comNome(json.materials),
        poligonos: nos.reduce(
            (total, { mesh }) => total + (mesh === undefined ? 0 : triangulosDa(json, mesh)),
            0,
        ),
    };
}

/** Os nomes de antes que não estão mais lá, contando os repetidos. */
function sumiram(antes, depois) {
    const sobra = [...depois];
    return antes.filter((nome) => {
        const i = sobra.indexOf(nome);
        if (i >= 0) sobra.splice(i, 1);
        return i < 0;
    });
}

// O three.js troca espaço por _ e tira [].:/ dos nomes (PropertyBinding.sanitizeNodeName).
const nomeNoThree = (nome) => nome.replace(/\s/g, '_').replace(/[[\].:/]/g, '');

function arvore(json) {
    const linhas = [];
    const visitar = (i, nivel) => {
        const { name = '(sem nome)', mesh, children = [] } = json.nodes[i];
        let linha = `${'  '.repeat(nivel)}- ${name}`;
        if (nomeNoThree(name) !== name) linha += `  (no three.js: ${nomeNoThree(name)})`;
        if (mesh !== undefined) {
            const { name: malha, primitives } = json.meshes[mesh];
            const materiais = primitives.map(
                ({ material }) => json.materials?.[material]?.name ?? 'sem material',
            );
            linha += `  [malha ${malha && malha !== name ? `${malha}, ` : ''}${milhar(triangulosDa(json, mesh))} polígonos; ${[...new Set(materiais)].join(', ')}]`;
        }
        linhas.push(linha);
        for (const filho of children) visitar(filho, nivel + 1);
    };
    for (const cena of json.scenes ?? []) for (const no of cena.nodes ?? []) visitar(no, 1);
    return linhas;
}

/** O .gltf não vem sozinho: o tamanho dele inclui o .bin e as texturas. */
function pesoOriginal({ arquivo, formato }) {
    let total = statSync(arquivo).size;
    if (formato === '.gltf') {
        const { buffers = [], images = [] } = JSON.parse(readFileSync(arquivo, 'utf8'));
        const uris = [...buffers, ...images].map(({ uri }) => uri);
        for (const uri of new Set(uris.filter((item) => item && !item.startsWith('data:')))) {
            total += statSync(join(dirname(arquivo), decodeURIComponent(uri))).size;
        }
    }
    return total;
}

function mostrar(modelo, { peso, convertido, final, antes, depois, texturas, avisos }) {
    const corte = Math.round((1 - final / Math.max(peso, convertido)) * 100);
    console.log(`\n━━ ${modelo.nome} ━━`);
    console.log(`Formato original: ${modelo.formato}`);
    console.log(
        `Tamanho: ${mb(peso)}${modelo.formato === '.glb' ? '' : ` (${mb(convertido)} em .glb)`} → ${mb(final)} (${corte}% menor)`,
    );
    console.log(
        `Polígonos: ${milhar(depois.poligonos)}${antes.poligonos === depois.poligonos ? '' : ` (eram ${milhar(antes.poligonos)})`}`,
    );
    const { author, license } = depois.json.asset.extras ?? {};
    if (author || license)
        console.log(`Autor e licença: ${[author, license].filter(Boolean).join('; ')}`);
    if (texturas.length) console.log('Texturas:');
    for (const { nome, usos, tamanho, antes: de, depois: para, nota } of texturas) {
        const detalhe = [usos.join(' + '), tamanho, nota].filter(Boolean).join(', ');
        console.log(`  - ${nome}: ${mb(de)} → ${mb(para)} (${detalhe})`);
    }
    console.log(`Nós e malhas (${depois.json.nodes?.length ?? 0} nós):`);
    console.log(arvore(depois.json).join('\n'));
    for (const aviso of avisos) console.log(`⚠ ${aviso}`);
}

async function preparar(modelo) {
    const pasta = mkdtempSync(join(tmpdir(), 'pipeline-3d-'));
    try {
        const { glb, avisos } = await converter(modelo, pasta);
        const { pronto, texturas } = await otimizar(glb, pasta);
        const antes = resumir(glb);
        const depois = resumir(pronto);
        for (const [tipo, lista] of [
            ['nós', 'nos'],
            ['malhas', 'malhas'],
            ['materiais', 'materiais'],
        ]) {
            const perdidos = sumiram(antes[lista], depois[lista]);
            if (perdidos.length) avisos.push(`${tipo} que sumiram: ${perdidos.join(', ')}`);
        }
        if (/-ND/i.test(antes.json.asset.extras?.license ?? '')) {
            avisos.push('a licença (ND) não deixa publicar versão modificada: não use no site');
        }
        if (texturas.length === 0) avisos.push('nenhuma textura: confira se vieram com o arquivo');

        const resultado = {
            peso: pesoOriginal(modelo),
            convertido: statSync(glb).size,
            final: statSync(pronto).size,
            ...{ antes, depois, texturas, avisos },
        };
        copyFileSync(pronto, join(SAIDA, `${modelo.nome}.glb`));
        mostrar(modelo, resultado);
        return { modelo, ...resultado };
    } finally {
        rmSync(pasta, { recursive: true, force: true });
    }
}

const modelos = darNomes(acharModelos(ENTRADA));
if (modelos.length === 0)
    parar(`Nenhum modelo em ${ENTRADA}. Formatos: ${[...FORMATOS].join(' ')}`);
mkdirSync(SAIDA, { recursive: true });

const prontos = [];
const falhas = [];
for (const modelo of modelos) {
    console.log(`\nPreparando ${relative(ENTRADA, modelo.arquivo)}...`);
    try {
        prontos.push(await preparar(modelo));
    } catch (erro) {
        falhas.push(modelo);
        console.error(`✗ ${modelo.nome}: ${(erro.stderr || erro.stdout || erro.message).trim()}`);
    }
}

console.log('\n━━ Resumo ━━');
for (const { modelo, peso, final, depois, avisos } of prontos) {
    const alerta = avisos.length ? `, ${avisos.length} aviso(s)` : '';
    console.log(
        `✓ ${modelo.nome}.glb (${modelo.formato}): ${mb(peso)} → ${mb(final)}, ${milhar(depois.poligonos)} polígonos${alerta}`,
    );
}
for (const { nome, formato } of falhas) console.log(`✗ ${nome} (${formato}): não ficou pronto`);
console.log(`Arquivos em ${SAIDA}`);
if (falhas.length) process.exitCode = 1;
