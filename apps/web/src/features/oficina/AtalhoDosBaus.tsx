import { Link } from 'react-router';
import { useTextos } from '../../shared/i18n/idioma';
import { useUsuario } from '../conta/api';
import { Bau } from './Bau';
import styles from './Oficina.module.css';
import { useProntos } from './useProntos';

const TEXTOS = {
  pt: {
    baus: 'Baús',
    prontos: (n: number) => (n === 1 ? '1 prêmio pronto!' : `${n} prêmios prontos!`),
    gire: 'Gire e ganhe peças na hora',
    abrir: 'Abrir',
    convite: 'Ganhe 3 baús agora',
    conviteTexto: 'E mais um baú grátis todo dia.',
    criar: 'Criar conta',
    entrar: 'Já tenho conta',
  },
  en: {
    baus: 'Crates',
    prontos: (n: number) => (n === 1 ? '1 prize ready!' : `${n} prizes ready!`),
    gire: 'Spin and win parts right away',
    abrir: 'Open',
    convite: 'Get 3 crates now',
    conviteTexto: 'Plus a free crate every day.',
    criar: 'Create account',
    entrar: 'I have an account',
  },
};

/** O caminho das peças para a tela dos baús; sem conta, o convite para entrar. */
export function AtalhoDosBaus() {
  const t = useTextos(TEXTOS);
  const usuario = useUsuario();
  const prontos = useProntos();

  if (!usuario.data) {
    return usuario.isPending ? null : <ConviteDosBaus voltar="/oficina" />;
  }

  return (
    <article className={styles.premio} data-pronto={prontos > 0 ? '' : undefined}>
      <Bau tipo="ouro" />
      <div>
        <h3>{t.baus}</h3>
        <p>{prontos > 0 ? t.prontos(prontos) : t.gire}</p>
      </div>
      <Link to="/baus" className={styles.dourado}>
        {t.abrir}
      </Link>
    </article>
  );
}

export function ConviteDosBaus({ voltar }: { voltar: string }) {
  const t = useTextos(TEXTOS);

  return (
    <article className={styles.premio} data-pronto="">
      <Bau tipo="diario" />
      <div>
        <h3>{t.convite}</h3>
        <p>{t.conviteTexto}</p>
      </div>
      <div>
        <Link to="/criar-conta" className={styles.vermelho}>
          {t.criar}
        </Link>
        <Link to={`/entrar?voltar=${voltar}`} className={styles.discreto}>
          {t.entrar}
        </Link>
      </div>
    </article>
  );
}
