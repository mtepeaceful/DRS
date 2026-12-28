import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import lista from '../src/features/garagem/arquivos-dos-modelos.json';

const PASTA = resolve(import.meta.dirname, '../public/modelos');

describe('arquivos dos carros 3D', () => {
  it('tem a lista em dia com public/modelos (rode pnpm preparar-modelos ao trocar um carro)', () => {
    const pastas = readdirSync(PASTA, { withFileTypes: true })
      .filter((item) => item.isDirectory())
      .map((item) => item.name)
      .sort();

    expect(Object.keys(lista).sort()).toEqual(pastas);
  });

  it.each(Object.entries(lista))('%s: todo arquivo citado existe', (carro, arquivos) => {
    const { em4k = {}, ...principais } = arquivos as typeof arquivos & {
      em4k?: Record<string, string>;
    };
    for (const nome of [...Object.values(principais), ...Object.values(em4k)]) {
      expect(existsSync(join(PASTA, carro, nome)), nome).toBe(true);
    }

    const gltf = JSON.parse(readFileSync(join(PASTA, carro, arquivos.completo), 'utf8')) as {
      buffers: { uri?: string }[];
      images?: { uri?: string }[];
    };
    for (const { uri } of [...gltf.buffers, ...(gltf.images ?? [])]) {
      if (uri) {
        expect(existsSync(resolve(dirname(join(PASTA, carro, arquivos.completo)), uri)), uri).toBe(
          true,
        );
      }
    }
  });

  it('não guarda o mesmo arquivo em dois carros (rode pnpm juntar-repetidos)', () => {
    const vistos = new Map<string, string>();
    const repetidos: string[] = [];
    for (const carro of Object.keys(lista)) {
      for (const nome of readdirSync(join(PASTA, carro))) {
        if (nome === 'CREDITOS.txt') continue;
        const hash = createHash('sha256')
          .update(readFileSync(join(PASTA, carro, nome)))
          .digest('hex');
        const outro = vistos.get(hash);
        if (outro && outro.split('/')[0] !== carro) repetidos.push(`${carro}/${nome} = ${outro}`);
        else vistos.set(hash, `${carro}/${nome}`);
      }
    }

    expect(repetidos).toEqual([]);
  });
});
