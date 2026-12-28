import { useEffect, useId, useRef } from 'react';
import { useTextos } from '../../../shared/i18n/idioma';
import botao from '../../../shared/ui/botao.module.css';
import styles from './JanelaDeSair.module.css';

const TEXTOS = {
  pt: {
    titulo: 'Sair da corrida?',
    tituloDaSala: 'Sair da sala ao vivo?',
    pausada: (volta: number, total: number) =>
      volta > 0
        ? `Ela fica pausada na volta ${volta}/${total}. Para voltar, é só abrir Jogar ou Corrida.`
        : 'Ela fica pausada no grid. Para voltar, é só abrir Jogar ou Corrida.',
    naPreparacao:
      'A corrida fica pausada no grid, antes da largada (se a classificação estava no meio, a equipe termina por você). Para voltar, é só abrir Jogar ou Corrida.',
    perde: 'Sem conta, a corrida roda só neste navegador: se sair agora, ela se perde.',
    sala: 'Os outros continuam correndo. Sem as suas ordens, o seu carro perde posições até o fim.',
    terminarDica:
      'Terminar no automático: você vê o resultado agora, mas sem as suas ordens o carro perde posições.',
    continuar: 'Continuar correndo',
    sairPausar: 'Sair e pausar',
    sairPerder: 'Sair e perder a corrida',
    sairSala: 'Sair da sala',
    terminar: 'Terminar no automático',
  },
  en: {
    titulo: 'Leave the race?',
    tituloDaSala: 'Leave the live room?',
    pausada: (volta: number, total: number) =>
      volta > 0
        ? `It stays paused on lap ${volta}/${total}. To come back, just open Play or Race.`
        : 'It stays paused on the grid. To come back, just open Play or Race.',
    naPreparacao:
      'The race stays paused on the grid, before the start (if qualifying was halfway, the team finishes it for you). To come back, just open Play or Race.',
    perde: 'Without an account the race runs only in this browser: if you leave now, it is lost.',
    sala: 'The others keep racing. Without your orders, your car loses places until the end.',
    terminarDica:
      'Finish on autopilot: you see the result now, but without your orders the car loses places.',
    continuar: 'Keep racing',
    sairPausar: 'Leave and pause',
    sairPerder: 'Leave and lose the race',
    sairSala: 'Leave the room',
    terminar: 'Finish on autopilot',
  },
};

export interface SaidaDaCorrida {
  /** A volta em que o seu carro está (0 = ainda no grid). */
  volta: number;
  total: number;
  /** Fica guardada no servidor (sair só pausa); sem: se perde. */
  guardada: boolean;
  /** Na sala ao vivo (não pausa: o carro segue no automático). */
  sala: boolean;
  /** Ainda na classificação ou nas luzes. */
  preparacao: boolean;
}

interface Props extends SaidaDaCorrida {
  aoContinuar: () => void;
  aoSair: () => void;
  /** Termina no automático e mostra o resultado (sem: não oferece). */
  aoTerminar?: (() => void) | undefined;
}

/**
 * A pergunta antes de sair da corrida, num <dialog> nativo por cima de tudo
 * (1ª pessoa e Pit Pop incluídos). O foco começa no "Continuar correndo", o
 * caminho seguro; Esc e o clique fora também continuam. No celular vira uma
 * folha embaixo, com botões grandes.
 */
export function JanelaDeSair({
  volta,
  total,
  guardada,
  sala,
  preparacao,
  aoContinuar,
  aoSair,
  aoTerminar,
}: Props) {
  const t = useTextos(TEXTOS);
  const id = useId();
  const dialogo = useRef<HTMLDialogElement>(null);
  const respondida = useRef(false);

  useEffect(() => {
    const elemento = dialogo.current;
    if (!elemento) return;
    if (!elemento.open) {
      if (typeof elemento.showModal === 'function') elemento.showModal();
      else elemento.setAttribute('open', '');
    }
    elemento.querySelector<HTMLButtonElement>('[data-continuar]')?.focus();
  }, []);

  const uma = (acao: () => void) => () => {
    if (respondida.current) return;
    respondida.current = true;
    acao();
  };

  const texto = sala
    ? t.sala
    : !guardada
      ? t.perde
      : preparacao
        ? t.naPreparacao
        : t.pausada(volta, total);

  return (
    <dialog
      ref={dialogo}
      className={styles.janela}
      aria-labelledby={`${id}-titulo`}
      aria-describedby={`${id}-texto`}
      onCancel={(evento) => {
        evento.preventDefault();
        uma(aoContinuar)();
      }}
      onClick={(evento) => {
        if (evento.target === evento.currentTarget) uma(aoContinuar)();
      }}
    >
      <div className={styles.conteudo}>
        <h2 id={`${id}-titulo`} className={styles.titulo}>
          {sala ? t.tituloDaSala : t.titulo}
        </h2>
        <div id={`${id}-texto`} className={styles.texto}>
          <p>{texto}</p>
          {aoTerminar && <p className={styles.dica}>{t.terminarDica}</p>}
        </div>
        <div className={styles.botoes}>
          <button
            type="button"
            data-continuar
            className={botao.primario}
            onClick={uma(aoContinuar)}
          >
            {t.continuar}
          </button>
          {aoTerminar && (
            <button type="button" className={botao.secundario} onClick={uma(aoTerminar)}>
              {t.terminar}
            </button>
          )}
          <button
            type="button"
            className={guardada && !sala ? botao.secundario : styles.perigo}
            onClick={uma(aoSair)}
          >
            {sala ? t.sairSala : guardada ? t.sairPausar : t.sairPerder}
          </button>
        </div>
      </div>
    </dialog>
  );
}

/** O Voltar do navegador (ou um link) quer sair da corrida: confirmar segue, cancelar fica. */
export interface PedidoDeSaida {
  aoConfirmar: () => void;
  aoCancelar: () => void;
}
