import { useState } from 'react';
import { useTextos } from '../../shared/i18n/idioma';
import botao from '../../shared/ui/botao.module.css';

const TEXTOS = {
  pt: { compartilhar: 'Compartilhar o link', copiado: 'Link copiado.', falhou: 'Copie o link: ' },
  en: { compartilhar: 'Share the link', copiado: 'Link copied.', falhou: 'Copy the link: ' },
};

/** Compartilha (no celular) ou copia um link do site. */
export function Compartilhar({
  caminho,
  titulo,
  rotulo,
}: {
  caminho: string;
  titulo: string;
  /** Outro texto no botão. */
  rotulo?: string;
}) {
  const t = useTextos(TEXTOS);
  const [aviso, setAviso] = useState('');
  const link = new URL(caminho, window.location.origin).toString();

  async function compartilhar() {
    if (navigator.share) {
      try {
        await navigator.share({ title: titulo, url: link });
        return;
      } catch (erro) {
        if (erro instanceof DOMException && erro.name === 'AbortError') return;
      }
    }

    try {
      await navigator.clipboard.writeText(link);
      setAviso(t.copiado);
    } catch {
      setAviso(`${t.falhou}${link}`);
    }
  }

  return (
    <>
      <button type="button" className={botao.secundario} onClick={() => void compartilhar()}>
        {rotulo ?? t.compartilhar}
      </button>
      <span role="status" aria-live="polite">
        {aviso}
      </span>
    </>
  );
}
