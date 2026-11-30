import { z } from 'zod';
import type { FonteDaHistoria } from '../../application/ports/fonte-da-historia.js';
import type { FonteDasEquipes } from '../../application/ports/fonte-das-equipes.js';
import type { ReservaRepository } from '../../application/ports/reserva-repository.js';
import { comReserva } from '../../application/reserva/com-reserva.js';

const equipes = z.array(
  z.object({
    id: z.string(),
    nome: z.string(),
    pais: z.string().nullable(),
    wikipedia: z.string().nullable(),
  }),
);

const pilotos = z.array(
  z.object({
    id: z.string(),
    nome: z.string(),
    pais: z.string().nullable(),
    nascimento: z.string().nullable(),
    wikipedia: z.string().nullable(),
  }),
);

function validarCom<T>(schema: z.ZodType<T[]>) {
  return (dados: unknown) => {
    const lido = schema.safeParse(dados);

    return lido.success ? lido.data : null;
  };
}

/** A lista completa de equipes da Jolpica, com a última cópia do banco de reserva. */
export function equipesComReserva(
  fonte: FonteDasEquipes,
  reserva: ReservaRepository,
): FonteDasEquipes {
  return {
    listar: comReserva(() => fonte.listar(), {
      reserva,
      chave: 'equipes-da-historia',
      validar: validarCom(equipes),
    }),
    numeros: (id) => fonte.numeros(id),
  };
}

/** A lista de pilotos da história, com a última cópia do banco de reserva. */
export function historiaComReserva(
  fonte: FonteDaHistoria,
  reserva: ReservaRepository,
): FonteDaHistoria {
  return {
    buscarCampeoes: (anos) => fonte.buscarCampeoes(anos),
    buscarTemporada: (ano) => fonte.buscarTemporada(ano),
    listarPilotos: comReserva(() => fonte.listarPilotos(), {
      reserva,
      chave: 'pilotos-da-historia',
      validar: validarCom(pilotos),
    }),
    buscarCarreira: (id) => fonte.buscarCarreira(id),
  };
}
