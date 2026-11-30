/**
 * Serve apps/web/dist como o Render serve o site: os mesmos cabeçalhos de
 * render.yaml (CSP, cache), o fallback para index.html e compressão só para
 * texto. Os pedidos a /api vão para a API em API_URL.
 *
 * Uso: API_URL=http://127.0.0.1:3335 PORTA=5175 node scripts/servidor-de-producao.mjs
 */
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { createServer, request } from 'node:http';
import { extname, join, resolve } from 'node:path';
import { brotliCompressSync } from 'node:zlib';
import { parse } from 'yaml';

const RAIZ = resolve(import.meta.dirname, '..');
const DIST = join(RAIZ, 'dist');
const PORTA = Number(process.env.PORTA ?? 5175);
const API = new URL(process.env.API_URL ?? 'http://127.0.0.1:3335');

const render = parse(readFileSync(join(RAIZ, '../../render.yaml'), 'utf8'));
const site = render.services.find((servico) => servico.runtime === 'static');
const regras = site.headers.map(({ path, name, value }) => ({
    padrao: new RegExp(`^${path.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace('*', '.*')}$`),
    name,
    value: value.replace(/\s+/g, ' ').trim(),
}));

const TIPOS = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.svg': 'image/svg+xml',
    '.webp': 'image/webp',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.woff2': 'font/woff2',
    '.gltf': 'model/gltf+json',
    '.glb': 'model/gltf-binary',
    '.bin': 'application/octet-stream',
    '.txt': 'text/plain; charset=utf-8',
    '.webmanifest': 'application/manifest+json',
    '.ico': 'image/x-icon',
};
// O Render comprime texto; .bin, .glb e imagens vão como estão.
const TEXTO = new Set(['.html', '.js', '.css', '.json', '.svg', '.gltf', '.txt', '.webmanifest']);
const comprimidos = new Map();

createServer((pedido, resposta) => {
    const caminho = decodeURIComponent(new URL(pedido.url, 'http://site').pathname);

    if (caminho.startsWith('/api/')) {
        const repasse = request(
            {
                host: API.hostname,
                port: API.port,
                path: caminho.slice(4) + new URL(pedido.url, 'http://site').search,
                method: pedido.method,
                headers: { ...pedido.headers, host: API.host },
            },
            (daApi) => {
                resposta.writeHead(daApi.statusCode ?? 502, daApi.headers);
                daApi.pipe(resposta);
            },
        );
        repasse.on('error', () => resposta.writeHead(502).end());
        pedido.pipe(repasse);
        return;
    }

    let arquivo = join(DIST, caminho);
    if (!arquivo.startsWith(DIST) || !existsSync(arquivo) || statSync(arquivo).isDirectory()) {
        arquivo = join(DIST, 'index.html');
    }

    const extensao = extname(arquivo);
    const cabecalhos = { 'Content-Type': TIPOS[extensao] ?? 'application/octet-stream' };
    for (const { padrao, name, value } of regras) {
        if (padrao.test(caminho)) {
            cabecalhos[name] = value;
        }
    }

    if (TEXTO.has(extensao) && /\bbr\b/.test(pedido.headers['accept-encoding'] ?? '')) {
        if (!comprimidos.has(arquivo)) {
            comprimidos.set(arquivo, brotliCompressSync(readFileSync(arquivo)));
        }
        resposta.writeHead(200, { ...cabecalhos, 'Content-Encoding': 'br' });
        resposta.end(comprimidos.get(arquivo));
        return;
    }

    resposta.writeHead(200, cabecalhos);
    createReadStream(arquivo).pipe(resposta);
}).listen(PORTA, '127.0.0.1');
