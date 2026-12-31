import { Link } from 'react-router';
import { useTextos } from '../../shared/i18n/idioma';
import { useUsuario } from '../conta/api';
import { useMensagemDaConta } from '../conta/mensagens';
import { useCurtir, useMinhasCurtidas } from './api';
import styles from './Perfil.module.css';

const TEXTOS = {
  pt: {
    curtir: (apelido: string, total: number) => `Curtir a garagem de ${apelido} (${total})`,
    total: (total: number) => `${total} ${total === 1 ? 'curtida' : 'curtidas'}`,
  },
  en: {
    curtir: (apelido: string, total: number) => `Like ${apelido}'s garage (${total})`,
    total: (total: number) => `${total} ${total === 1 ? 'like' : 'likes'}`,
  },
};

/** O coração com o total: curte e descurte. Na própria garagem, só o total. */
export function BotaoCurtir({ apelido, total }: { apelido: string; total: number }) {
  const t = useTextos(TEXTOS);
  const mensagem = useMensagemDaConta();
  const usuario = useUsuario();
  const nome = apelido.toLowerCase();
  const minhas = useMinhasCurtidas(Boolean(usuario.data));
  const curtir = useCurtir();
  const curtida = minhas.data?.includes(nome) ?? false;

  if (usuario.data?.username === nome) {
    return <span className={styles.curtir}>♥ {t.total(total)}</span>;
  }

  if (!usuario.data) {
    return (
      <Link
        to="/entrar?voltar=/garagens"
        className={styles.curtir}
        aria-label={t.curtir(apelido, total)}
      >
        ♡ {total}
      </Link>
    );
  }

  return (
    <>
      <button
        type="button"
        className={styles.curtir}
        aria-pressed={curtida}
        aria-label={t.curtir(apelido, total)}
        disabled={curtir.isPending}
        onClick={() => curtir.mutate({ apelido: nome, curtir: !curtida })}
      >
        {curtida ? '♥' : '♡'} {total}
      </button>
      {curtir.error && <p role="alert">{mensagem(curtir.error)}</p>}
    </>
  );
}
