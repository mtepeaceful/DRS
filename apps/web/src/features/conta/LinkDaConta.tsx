import { useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { useTextos } from '../../shared/i18n/idioma';
import { useProgresso } from '../corrida/progresso';
import { caminhoDoPerfil } from '../perfil/caminho';
import { useSair, useUsuario } from './api';
import styles from './LinkDaConta.module.css';

const TEXTOS = {
  pt: {
    entrar: 'Entrar',
    nivel: (nivel: number) => `Nível ${nivel}`,
    menuDaConta: (apelido: string) => `Menu da conta de @${apelido}`,
    perfil: 'Meu perfil',
    perfilDescricao: 'O seu carro e as suas corridas',
    configuracoes: 'Configurações da conta',
    sair: 'Sair',
  },
  en: {
    entrar: 'Sign in',
    nivel: (nivel: number) => `Level ${nivel}`,
    menuDaConta: (apelido: string) => `Account menu for @${apelido}`,
    perfil: 'My profile',
    perfilDescricao: 'Your car and your races',
    configuracoes: 'Account settings',
    sair: 'Sign out',
  },
};

/**
 * "Entrar" para quem não tem sessão. Para quem tem, o apelido: no topo, ele
 * abre um menu com o perfil público (o carro exposto), as configurações da
 * conta e Sair; na lista do celular, vira os dois links.
 */
export function LinkDaConta({
  className,
  emLista = false,
}: {
  className?: string | undefined;
  emLista?: boolean;
}) {
  const t = useTextos(TEXTOS);
  const usuario = useUsuario();
  const nivel = useProgresso(Boolean(usuario.data)).data?.nivel;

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

  if (emLista) {
    return (
      <>
        <Link to={caminhoDoPerfil(apelido)} className={className}>
          @{apelido}
          {nivel !== undefined && ` · ${t.nivel(nivel)}`} · {t.perfil}
        </Link>
        <Link to="/conta" className={className}>
          {t.configuracoes}
        </Link>
      </>
    );
  }

  return <MenuDaConta apelido={apelido} nivel={nivel} className={className} />;
}

function MenuDaConta({
  apelido,
  nivel,
  className,
}: {
  apelido: string;
  nivel?: number | undefined;
  className?: string | undefined;
}) {
  const t = useTextos(TEXTOS);
  const { pathname } = useLocation();
  const navegar = useNavigate();
  const sair = useSair();
  const painel = useId();
  const raiz = useRef<HTMLDivElement>(null);
  // Guarda onde o menu foi aberto: trocar de página fecha sozinho.
  const [abertoEm, setAbertoEm] = useState<string | null>(null);
  const aberto = abertoEm === pathname;

  useEffect(() => {
    if (!aberto) return;

    const fechar = (evento: Event) => {
      if (evento instanceof KeyboardEvent && evento.key !== 'Escape') return;
      if (evento.type === 'pointerdown' && raiz.current?.contains(evento.target as Node)) return;
      setAbertoEm(null);
    };
    window.addEventListener('keydown', fechar);
    window.addEventListener('pointerdown', fechar);

    return () => {
      window.removeEventListener('keydown', fechar);
      window.removeEventListener('pointerdown', fechar);
    };
  }, [aberto]);

  return (
    <div ref={raiz} className={styles.conta}>
      <button
        type="button"
        className={className}
        // Quem fala com o computador diz o que lê no botão: o nível entra no nome.
        aria-label={[t.menuDaConta(apelido), nivel !== undefined && t.nivel(nivel)]
          .filter(Boolean)
          .join(' ')}
        title={nivel === undefined ? undefined : t.nivel(nivel)}
        aria-expanded={aberto}
        aria-controls={painel}
        onClick={() => setAbertoEm(aberto ? null : pathname)}
      >
        <span className={styles.apelido}>@{apelido}</span>
        {nivel !== undefined && (
          <>
            {' '}
            <span className={styles.nivel}>{t.nivel(nivel)}</span>
          </>
        )}
        <svg className={styles.seta} viewBox="0 0 12 12" aria-hidden="true">
          <path d="M3 4.5l3 3 3-3" />
        </svg>
      </button>
      <div id={painel} className={styles.painel} hidden={!aberto}>
        <Link to={caminhoDoPerfil(apelido)} className={styles.item}>
          <strong>{t.perfil}</strong>
          <span>{t.perfilDescricao}</span>
        </Link>
        <Link to="/conta" className={styles.item}>
          <strong>{t.configuracoes}</strong>
        </Link>
        <button
          type="button"
          className={styles.item}
          disabled={sair.isPending}
          onClick={() => sair.mutate(undefined, { onSettled: () => void navegar('/') })}
        >
          <strong>{t.sair}</strong>
        </button>
      </div>
    </div>
  );
}
