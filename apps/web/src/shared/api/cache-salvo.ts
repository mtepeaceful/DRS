import { dehydrate, hydrate, type QueryClient } from '@tanstack/react-query';

/**
 * Os últimos dados de cada página ficam guardados no navegador. Na próxima
 * visita a página abre na hora com eles e atualiza em segundo plano: ninguém
 * espera a API acordar nem a Jolpica responder para ver o calendário.
 *
 * Só entram consultas que deram certo e que são públicas (nada de sessão nem da
 * conta: carros e créditos velhos fariam a corrida abrir sem o carro novo).
 * Cada versão do site tem a sua chave, para dados num formato antigo nunca
 * chegarem a uma página nova.
 */
const CHAVE = `drs:dados:${__VERSAO_DO_SITE__}`;
const VALIDADE_MS = 7 * 24 * 60 * 60 * 1000;
// Uma consulta enorme (a lista de todos os pilotos da história, por exemplo)
// não vale o espaço: o navegador dá uns 5 MB para o site inteiro.
const TAMANHO_MAXIMO = 1_500_000;

interface Salvo {
  quando: number;
  estado: ReturnType<typeof dehydrate>;
}

function armazenamento() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Põe no cliente os dados guardados da última visita, se ainda valerem. */
export function restaurarDados(cliente: QueryClient) {
  const local = armazenamento();

  try {
    // Chaves de versões antigas do site saem.
    for (const chave of Object.keys(local ?? {})) {
      if (chave.startsWith('drs:dados:') && chave !== CHAVE) {
        local?.removeItem(chave);
      }
    }

    const texto = local?.getItem(CHAVE);
    if (!texto) {
      return;
    }

    const salvo = JSON.parse(texto) as Salvo;
    if (Date.now() - salvo.quando > VALIDADE_MS) {
      local?.removeItem(CHAVE);
      return;
    }

    hydrate(cliente, salvo.estado);
  } catch {
    local?.removeItem(CHAVE);
  }
}

/** Guarda os dados das consultas sempre que elas mudam (no máximo a cada 2 s). */
export function guardarDados(cliente: QueryClient) {
  const local = armazenamento();
  if (!local) {
    return () => undefined;
  }

  let espera: ReturnType<typeof setTimeout> | undefined;

  const guardar = () => {
    espera = undefined;
    const estado = dehydrate(cliente, {
      shouldDehydrateQuery: (consulta) =>
        consulta.state.status === 'success' &&
        consulta.queryKey[0] !== 'conta' &&
        !consulta.queryKey.some((parte) => String(parte).includes('sessao')) &&
        JSON.stringify(consulta.state.data ?? null).length < TAMANHO_MAXIMO,
    });

    try {
      local.setItem(CHAVE, JSON.stringify({ quando: Date.now(), estado } satisfies Salvo));
    } catch {
      // Sem espaço: fica sem guardar, e a página funciona igual.
      local.removeItem(CHAVE);
    }
  };

  const cancelar = cliente.getQueryCache().subscribe((evento) => {
    if (evento.type === 'updated' && evento.action.type === 'success' && !espera) {
      espera = setTimeout(guardar, 2000);
    }
  });

  return () => {
    cancelar();
    clearTimeout(espera);
  };
}
