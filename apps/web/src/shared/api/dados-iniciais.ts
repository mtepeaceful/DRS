import {
  equipeSchema,
  etapaSchema,
  desempenhoDaTemporadaSchema,
  historiaDosCampeoesSchema,
  paginaDePilotosSchema,
  painelSchema,
} from '@drs/contracts';
import type { QueryClient, QueryKey } from '@tanstack/react-query';
import { z } from 'zod';

/**
 * O build do site guarda as respostas das páginas principais em
 * /dados-iniciais.json (scripts/copiar-dados-iniciais.mjs). Quem visita pela
 * primeira vez vê essas páginas na hora, mesmo com a API ainda acordando, e os
 * dados novos entram assim que ela responder.
 */
export const ENDERECO = '/dados-iniciais.json';

/** Os caminhos copiados no build, com a chave e o formato de cada consulta. */
export const COPIADOS: { caminho: string; chave: QueryKey; schema: z.ZodType }[] = [
  { caminho: '/painel', chave: ['painel'], schema: painelSchema },
  { caminho: '/calendario', chave: ['calendario'], schema: z.array(etapaSchema) },
  {
    caminho: '/temporada/pilotos',
    chave: ['temporada', 'pilotos'],
    schema: desempenhoDaTemporadaSchema,
  },
  {
    caminho: '/historia/campeoes',
    chave: ['historia', 'campeoes'],
    schema: historiaDosCampeoesSchema,
  },
  { caminho: '/equipes', chave: ['equipes'], schema: z.array(equipeSchema) },
  {
    caminho: '/pilotos?pagina=1&porPagina=50',
    chave: ['pilotos', 'lista', 'grid'],
    schema: paginaDePilotosSchema,
  },
];

// Uma cópia mais velha que isso mostraria dados errados demais (classificação
// de outra fase do campeonato): melhor esperar a API.
const IDADE_MAXIMA_MS = 30 * 24 * 60 * 60 * 1000;

const arquivo = z.object({
  quando: z.number(),
  respostas: z.record(z.string(), z.unknown()),
});

/**
 * Preenche as consultas que ainda estão sem dados (nem da última visita, nem
 * da API). Os dados entram marcados com a data da cópia: a consulta continua
 * buscando a API e troca tudo quando ela responder.
 */
export function aplicarDadosIniciais(cliente: QueryClient, conteudo: unknown, agora = Date.now()) {
  const lido = arquivo.safeParse(conteudo);

  if (!lido.success || agora - lido.data.quando > IDADE_MAXIMA_MS) {
    return 0;
  }

  let aplicados = 0;

  for (const { caminho, chave, schema } of COPIADOS) {
    const dados = schema.safeParse(lido.data.respostas[caminho]);

    if (dados.success && cliente.getQueryData(chave) === undefined) {
      cliente.setQueryData(chave, dados.data, { updatedAt: lido.data.quando });
      aplicados++;
    }
  }

  return aplicados;
}

/** Baixa a cópia do build, se faltar alguma consulta. Sem cópia, nada muda. */
export async function carregarDadosIniciais(cliente: QueryClient) {
  if (COPIADOS.every(({ chave }) => cliente.getQueryData(chave) !== undefined)) {
    return;
  }

  try {
    const resposta = await fetch(ENDERECO);

    if (resposta.ok) {
      aplicarDadosIniciais(cliente, await resposta.json());
    }
  } catch {
    // Sem a cópia, as páginas esperam a API como antes.
  }
}
