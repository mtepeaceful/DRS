/**
 * Depois do build, copia as respostas da API para as páginas principais em
 * dist/dados-iniciais.json (lido por src/shared/api/dados-iniciais.ts). Assim
 * a primeira visita mostra dados na hora, mesmo se a API estiver acordando.
 *
 * Sem VITE_API_URL (CI, máquina local) ou com a API fora do ar, o build segue
 * sem a cópia e o site funciona como antes.
 *
 * Uso: VITE_API_URL=https://... node scripts/copiar-dados-iniciais.mjs
 */
import { writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const CAMINHOS = [
    '/painel',
    '/calendario',
    '/temporada/pilotos',
    '/historia/campeoes',
    '/equipes',
    '/pilotos?pagina=1&porPagina=50',
];
// A primeira chamada pode pegar a API dormindo (até ~90 s para acordar).
const ESPERA_MAXIMA_MS = 120_000;
const DESTINO = join(resolve(import.meta.dirname, '..'), 'dist', 'dados-iniciais.json');

const base = process.env.VITE_API_URL?.replace(/\/$/, '');

if (!base) {
    console.log('dados iniciais: sem VITE_API_URL, nada copiado.');
    process.exit(0);
}

async function buscar(caminho) {
    const resposta = await fetch(`${base}${caminho}`, {
        signal: AbortSignal.timeout(ESPERA_MAXIMA_MS),
    });

    if (!resposta.ok) {
        throw new Error(`HTTP ${resposta.status}`);
    }

    return resposta.json();
}

try {
    await buscar('/health');
} catch (erro) {
    console.warn(`dados iniciais: a API não acordou (${erro.message}), nada copiado.`);
    process.exit(0);
}

const respostas = {};

for (const caminho of CAMINHOS) {
    try {
        respostas[caminho] = await buscar(caminho);
    } catch (erro) {
        console.warn(`dados iniciais: ${caminho} ficou de fora (${erro.message}).`);
    }
}

writeFileSync(DESTINO, JSON.stringify({ quando: Date.now(), respostas }));
console.log(`dados iniciais: ${Object.keys(respostas).length} de ${CAMINHOS.length} copiados.`);
