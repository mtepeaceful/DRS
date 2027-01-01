import { type FormEvent, useEffect, useId, useRef, useState } from 'react';
import { useTextos } from '../../shared/i18n/idioma';
import botao from '../../shared/ui/botao.module.css';
import confirmar from '../../shared/ui/Confirmar.module.css';
import { useMensagemDaConta } from '../conta/mensagens';
import styles from './MontagemPage.module.css';

const TEXTOS = {
  pt: {
    titulo: 'Renomear o carro',
    nome: 'Nome do carro',
    vazio: 'Dê um nome ao carro.',
    salvar: 'Salvar nome',
    cancelar: 'Cancelar',
  },
  en: {
    titulo: 'Rename the car',
    nome: 'Car name',
    vazio: 'Give the car a name.',
    salvar: 'Save name',
    cancelar: 'Cancel',
  },
};

interface Props {
  nome: string;
  aoRenomear: (nome: string) => Promise<void>;
  aoFechar: () => void;
}

export function RenomearCarro({ nome: atual, aoRenomear, aoFechar }: Props) {
  const t = useTextos(TEXTOS);
  const id = useId();
  const dialogo = useRef<HTMLDialogElement>(null);
  const [nome, setNome] = useState(atual);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const mensagem = useMensagemDaConta();

  useEffect(() => {
    const elemento = dialogo.current;
    if (!elemento) return;
    // Quem abriu a janela recebe o foco de volta quando ela sai da tela.
    const antes = document.activeElement as HTMLElement | null;
    if (typeof elemento.showModal === 'function') elemento.showModal();
    else elemento.setAttribute('open', '');
    elemento.querySelector<HTMLInputElement>('input')?.select();
    return () => {
      elemento.close?.();
      if (antes?.isConnected) antes.focus();
    };
  }, []);

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    if (enviando) return;
    if (!nome.trim()) {
      setErro(t.vazio);
      return;
    }
    setEnviando(true);
    try {
      await aoRenomear(nome.trim());
      aoFechar();
    } catch (falha) {
      setErro(mensagem(falha));
      setEnviando(false);
    }
  }

  return (
    <dialog
      ref={dialogo}
      className={confirmar.janela}
      aria-labelledby={`${id}-titulo`}
      onCancel={(evento) => {
        evento.preventDefault();
        aoFechar();
      }}
    >
      <form className={confirmar.conteudo} onSubmit={enviar} noValidate>
        <h2 id={`${id}-titulo`} className={confirmar.titulo}>
          {t.titulo}
        </h2>
        <label htmlFor={`${id}-nome`} className={styles.rotulo}>
          {t.nome}
        </label>
        <input
          id={`${id}-nome`}
          className={styles.campoDoNome}
          value={nome}
          maxLength={30}
          autoComplete="off"
          onChange={(evento) => setNome(evento.target.value)}
        />
        <small className={styles.contagem} aria-hidden="true">
          {nome.length}/30
        </small>
        {erro && (
          <p className={styles.motivo} role="alert">
            {erro}
          </p>
        )}
        <div className={confirmar.botoes}>
          <button type="button" className={botao.secundario} onClick={aoFechar}>
            {t.cancelar}
          </button>
          <button type="submit" className={botao.primario} disabled={enviando}>
            {t.salvar}
          </button>
        </div>
      </form>
    </dialog>
  );
}
