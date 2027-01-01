import { z } from 'zod';
import { type Colecao, cosmeticoPorId, temCosmetico } from './cosmeticos.js';
import { trajeDeTexto, trajeParaTexto } from './traje.js';
import {
  type AcabamentoDaSuaPintura,
  ACABAMENTOS_DA_SUA_PINTURA,
  suaPinturaDeTexto,
  suaPinturaParaTexto,
} from './sua-pintura.js';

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

/** Os cosméticos que um carro usa, sem repetir: pintura, acabamentos, adesivos e capacete. */
export function cosmeticosDoCarro(carro: {
  pintura: string | null;
  decalques?: DecalquesDTO | undefined;
  capacete?: string | null | undefined;
  traje?: string | null | undefined;
}) {
  const sua = suaPinturaDeTexto(carro.pintura);
  const usados = [
    sua ? `acabamento:${sua.acabamento}` : carro.pintura && `pintura:${carro.pintura}`,
    ...(carro.decalques?.camadas ?? []).flatMap(({ arte, acabamento }) => [
      `decalque:${arte}`,
      acabamento && `acabamento:${acabamento}`,
    ]),
    carro.capacete && `capacete:${carro.capacete}`,
    ...Object.entries(trajeDeTexto(carro.traje)).map(([peca, nome]) => `${peca}:${nome}`),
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

/**
 * O carro só com o que a pessoa tem: a pintura que falta volta para a oficial,
 * o acabamento que falta volta para o original (as cores ficam) e o adesivo que
 * falta sai, e o capacete que falta também. Devolve o mesmo carro quando não falta nada.
 */
export function soComOQueTem<
  T extends {
    pintura: string | null;
    decalques?: DecalquesDTO | undefined;
    capacete?: string | undefined;
    traje?: string | undefined;
  },
>(carro: T, colecao: Colecao | null | undefined): T {
  if (cosmeticosQueFaltam(carro, colecao).length === 0) return carro;

  const temAcabamento = (nome: AcabamentoDaSuaPintura) =>
    temCosmetico(colecao, `acabamento:${nome}`);
  const sua = suaPinturaDeTexto(carro.pintura);
  const pintura = sua
    ? suaPinturaParaTexto(temAcabamento(sua.acabamento) ? sua : { ...sua, acabamento: 'padrao' })
    : temCosmetico(colecao, `pintura:${carro.pintura}`)
      ? carro.pintura
      : null;
  const decalques = carro.decalques && {
    ...carro.decalques,
    camadas: carro.decalques.camadas
      .filter(({ arte }) => temCosmetico(colecao, `decalque:${arte}`))
      .map((camada) =>
        camada.acabamento && !temAcabamento(camada.acabamento)
          ? { ...camada, acabamento: null }
          : camada,
      ),
  };

  const { capacete, traje, ...resto } = carro;
  const meuTraje = trajeParaTexto(
    Object.fromEntries(
      Object.entries(trajeDeTexto(traje)).filter(([peca, nome]) =>
        temCosmetico(colecao, `${peca}:${nome}`),
      ),
    ),
  );
  return {
    ...(resto as T),
    pintura,
    ...(decalques ? { decalques } : {}),
    ...(capacete && temCosmetico(colecao, `capacete:${capacete}`) ? { capacete } : {}),
    ...(meuTraje ? { traje: meuTraje } : {}),
  };
}

/**
 * Os adesivos num texto curto, para o link da garagem (?adesivos=) e para a
 * corrida. Formato: `o` (com as marcas de fábrica) ou `l` (carro limpo), e
 * depois uma camada por `*`, com os campos separados por ponto: arte, lugar em
 * milímetros (3), direção em centésimos (3), tamanho em milímetros, giro em
 * graus, opacidade em centésimos, cor ou `x`, acabamento ou `x`, e 1 se repete
 * do outro lado.
 */
export const TAMANHO_DO_TEXTO_DOS_DECALQUES = 900;

const CAMPOS = 13;

function numeros(partes: readonly string[]) {
  return partes.map((parte) => (/^-?\d{1,5}$/.test(parte) ? Number(parte) : Number.NaN));
}

/** `null` quando o carro não tem adesivo e continua com as marcas de fábrica. */
export function decalquesParaTexto(decalques: DecalquesDTO | null | undefined): string | null {
  if (!decalques || (decalques.camadas.length === 0 && !decalques.semOriginais)) return null;

  return [
    decalques.semOriginais ? 'l' : 'o',
    ...decalques.camadas.map((camada) =>
      [
        camada.arte,
        ...camada.ponto.map((n) => Math.round(n * 1000)),
        ...camada.normal.map((n) => Math.round(n * 100)),
        Math.round(camada.tamanho * 1000),
        Math.round(camada.giro),
        Math.round(camada.opacidade * 100),
        camada.cor?.slice(1) ?? 'x',
        camada.acabamento ?? 'x',
        camada.espelhado ? 1 : 0,
      ]
        // O arredondamento pode deixar um -0.
        .map((campo) => (campo === 0 ? 0 : campo))
        .join('.'),
    ),
  ].join('*');
}

/** Os adesivos de um texto, ou null se ele não for válido. */
export function decalquesDeTexto(texto: string | null | undefined): DecalquesDTO | null {
  if (!texto || texto.length > TAMANHO_DO_TEXTO_DOS_DECALQUES) return null;
  const [marcas, ...camadas] = texto.split('*');
  if (marcas !== 'o' && marcas !== 'l') return null;

  const lidas = camadas.map((camada) => {
    const partes = camada.split('.');
    if (partes.length !== CAMPOS) return null;
    const [x = 0, y = 0, z = 0, nx = 0, ny = 0, nz = 0, tamanho = 0, giro = 0, opacidade = 0] =
      numeros(partes.slice(1, 10));
    const [cor, acabamento, espelhado] = partes.slice(10);
    return {
      arte: partes[0],
      ponto: [x / 1000, y / 1000, z / 1000],
      normal: [nx / 100, ny / 100, nz / 100],
      tamanho: tamanho / 1000,
      giro,
      opacidade: opacidade / 100,
      cor: cor === 'x' ? null : `#${cor}`,
      acabamento: acabamento === 'x' ? null : acabamento,
      espelhado: espelhado === '1',
    };
  });
  const lido = decalquesSchema.safeParse({ semOriginais: marcas === 'l', camadas: lidas });

  return lido.success ? lido.data : null;
}

/** O texto dos adesivos num contrato (na corrida). */
export const textoDosDecalquesSchema = z
  .string()
  .max(TAMANHO_DO_TEXTO_DOS_DECALQUES)
  .refine((texto) => decalquesDeTexto(texto) !== null, { error: 'Adesivos inválidos.' });
