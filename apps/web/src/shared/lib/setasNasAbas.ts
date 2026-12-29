import type { KeyboardEvent } from 'react';

/**
 * As setas, Home e End trocam de aba, como o teclado e o leitor de tela esperam.
 * Vai no `onKeyDown` do `role="tablist"`; só a aba aberta fica na ordem do Tab.
 */
export function setasNasAbas(evento: KeyboardEvent<HTMLElement>) {
  const abas = [...evento.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]')];
  const agora = abas.findIndex((aba) => aba === evento.target);
  if (agora === -1) return;

  const para = {
    ArrowRight: agora + 1,
    ArrowDown: agora + 1,
    ArrowLeft: agora - 1,
    ArrowUp: agora - 1,
    Home: 0,
    End: -1,
  }[evento.key];
  if (para === undefined) return;

  evento.preventDefault();
  const proxima = abas.at(para % abas.length);
  proxima?.click();
  proxima?.focus();
}
