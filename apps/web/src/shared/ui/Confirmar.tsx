import { type ReactNode, useCallback, useState } from 'react';
import { JanelaDeConfirmar } from './JanelaDeConfirmar';

export interface Pergunta {
  titulo: string;
  /** O que acontece, em uma ou duas frases. */
  texto: ReactNode;
  /** O verbo da ação no botão ("Excluir carro"), nunca só "OK". */
  confirmar: string;
  /** Ação destrutiva: o botão fica com a cor de perigo. */
  perigo?: boolean;
  /** Texto do botão de cancelar, quando "Cancelar" não diz o bastante. */
  cancelar?: string;
}

export interface Aberta extends Pergunta {
  responder: (sim: boolean) => void;
}

/**
 * Uma pergunta antes de uma ação sem volta, num <dialog> nativo: o foco fica
 * preso dentro dele, começa no "Cancelar" (o caminho seguro), Esc fecha sem
 * mudar nada e, ao fechar, o foco volta ao botão que abriu a pergunta.
 *
 * `confirmar(pergunta)` devolve uma promessa com true (confirmou) ou false.
 */
export function useConfirmar() {
  const [aberta, setAberta] = useState<Aberta | null>(null);

  const confirmar = useCallback(
    (pergunta: Pergunta) =>
      new Promise<boolean>((resolver) => {
        const origem = document.activeElement as HTMLElement | null;
        setAberta({
          ...pergunta,
          responder: (sim) => {
            setAberta(null);
            resolver(sim);
            // O botão de origem pode ter sumido (o carro saiu da vaga, por exemplo).
            requestAnimationFrame(() => {
              if (origem?.isConnected) origem.focus();
            });
          },
        });
      }),
    [],
  );

  const janela = aberta ? <JanelaDeConfirmar {...aberta} /> : null;

  return [janela, confirmar] as const;
}
