import { useEffect, useMemo } from 'react';
import { useBlocker } from 'react-router';
import type { PedidoDeSaida } from './JanelaDeSair';

/**
 * Protege a corrida aberta: o Voltar do navegador (ou um link para outra
 * página) vira a pergunta de sair, e fechar a aba ou dar F5 numa corrida que
 * não fica guardada (treino sem conta) pede confirmação do navegador.
 *
 * Devolve o pedido para a tela da corrida abrir a pergunta (null sem pedido).
 */
export function useProtegerCorrida(ativa: boolean, guardada: boolean): PedidoDeSaida | null {
  const bloqueio = useBlocker(
    ({ currentLocation, nextLocation }) =>
      ativa && currentLocation.pathname !== nextLocation.pathname,
  );

  useEffect(() => {
    if (!ativa || guardada) return;
    const antesDeFechar = (evento: BeforeUnloadEvent) => {
      evento.preventDefault();
      // Navegadores antigos só perguntam com returnValue preenchido.
      evento.returnValue = '';
    };
    window.addEventListener('beforeunload', antesDeFechar);
    return () => window.removeEventListener('beforeunload', antesDeFechar);
  }, [ativa, guardada]);

  const bloqueado = bloqueio.state === 'blocked';
  return useMemo(
    () =>
      bloqueado
        ? { aoConfirmar: () => bloqueio.proceed?.(), aoCancelar: () => bloqueio.reset?.() }
        : null,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [bloqueado],
  );
}
