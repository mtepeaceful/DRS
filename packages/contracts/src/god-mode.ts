import { CARROS } from './carros.js';
import { COSMETICOS } from './cosmeticos.js';
import type { DiarioDTO } from './diario.js';
import { chaveDaPeca, type InventarioDTO } from './economia.js';
import { eventoDaSemana, eventoDeAgora, PREMIOS_DO_EVENTO } from './evento-da-semana.js';
import { REGRAS_DAS_EQUIPES } from './garagem.js';
import { diaDaCorrida } from './dias-da-corrida.js';
import { premiosDeTeste } from './premios.js';
import { MISSOES } from './recompensas.js';
import { CARTAS_DO_BAU, oficinaDe } from './oficina.js';
import { NIVEL_MAXIMO_DO_TOKEN, pilotoDe, TOKENS } from './tokens.js';

/**
 * O god mode, num lugar só: com ele ligado, a conta usa um inventário de teste
 * em que tudo está liberado. As listas são as do próprio jogo, então item novo
 * em CARROS, COSMETICOS, TOKENS ou nas peças já nasce liberado aqui.
 *
 * O empréstimo só existe na leitura: o que se grava é o que saiu dos baús e as
 * escolhas (nível, raridade, token), e sempre no inventário de teste. O de
 * verdade volta como estava quando a chave desliga.
 */

/** Troféus que sempre sobram para girar a roleta. */
export const TROFEUS_DO_GOD_MODE = 99;

/** O nível que abre todos os slots, títulos e bordas e enche os seis atributos do piloto. */
export const NIVEL_DO_GOD_MODE = 301;

/** O nível que vale para liberar coisas (o da tela continua o de verdade). */
export function nivelQueLibera(godMode: boolean | undefined, nivel: number) {
  return godMode ? NIVEL_DO_GOD_MODE : nivel;
}

function todos<T>(ids: readonly string[], valor: T): Record<string, T> {
  return Object.fromEntries(ids.map((id) => [id, valor]));
}

const PECAS = CARTAS_DO_BAU.map(({ categoria, peca }) => chaveDaPeca(categoria, peca.id));
const COLECAO = [
  ...COSMETICOS.filter(({ gratis }) => !gratis),
  ...CARROS.filter(({ origem }) => origem !== 'base'),
].map(({ id }) => id);

/** O inventário com tudo emprestado. As peças novas chegam no nível 1, para dar para melhorar. */
export function comTudoLiberado(inventario: InventarioDTO): InventarioDTO {
  const oficina = oficinaDe(inventario);
  const piloto = pilotoDe(inventario);

  return {
    ...inventario,
    pecas: { ...todos(PECAS, 1), ...inventario.pecas },
    bases: [...new Set([...inventario.bases, ...REGRAS_DAS_EQUIPES.map(({ id }) => id)])],
    colecao: { ...todos(COLECAO, 1), ...inventario.colecao },
    oficina: { ...oficina, raridades: todos(PECAS, 'mitica') },
    piloto: {
      ...piloto,
      trofeus: Math.max(piloto.trofeus, TROFEUS_DO_GOD_MODE),
      tokens: todos(
        TOKENS.map(({ id }) => id),
        NIVEL_MAXIMO_DO_TOKEN,
      ),
    },
  };
}

/** Devolve o que veio emprestado e não mudou; o que a pessoa mudou fica. */
function devolver<T>(
  antes: Record<string, T> = {},
  emprestado: Record<string, T> = {},
  depois: Record<string, T> = {},
): Record<string, T> {
  return Object.fromEntries(
    Object.entries(depois).flatMap(([id, valor]) => {
      if (valor !== emprestado[id]) return [[id, valor]];
      const era = antes[id];
      return era === undefined ? [] : [[id, era]];
    }),
  );
}

/** O que gravar depois de uma mudança feita em cima de `comTudoLiberado(antes)`. */
export function semOEmprestado(antes: InventarioDTO, depois: InventarioDTO): InventarioDTO {
  const emprestado = comTudoLiberado(antes);
  const oficina = oficinaDe(depois);
  const piloto = pilotoDe(depois);
  const pilotoDeAntes = pilotoDe(antes);

  return {
    ...depois,
    pecas: devolver(antes.pecas, emprestado.pecas, depois.pecas),
    bases: antes.bases,
    colecao: devolver(antes.colecao, emprestado.colecao, depois.colecao),
    oficina: {
      ...oficina,
      raridades: devolver(
        oficinaDe(antes).raridades,
        emprestado.oficina?.raridades,
        oficina.raridades,
      ),
    },
    piloto: {
      ...piloto,
      trofeus: pilotoDeAntes.trofeus,
      tokens: devolver(pilotoDeAntes.tokens, emprestado.piloto?.tokens, piloto.tokens),
    },
  };
}

/** Missões todas cumpridas, para o Baú do Patrocinador abrir. */
export const MISSOES_CUMPRIDAS: Readonly<Record<string, number>> = Object.fromEntries(
  Object.entries(MISSOES).map(([id, { meta }]) => [id, meta]),
);

/** A progressão diária sem espera: todo baú e todo prêmio pronto, quantas vezes quiser. */
export function semEspera(diario: DiarioDTO, agora: number): DiarioDTO {
  const hoje = diaDaCorrida(new Date(agora));
  const evento = eventoDeAgora(diario, agora);
  const { metas } = eventoDaSemana(evento.semana);

  return {
    ...premiosDeTeste(diario, agora),
    bauGratis: null,
    checkIn:
      diario.checkIn.ultimo === hoje
        ? { ...diario.checkIn, ultimo: diaDaCorrida(new Date(agora - 24 * 60 * 60 * 1000)) }
        : diario.checkIn,
    contratos: {
      ...diario.contratos,
      melhorias: Math.max(diario.contratos.melhorias, MISSOES['melhorar-peca'].meta),
      patrocinador: false,
    },
    vagas: diario.vagas.map((vaga) => vaga && { ...vaga, abreEm: agora }),
    ...(diario.loja
      ? {
          loja: {
            ...diario.loja,
            ofertas: diario.loja.ofertas.map((oferta) => ({ ...oferta, compradas: 0 })),
          },
        }
      : {}),
    evento: {
      ...evento,
      feito: Math.max(evento.feito, ...metas),
      pegos: evento.pegos % PREMIOS_DO_EVENTO.length,
    },
  };
}
