/**
 * Deixa uma cópia só de cada arquivo repetido entre os carros de
 * public/modelos (texturas e volantes iguais em várias equipes). A cópia fica
 * na pasta do primeiro carro, em ordem alfabética, e os outros apontam para
 * ela (../a526/volante.d86c6e2e.glb). Como cada endereço é baixado uma vez,
 * o navegador não baixa a mesma textura de novo ao trocar de equipe.
 *
 * O .gltf que muda de conteúdo ganha um nome novo (o hash dele muda), e
 * src/features/garagem/arquivos-dos-modelos.json é atualizado.
 *
 * Roda sozinho no fim de preparar-modelos.mjs, ou à mão:
 * pnpm --filter @drs/web juntar-repetidos
 */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const RAIZ = resolve(import.meta.dirname, '..');
const PASTA = join(RAIZ, 'public/modelos');
const LISTA = join(RAIZ, 'src/features/garagem/arquivos-dos-modelos.json');

const hashDe = (bytes) => createHash('sha256').update(bytes).digest('hex');

/** Troca o hash do nome: rb22.3f9a1c2e.gltf → rb22.<novo>.gltf. */
function comHashNovo(nome, bytes) {
    const partes = nome.split('.');
    partes.splice(-2, 1, hashDe(bytes).slice(0, 8));
    return partes.join('.');
}

export function juntarRepetidos() {
    const lista = JSON.parse(readFileSync(LISTA, 'utf8'));
    const carros = Object.keys(lista).sort();

    // Conteúdo → primeira cópia (carro/arquivo).
    const original = new Map();
    // carro/arquivo repetido → caminho relativo da cópia que fica.
    const trocas = new Map();
    for (const carro of carros) {
        for (const nome of readdirSync(join(PASTA, carro)).sort()) {
            if (nome === 'CREDITOS.txt' || nome.endsWith('.gltf')) continue;
            const caminho = join(PASTA, carro, nome);
            if (!statSync(caminho).isFile()) continue;
            const hash = hashDe(readFileSync(caminho));
            const primeiro = original.get(hash);
            if (!primeiro) {
                original.set(hash, `${carro}/${nome}`);
            } else if (primeiro.split('/')[0] !== carro) {
                trocas.set(`${carro}/${nome}`, `../${primeiro}`);
            }
        }
    }

    let economia = 0;
    for (const carro of carros) {
        const arquivos = lista[carro];
        const novo = (nome) => trocas.get(`${carro}/${nome}`) ?? nome;

        const caminhoDoGltf = join(PASTA, carro, arquivos.completo);
        const gltf = JSON.parse(readFileSync(caminhoDoGltf, 'utf8'));
        let mudou = false;
        for (const item of [...(gltf.images ?? []), ...(gltf.buffers ?? [])]) {
            if (item.uri && trocas.has(`${carro}/${item.uri}`)) {
                item.uri = novo(item.uri);
                mudou = true;
            }
        }
        if (mudou) {
            const bytes = Buffer.from(JSON.stringify(gltf));
            const nome = comHashNovo(arquivos.completo, bytes);
            writeFileSync(join(PASTA, carro, nome), bytes);
            if (nome !== arquivos.completo) rmSync(caminhoDoGltf);
            arquivos.completo = nome;
        }

        for (const chave of ['leve', 'lado', 'volante']) {
            arquivos[chave] = novo(arquivos[chave]);
        }
        if (arquivos.em4k) {
            for (const material of Object.keys(arquivos.em4k)) {
                arquivos.em4k[material] = novo(arquivos.em4k[material]);
            }
        }
    }

    for (const repetido of trocas.keys()) {
        const caminho = join(PASTA, repetido);
        economia += statSync(caminho).size;
        rmSync(caminho);
    }

    writeFileSync(LISTA, `${JSON.stringify(lista, null, 2)}\n`);
    console.log(
        `${trocas.size} arquivos repetidos apontados para a primeira cópia (${(economia / 1e6).toFixed(1)} MB a menos).`,
    );
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
    juntarRepetidos();
}
