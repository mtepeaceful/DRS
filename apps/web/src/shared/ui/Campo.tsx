import { type ComponentProps, type ReactNode, useId, useState } from 'react';
import { useTextos } from '../i18n/idioma';
import styles from './Campo.module.css';

interface PropsDoCampo {
  rotulo: string;
  erro?: string | undefined;
  dica?: string | undefined;
}

function Moldura({
  id,
  rotulo,
  erro,
  dica,
  children,
}: PropsDoCampo & { id: string; children: ReactNode }) {
  return (
    <div className={styles.campo}>
      <label htmlFor={id} className={styles.rotulo}>
        {rotulo}
      </label>
      {children}
      {dica && !erro && (
        <p id={`${id}-dica`} className={styles.dica}>
          {dica}
        </p>
      )}
      {erro && (
        <p id={`${id}-erro`} className={styles.erro} role="alert">
          {erro}
        </p>
      )}
    </div>
  );
}

function descricao(id: string, erro?: string, dica?: string) {
  if (erro) {
    return `${id}-erro`;
  }

  return dica ? `${id}-dica` : undefined;
}

export function CampoDeTexto({
  rotulo,
  erro,
  dica,
  ...input
}: PropsDoCampo & ComponentProps<'input'>) {
  const id = useId();

  return (
    <Moldura id={id} rotulo={rotulo} erro={erro} dica={dica}>
      <input
        {...input}
        id={id}
        className={styles.controle}
        aria-invalid={erro ? true : undefined}
        aria-describedby={descricao(id, erro, dica)}
      />
    </Moldura>
  );
}

export function CampoDeSelecao({
  rotulo,
  erro,
  dica,
  children,
  ...select
}: PropsDoCampo & ComponentProps<'select'>) {
  const id = useId();

  return (
    <Moldura id={id} rotulo={rotulo} erro={erro} dica={dica}>
      <select
        {...select}
        id={id}
        className={styles.controle}
        aria-invalid={erro ? true : undefined}
        aria-describedby={descricao(id, erro, dica)}
      >
        {children}
      </select>
    </Moldura>
  );
}

const TEXTOS_DA_SENHA = {
  pt: { mostrar: 'Mostrar a senha', esconder: 'Esconder a senha' },
  en: { mostrar: 'Show password', esconder: 'Hide password' },
};

/** Campo de senha com o botão de olho, para conferir o que foi digitado. */
export function CampoDeSenha({
  rotulo,
  erro,
  dica,
  ...input
}: PropsDoCampo & Omit<ComponentProps<'input'>, 'type'>) {
  const id = useId();
  const [visivel, setVisivel] = useState(false);
  const t = useTextos(TEXTOS_DA_SENHA);

  return (
    <Moldura id={id} rotulo={rotulo} erro={erro} dica={dica}>
      <div className={styles.comBotao}>
        <input
          {...input}
          id={id}
          type={visivel ? 'text' : 'password'}
          className={styles.controle}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          aria-invalid={erro ? true : undefined}
          aria-describedby={descricao(id, erro, dica)}
        />
        <button
          type="button"
          className={styles.olho}
          aria-label={visivel ? t.esconder : t.mostrar}
          aria-pressed={visivel}
          aria-controls={id}
          title={visivel ? t.esconder : t.mostrar}
          onClick={() => setVisivel((atual) => !atual)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
            <circle cx="12" cy="12" r="3" />
            {visivel && <path d="M4 4l16 16" />}
          </svg>
        </button>
      </div>
    </Moldura>
  );
}
