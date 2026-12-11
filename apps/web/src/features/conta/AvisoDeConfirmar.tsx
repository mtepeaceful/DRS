import { Link } from 'react-router';
import { useTextos } from '../../shared/i18n/idioma';
import botao from '../../shared/ui/botao.module.css';
import { useReenviarConfirmacao, useUsuario } from './api';
import { useMensagemDaConta } from './mensagens';
import styles from './Conta.module.css';

const TEXTOS = {
  pt: {
    aviso:
      'Seu carro está guardado na conta, mas só aparece no seu perfil e em Garagens depois que você confirmar o email.',
    reenviar: 'Mandar o link de confirmação de novo',
    enviado: (email: string) => `Link enviado para ${email}. Confira também o spam.`,
    conta: 'Ver a conta',
  },
  en: {
    aviso:
      'Your car is kept in your account, but it only shows on your profile and in Garages after you confirm your email.',
    reenviar: 'Send the confirmation link again',
    enviado: (email: string) => `Link sent to ${email}. Check your spam folder too.`,
    conta: 'See the account',
  },
};

/** Para quem entrou mas não confirmou o email: o carro não aparece para os outros. */
export function AvisoDeConfirmar() {
  const t = useTextos(TEXTOS);
  const usuario = useUsuario().data;
  const reenviar = useReenviarConfirmacao();
  const mensagem = useMensagemDaConta();

  if (!usuario || usuario.emailVerified) {
    return null;
  }

  return (
    <div className={styles.avisoDeConfirmar} role="note">
      <p>{t.aviso}</p>
      {reenviar.isSuccess ? (
        <p role="status">{t.enviado(usuario.email)}</p>
      ) : (
        <div className={styles.acoes}>
          <button
            type="button"
            className={botao.secundario}
            disabled={reenviar.isPending}
            onClick={() => reenviar.mutate(usuario.email)}
          >
            {t.reenviar}
          </button>
          <Link to="/conta" className={botao.secundario}>
            {t.conta}
          </Link>
        </div>
      )}
      {reenviar.isError && <p role="alert">{mensagem(reenviar.error)}</p>}
    </div>
  );
}
