import { z } from 'zod';
import { type Colecao, cosmeticoPorId, temCosmetico } from './cosmeticos.js';
import { ACABAMENTOS_DA_SUA_PINTURA, suaPinturaDeTexto } from './sua-pintura.js';

/**
 * Os adesivos de um carro guardado, de baixo para cima. O lugar é um ponto da
 * carroceria em metros, e não um ponto da textura: cada carro tem a textura
 * montada de um jeito, mas todos têm as mesmas medidas e o mesmo eixo (x do
 * bico, y para cima, z para a direita).
 */

export const MAXIMO_DE_DECALQUES = 8;

const metro = (limite: number) => z.number().min(-limite).max(limite);

export const decalqueSchema = z.object({
  /** O nome do adesivo no catálogo (sem o prefixo `decalque:`). */
  arte: z
    .string()
    .max(40)
    .refine((arte) => cosmeticoPorId(`decalque:${arte}`) !== null, {
      error: 'Adesivo desconhecido.',
    }),
  /** Onde está colado, em metros. */
  ponto: z.tuple([metro(3.2), metro(1.6), metro(1.3)]),
  /** Para onde a carroceria aponta ali. */
  normal: z
    .tuple([metro(1.01), metro(1.01), metro(1.01)])
    .refine((n) => Math.hypot(...n) > 0.5, { error: 'Direção inválida.' }),
  /** Lado maior, em metros. */
  tamanho: z.number().min(0.08).max(2),
  /** Em graus. */
  giro: z.number().min(-180).max(180),
  opacidade: z.number().min(0.1).max(1),
  /** Pinta o adesivo de uma cor só; null mantém as cores dele. */
  cor: z
    .string()
    .regex(/^#[0-9a-f]{6}$/)
    .nullable(),
  /** O acabamento do adesivo; null é o do resto do carro. */
  acabamento: z.enum(ACABAMENTOS_DA_SUA_PINTURA).nullable(),
  /** Repete do outro lado do carro. */
  espelhado: z.boolean(),
});

export type DecalqueDTO = z.infer<typeof decalqueSchema>;

export const decalquesSchema = z.object({
  /** Tira os patrocinadores que vieram no carro. */
  semOriginais: z.boolean(),
  camadas: z.array(decalqueSchema).max(MAXIMO_DE_DECALQUES),
});

export type DecalquesDTO = z.infer<typeof decalquesSchema>;

export function semDecalques(): DecalquesDTO {
  return { semOriginais: false, camadas: [] };
}

/** Os cosméticos que um carro usa, sem repetir: pintura, acabamentos e adesivos. */
export function cosmeticosDoCarro(carro: {
  pintura: string | null;
  decalques?: DecalquesDTO | undefined;
}) {
  const sua = suaPinturaDeTexto(carro.pintura);
  const usados = [
    sua ? `acabamento:${sua.acabamento}` : carro.pintura && `pintura:${carro.pintura}`,
    ...(carro.decalques?.camadas ?? []).flatMap(({ arte, acabamento }) => [
      `decalque:${arte}`,
      acabamento && `acabamento:${acabamento}`,
    ]),
  ];

  return [...new Set(usados.filter((id): id is string => Boolean(id)))];
}

/** O que o carro usa e a pessoa ainda não ganhou (o servidor recusa ao guardar). */
export function cosmeticosQueFaltam(
  carro: Parameters<typeof cosmeticosDoCarro>[0],
  colecao: Colecao | null | undefined,
) {
  return cosmeticosDoCarro(carro).filter((id) => !temCosmetico(colecao, id));
}
