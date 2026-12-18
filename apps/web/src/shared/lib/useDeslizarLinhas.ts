import { type RefObject, useLayoutEffect, useRef } from 'react';
import { MOVIMENTO, movimentoReduzido } from './movimento';

interface Opcoes {
  /** Um traço verde em quem subiu e vermelho em quem caiu (a torre da corrida). */
  marcarQuemMudou?: boolean;
}

/**
 * Torre de posições: quando a ordem muda, cada linha desliza do lugar antigo
 * para o novo (em vez de trocar de lugar de uma vez), para dar para ver quem
 * passou quem. As linhas são os filhos diretos da lista com `data-linha`
 * (a mesma chave do React, então o elemento é o mesmo antes e depois).
 *
 * `ordem` é só um texto que muda quando a ordem muda (ex.: ids juntos).
 */
export function useDeslizarLinhas(
  lista: RefObject<HTMLElement | null>,
  ordem: string,
  { marcarQuemMudou = false }: Opcoes = {},
) {
  const antes = useRef<Map<string, number> | null>(null);

  useLayoutEffect(() => {
    const elemento = lista.current;
    if (!elemento) return;
    const linhas = [...elemento.children].filter(
      (filho): filho is HTMLElement => filho instanceof HTMLElement && Boolean(filho.dataset.linha),
    );
    const agora = new Map(linhas.map((linha) => [linha.dataset.linha ?? '', linha.offsetTop]));
    const anterior = antes.current;
    antes.current = agora;
    // Primeira vez, escondida (display: none mede 0) ou sem movimento: só guarda.
    if (!anterior || movimentoReduzido() || elemento.offsetParent === null) return;

    for (const linha of linhas) {
      const chave = linha.dataset.linha ?? '';
      const era = anterior.get(chave);
      const novo = agora.get(chave);
      if (era === undefined || novo === undefined) continue;
      // Onde a linha está na tela agora (com o deslize anterior ainda no meio).
      const emCurso = new DOMMatrixReadOnly(getComputedStyle(linha).transform).m42;
      const desvio = era + emCurso - novo;
      if (Math.abs(desvio) < 1) continue;
      for (const animacao of linha.getAnimations()) {
        if (animacao.id === 'deslizar') animacao.cancel();
      }
      const deslize = linha.animate(
        [{ transform: `translateY(${desvio}px)` }, { transform: 'translateY(0)' }],
        { duration: 300, easing: MOVIMENTO.curvaSai },
      );
      deslize.id = 'deslizar';
      if (marcarQuemMudou && Math.abs(era - novo) >= 1) {
        // O traço é o ::after da linha (fica por cima da marca da sua linha e some sozinho).
        const cor = era > novo ? '#5fd38d' : '#ff6b6b';
        const alvo = linha.firstElementChild;
        if (alvo instanceof HTMLElement) {
          alvo.animate(
            [
              { opacity: 1, background: cor },
              { opacity: 1, background: cor, offset: 0.4 },
              { opacity: 0, background: cor },
            ],
            { duration: 1000, easing: 'ease-out', pseudoElement: '::after' },
          );
        }
      }
    }
  }, [lista, ordem, marcarQuemMudou]);
}
