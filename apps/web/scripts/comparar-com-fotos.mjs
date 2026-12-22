/* global document, window */
/**
 * Conferência do 3D com fotos de verdade: para cada lugar da lista, tira um print da
 * corrida 3D com a câmera parada no mesmo ponto da foto (?fotoDe=s,lado,altura,rumo,fov)
 * e monta lado a lado com a foto (Wikimedia Commons). Serve para acertar cor, luz,
 * largura da pista, muros e vegetação olhando a mesma cena.
 *
 * As fotos são baixadas na hora para a pasta de saída e NÃO vão para o repositório
 * (cada uma tem a sua licença, mostrada embaixo do quadro).
 *
 * Rodar de apps/web, com o site no ar (pnpm dev ou pnpm preview):
 *   node scripts/comparar-com-fotos.mjs [endereço] [pasta de saída] [lista.json]
 * Padrões: http://localhost:5173, comparacao/ e a LISTA abaixo.
 * Cada item da lista: { pista, nome, arquivo (nome no Commons), s, lado, altura, rumo, fov,
 * nivel?, hora?, chuva? }. Acerte s/lado/rumo até a curva bater com a foto.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';

const [, , ENDERECO = 'http://localhost:5173', SAIDA = 'comparacao', ARQUIVO_DA_LISTA] =
    process.argv;

const LISTA = ARQUIVO_DA_LISTA
    ? JSON.parse(readFileSync(ARQUIVO_DA_LISTA, 'utf8'))
    : [
          {
              pista: 'spa',
              nome: 'Eau Rouge, de baixo',
              arquivo: 'Eau_Rouge_at_Spa_Francorchamps.jpg',
              s: 960,
              lado: -9,
              altura: 1.7,
              rumo: 8,
              fov: 38,
          },
          {
              pista: 'spa',
              nome: 'Eau Rouge e Raidillon (corrida)',
              arquivo:
                  'Eau_Rouge_F1_2007,_Spa,_Francorchamps,_Stavelot,_Walloon,_Belgium_-_panoramio.jpg',
              s: 930,
              lado: -14,
              altura: 4,
              rumo: 15,
              fov: 34,
          },
          {
              pista: 'spa',
              nome: 'Eau Rouge vazia (inverno)',
              arquivo: 'EauRougeInTheSnow.jpg',
              s: 990,
              lado: 9,
              altura: 1.7,
              rumo: -12,
              fov: 42,
              nivel: 'ultra',
          },
          {
              pista: 'albert_park',
              nome: 'Albert Park, classificação',
              arquivo: 'JB17.jpg',
              s: 1300,
              lado: 12,
              altura: 1.6,
              rumo: -70,
              fov: 22,
          },
      ];

const AGENTE = 'DRS-comparacao/1.0 (script de conferencia visual)';
/** Endereço do arquivo original no Commons (a pasta vem do md5 do nome). */
function enderecoDaFoto(arquivo) {
    const nome = arquivo.replace(/ /g, '_');
    const md5 = createHash('md5').update(nome).digest('hex');
    return `https://upload.wikimedia.org/wikipedia/commons/${md5[0]}/${md5.slice(0, 2)}/${encodeURIComponent(nome)}`;
}
async function licencaDaFoto(arquivo) {
    try {
        const r = await fetch(
            `https://commons.wikimedia.org/w/api.php?action=query&format=json&titles=File:${encodeURIComponent(arquivo)}&prop=imageinfo&iiprop=extmetadata&iiextmetadatafilter=LicenseShortName|Artist`,
            { headers: { 'User-Agent': AGENTE } },
        );
        const d = await r.json();
        const p = Object.values(d.query.pages)[0];
        const m = p.imageinfo[0].extmetadata;
        const autor = (m.Artist?.value ?? '').replace(/<[^>]+>/g, '').trim();
        return `${m.LicenseShortName?.value ?? '?'}${autor ? ` · ${autor}` : ''}`;
    } catch {
        return 'licença: ver a página do arquivo no Commons';
    }
}

const pasta = resolve(SAIDA);
mkdirSync(pasta, { recursive: true });
const navegador = await chromium.launch({
    executablePath: process.env.CHROMIUM,
    args: ['--use-gl=angle', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'],
});
const pagina = await navegador.newPage({ viewport: { width: 1280, height: 720 } });
for (const [k, item] of LISTA.entries()) {
    const id = `${String(k + 1).padStart(2, '0')}-${item.pista}`;
    // 1. A foto de verdade.
    const foto = join(pasta, `${id}-foto.jpg`);
    if (!existsSync(foto)) {
        const r = await fetch(enderecoDaFoto(item.arquivo), { headers: { 'User-Agent': AGENTE } });
        if (!r.ok) {
            console.log(`${id}: foto não baixou (${r.status})`);
            continue;
        }
        writeFileSync(foto, Buffer.from(await r.arrayBuffer()));
    }
    const licenca = await licencaDaFoto(item.arquivo);
    // 2. O mesmo lugar no 3D, sem HUD.
    const busca = new URLSearchParams({
        pista: item.pista,
        gravar: '1',
        nivel: item.nivel ?? 'alto',
        camera: 'chase',
        fotoDe: [item.s, item.lado, item.altura, item.rumo, item.fov].join(','),
    });
    if (item.hora) busca.set('hora', item.hora);
    if (item.chuva) busca.set('chuva', '1');
    await pagina.goto(`${ENDERECO}/primeira-pessoa.html?${busca}`);
    await pagina.waitForFunction(() => document.body.dataset.pronto === '1', null, {
        timeout: 240000,
    });
    // As fotos (céu, texturas) chegam depois da largada.
    await pagina.waitForTimeout(6000);
    for (let n = 0; n < 4; n += 1) await pagina.evaluate(() => window.passo());
    await pagina.addStyleTag({ content: 'body > *:not(canvas){display:none!important}' });
    await pagina.evaluate(() => window.passo());
    const nosso = join(pasta, `${id}-3d.jpg`);
    await pagina.screenshot({ path: nosso, type: 'jpeg', quality: 90 });
    // 3. Lado a lado.
    const html = `<html><body style="margin:0;background:#111;color:#ddd;font:14px system-ui">
    <div style="display:flex;gap:8px;padding:8px">
      <figure style="margin:0;flex:1"><img src="file://${foto}" style="width:100%;height:540px;object-fit:cover"><figcaption>Foto: ${item.nome} — ${licenca}</figcaption></figure>
      <figure style="margin:0;flex:1"><img src="file://${nosso}" style="width:100%;height:540px;object-fit:cover"><figcaption>DRS 3D (${busca.get('nivel')}): ${busca.get('fotoDe')}</figcaption></figure>
    </div></body></html>`;
    const montagem = join(pasta, `${id}.html`);
    writeFileSync(montagem, html);
    const quadro = await navegador.newPage({ viewport: { width: 1920, height: 600 } });
    await quadro.goto(`file://${montagem}`);
    await quadro.screenshot({
        path: join(pasta, `${id}-lado-a-lado.jpg`),
        type: 'jpeg',
        quality: 88,
    });
    await quadro.close();
    console.log(`${id}: ${item.nome} ok`);
}
await navegador.close();
