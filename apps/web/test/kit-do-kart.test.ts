import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { type Node, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { getBounds } from '@gltf-transform/functions';
import { kitDeTexto, KITS } from '@drs/contracts';
import { Group, type Object3D } from 'three';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { beforeAll, describe, expect, it } from 'vitest';
import lista from '../src/features/garagem/arquivos-dos-modelos.json';
import { montarKit } from '../src/features/garagem/kit';
import { TEXTOS_DO_KIT } from '../src/features/personalizar/textos-do-kit';

const PUBLICA = join(import.meta.dirname, '../public');
const KIT = KITS['kart-padrao'] ?? [];
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
beforeAll(() => MeshoptDecoder.ready);

const nosDe = async (arquivo: string) =>
  (await io.read(join(PUBLICA, 'modelos/kart', arquivo))).getRoot().listNodes();
const opcaoDe = (no: Node) => {
  const { peca, opcao } = no.getExtras() as { peca?: string; opcao?: string };
  return peca && opcao ? `${peca}-${opcao}` : null;
};

describe('as peças do kart', () => {
  it.each(['completo', 'leve'] as const)('o modelo %s traz todas as opções', async (detalhe) => {
    const opcoes = (await nosDe(lista.kart[detalhe])).map(opcaoDe).filter(Boolean);
    for (const { id, opcoes: doKit } of KIT)
      for (const opcao of doKit)
        expect(opcoes.filter((item) => item === `${id}-${opcao}`)).toHaveLength(
          id === 'rodas' ? 4 : 1,
        );
  });

  it('nenhuma passa do comprimento e da largura das de fábrica (foto de cima e colisão)', async () => {
    const nos = await nosDe(lista.kart.completo);
    const caixa = (peca: string, opcao: string) => {
      const no = nos.find((item) => opcaoDe(item) === `${peca}-${opcao}`);
      if (!no) throw new Error(`falta ${peca}-${opcao}`);
      return getBounds(no);
    };
    for (const { id, opcoes } of KIT.filter(({ id }) => id === 'bico' || id === 'traseira')) {
      const deFabrica = caixa(id, opcoes[0] ?? '');
      const ponta = id === 'bico' ? ('max' as const) : ('min' as const);
      const sentido = id === 'bico' ? 1 : -1;
      for (const opcao of opcoes) {
        const { min, max } = caixa(id, opcao);
        const sobra = sentido * ({ min, max }[ponta][0] - deFabrica[ponta][0]);
        expect(sobra, `${id}-${opcao}`).toBeLessThan(0.005);
        expect(Math.max(max[2], -min[2]), `${id}-${opcao}`).toBeLessThan(0.7);
      }
    }
  });

  it('no carro fica uma opção de cada', () => {
    const carro = new Group();
    for (const { id, opcoes } of KIT)
      for (const opcao of opcoes) {
        const no = new Group();
        no.userData = { peca: id, opcao };
        carro.add(no);
      }
    const ficaram = (raiz: Object3D) =>
      Object.fromEntries(
        raiz.children.map(({ userData }) => [userData.peca as string, userData.opcao as string]),
      );
    const copia = carro.clone();
    montarKit(copia, 'kart-padrao', 'bico-asa.volante-formula');
    expect(copia.children).toHaveLength(KIT.length);
    expect(ficaram(copia)).toEqual(kitDeTexto('kart-padrao', 'bico-asa.volante-formula'));
    montarKit(carro, 'kart-padrao');
    expect(ficaram(carro)).toEqual(kitDeTexto('kart-padrao', null));
  });

  it('toda opção tem foto e nome nos dois idiomas', () => {
    for (const { id, opcoes } of KIT)
      for (const opcao of opcoes) {
        expect(existsSync(join(PUBLICA, `itens/kart-${id}-${opcao}.webp`))).toBe(true);
        for (const { nomes, opcoes: textos } of Object.values(TEXTOS_DO_KIT)) {
          expect(nomes).toHaveProperty(id);
          expect(textos).toHaveProperty(`${id}-${opcao}`);
        }
      }
  });
});
