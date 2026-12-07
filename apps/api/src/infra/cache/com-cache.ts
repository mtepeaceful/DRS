interface Entrada<Valor> {
  valor: Valor;
  expiraEm: number;
}

interface Opcoes {
  /**
   * Por quanto tempo depois de vencer o valor ainda é entregue na hora,
   * enquanto a busca nova corre em segundo plano. Zero espera a busca.
   */
  servirVencidoPorMs?: number;
}

export function comCachePorChave<Chave, Valor>(
  buscar: (chave: Chave) => Promise<Valor>,
  validadeEmMs: number,
  agora: () => number = Date.now,
  opcoes: Opcoes = {},
) {
  const porChave = new Map<Chave, () => Promise<Valor>>();

  return (chave: Chave) => {
    let emCache = porChave.get(chave);

    if (!emCache) {
      emCache = comCache(() => buscar(chave), validadeEmMs, agora, opcoes);
      porChave.set(chave, emCache);
    }

    return emCache();
  };
}

export function comCache<Valor>(
  buscar: () => Promise<Valor>,
  validadeEmMs: number,
  agora: () => number = Date.now,
  { servirVencidoPorMs = 0 }: Opcoes = {},
) {
  let guardado: Entrada<Valor> | null = null;
  let emAndamento: Promise<Valor> | null = null;

  const atualizar = () =>
    (emAndamento ??= buscar()
      .then((valor) => {
        guardado = { valor, expiraEm: agora() + validadeEmMs };

        return valor;
      })
      .finally(() => {
        emAndamento = null;
      }));

  return async (): Promise<Valor> => {
    if (guardado && guardado.expiraEm > agora()) {
      return guardado.valor;
    }

    // Vencido há pouco: quem pediu recebe o valor guardado na hora e a busca
    // nova corre por trás, sem ninguém esperar a fonte externa responder.
    if (guardado && agora() - guardado.expiraEm < servirVencidoPorMs) {
      atualizar().catch(() => undefined);

      return guardado.valor;
    }

    try {
      return await atualizar();
    } catch (erro) {
      if (guardado) {
        return guardado.valor;
      }

      throw erro;
    }
  };
}
