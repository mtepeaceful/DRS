import { z } from 'zod';
import type { VeiculoId } from './veiculos.js';

/**
 * O kit de um veículo: as peças da carroceria que a pessoa troca. É só visual:
 * não muda número nenhum na corrida. No modelo 3D cada opção é um nó com
 * `peca` e `opcao` nos extras (veja docs/veiculos.md); outra categoria ganha
 * o seu kit com uma linha aqui e os nós no modelo dela.
 */
export interface PecaDoKit {
  id: string;
  /** A primeira é a de fábrica. */
  opcoes: readonly string[];
}

export const KITS: Partial<Record<VeiculoId, readonly PecaDoKit[]>> = {
  'kart-padrao': [
    { id: 'bico', opcoes: ['largo', 'flecha', 'asa'] },
    { id: 'traseira', opcoes: ['cheia', 'barra', 'asa'] },
    { id: 'volante', opcoes: ['redondo', 'borboleta', 'formula'] },
    { id: 'rodas', opcoes: ['lisas', 'raios', 'palitos'] },
  ],
};

/** As peças que dá para trocar num veículo (vazio: nenhuma). */
export function kitDoVeiculo(veiculo: string | null | undefined): readonly PecaDoKit[] {
  return KITS[veiculo as VeiculoId] ?? [];
}

export type KitEscolhido = Record<string, string>;

/** A opção de cada peça, com a de fábrica no que não foi trocado ou não existe. */
export function kitDeTexto(
  veiculo: string | null | undefined,
  texto: string | null | undefined,
): KitEscolhido {
  const pedido = new Map((texto ?? '').split('.').map((par) => par.split('-') as [string, string]));
  return Object.fromEntries(
    kitDoVeiculo(veiculo).map(({ id, opcoes }) => {
      const pedida = pedido.get(id);
      return [id, pedida && opcoes.includes(pedida) ? pedida : (opcoes[0] as string)];
    }),
  );
}

/** O texto que vai no carro guardado e na corrida (`bico-asa.rodas-raios`); null: tudo de fábrica. */
export function kitParaTexto(veiculo: string | null | undefined, kit: KitEscolhido): string | null {
  const trocadas = kitDoVeiculo(veiculo).flatMap(({ id, opcoes }) => {
    const opcao = kit[id];
    return opcao && opcao !== opcoes[0] && opcoes.includes(opcao) ? [`${id}-${opcao}`] : [];
  });
  return trocadas.length ? trocadas.join('.') : null;
}

/** O mesmo kit só com o que existe naquele veículo. */
export const kitConferido = (
  veiculo: string | null | undefined,
  texto: string | null | undefined,
) => kitParaTexto(veiculo, kitDeTexto(veiculo, texto));

export const textoDoKitSchema = z
  .string()
  .max(120)
  .regex(/^[a-z]+-[a-z]+(\.[a-z]+-[a-z]+)*$/, { error: 'Kit inválido.' });
