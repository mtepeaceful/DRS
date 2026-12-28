import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
// @ts-expect-error script em JavaScript, sem tipos
import { original, semEval } from '../scripts/preparar-basis.mjs';

const WEB = resolve(import.meta.dirname, '..');
const BASIS = join(WEB, 'public/corrida3d/basis');

// Abre uma textura da corrida num Node que, como a CSP, proíbe código a partir de texto.
const ABRIR = `
const fs = require('node:fs');
const [basis, textura] = process.argv.slice(1);
const criar = new (require('node:module'))('basis');
criar._compile(fs.readFileSync(basis + '/basis_transcoder.js', 'utf8') + ';module.exports = BASIS;', 'basis.js');
criar.exports({ wasmBinary: fs.readFileSync(basis + '/basis_transcoder.wasm') }).then((m) => {
  m.initializeBasis();
  const arquivo = new m.KTX2File(new Uint8Array(fs.readFileSync(textura)));
  if (!arquivo.isValid() || !arquivo.startTranscoding()) throw new Error('não abriu');
  const RGBA32 = 13;
  const saida = new Uint8Array(arquivo.getImageTranscodedSizeInBytes(0, 0, 0, RGBA32));
  if (!arquivo.transcodeImage(saida, 0, 0, 0, RGBA32, 0, -1, -1)) throw new Error('não decodificou');
  const cores = new Set(saida.subarray(0, 40000)).size;
  console.log(JSON.stringify({ largura: arquivo.getWidth(), cores }));
  arquivo.close();
  arquivo.delete();
});
`;

describe('decodificador das texturas da corrida', () => {
  it('é o do three.js instalado (rode node scripts/preparar-basis.mjs ao atualizar o three)', () => {
    expect(readFileSync(join(BASIS, 'basis_transcoder.js'), 'utf8')).toBe(
      semEval(original('basis_transcoder.js').toString('utf8')),
    );
    expect(
      readFileSync(join(BASIS, 'basis_transcoder.wasm')).equals(
        original('basis_transcoder.wasm') as Buffer,
      ),
    ).toBe(true);
  });

  it.each(['grama_cor', 'asfalto_normal', 'coniferas'])('abre %s sem eval', (nome) => {
    const { status, stdout, stderr } = spawnSync(
      process.execPath,
      [
        '--disallow-code-generation-from-strings',
        '-e',
        ABRIR,
        BASIS,
        join(WEB, `public/corrida3d/texturas/${nome}.ktx2`),
      ],
      { encoding: 'utf8' },
    );
    // Só o fim: o erro do Node repete o decodificador inteiro.
    expect(status, stderr.slice(-300)).toBe(0);
    const { largura, cores } = JSON.parse(stdout) as { largura: number; cores: number };
    expect(largura).toBeGreaterThan(0);
    expect(cores).toBeGreaterThan(1);
  });

  it('a CSP do site deixa criar o worker', () => {
    const { services } = parse(readFileSync(join(WEB, '../../render.yaml'), 'utf8')) as {
      services: { headers?: { name: string; value: string }[] }[];
    };
    const csp = services
      .flatMap(({ headers = [] }) => headers)
      .find(({ name }) => name === 'Content-Security-Policy');
    expect(csp?.value).toMatch(/worker-src 'self' blob:;/);
  });
});
