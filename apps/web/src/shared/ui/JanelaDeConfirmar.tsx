import { useCallback, useEffect, useId, useRef } from 'react';
import { useTextos } from '../i18n/idioma';
import botao from './botao.module.css';
import type { Aberta } from './Confirmar';
import styles from './Confirmar.module.css';

const TEXTOS = {
  pt: { cancelar: 'Cancelar' },
  en: { cancelar: 'Cancel' },
};

/** A janela da pergunta (veja useConfirmar). */
export function JanelaDeConfirmar({
  titulo,
  texto,
  confirmar,
  perigo,
  cancelar,
  responder,
}: Aberta) {
  const t = useTextos(TEXTOS);
  const id = useId();
  const dialogo = useRef<HTMLDialogElement>(null);
  const respondida = useRef(false);

  const responderUmaVez = useCallback(
    (sim: boolean) => {
      if (respondida.current) return;
      respondida.current = true;
      responder(sim);
    },
    [responder],
  );

  useEffect(() => {
    const elemento = dialogo.current;
    if (!elemento) return;
    // showModal deixa o resto da página inerte (fora do teclado e do leitor de tela).
    if (!elemento.open) {
      if (typeof elemento.showModal === 'function') elemento.showModal();
      else elemento.setAttribute('open', '');
    }
    elemento.querySelector<HTMLButtonElement>('[data-cancelar]')?.focus();
  }, []);

  return (
    <dialog
      ref={dialogo}
      className={styles.janela}
      aria-labelledby={`${id}-titulo`}
      aria-describedby={`${id}-texto`}
      onCancel={(evento) => {
        evento.preventDefault();
        responderUmaVez(false);
      }}
      onClick={(evento) => {
        if (evento.target === evento.currentTarget) responderUmaVez(false);
      }}
    >
      <div className={styles.conteudo}>
        <h2 id={`${id}-titulo`} className={styles.titulo}>
          {titulo}
        </h2>
        <div id={`${id}-texto`} className={styles.texto}>
          {texto}
        </div>
        <div className={styles.botoes}>
          <button
            type="button"
            data-cancelar
            className={botao.secundario}
            onClick={() => responderUmaVez(false)}
          >
            {cancelar ?? t.cancelar}
          </button>
          <button
            type="button"
            className={perigo ? styles.perigo : botao.primario}
            onClick={() => responderUmaVez(true)}
          >
            {confirmar}
          </button>
        </div>
      </div>
    </dialog>
  );
}
