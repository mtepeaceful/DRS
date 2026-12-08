import { Link } from 'react-router';
import { useTextos } from '../../shared/i18n/idioma';
import { useUsuario } from './api';

const TEXTOS = {
  pt: { entrar: 'Entrar', suaConta: (apelido: string) => `Sua conta, @${apelido}` },
  en: { entrar: 'Sign in', suaConta: (apelido: string) => `Your account, @${apelido}` },
};

/** "Entrar" para quem não tem sessão; o apelido, com link para a conta, para quem tem. */
export function LinkDaConta({ className }: { className?: string | undefined }) {
  const t = useTextos(TEXTOS);
  const usuario = useUsuario();

  if (usuario.isPending) {
    return null;
  }

  if (!usuario.data) {
    return (
      <Link to="/entrar" className={className}>
        {t.entrar}
      </Link>
    );
  }

  const apelido = usuario.data.displayUsername || usuario.data.username;

  return (
    <Link to="/conta" className={className} aria-label={t.suaConta(apelido)}>
      @{apelido}
    </Link>
  );
}
