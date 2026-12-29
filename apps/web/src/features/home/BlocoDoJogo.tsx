import { lazy, Suspense } from 'react';
import { Link } from 'react-router';
import { useTextos } from '../../shared/i18n/idioma';
import botao from '../../shared/ui/botao.module.css';
import { useUsuario } from '../conta/api';
import { enderecoDoLado } from '../garagem/arquivos';
import styles from './BlocoDoJogo.module.css';

const PremiosDeHoje = lazy(() =>
  import('./PremiosDeHoje').then((m) => ({ default: m.PremiosDeHoje })),
);

const TEXTOS = {
  pt: {
    titulo: 'Monte seu carro, corra e abra baús',
    gratis: 'Grátis, sem baixar nada e sem criar conta.',
    jogar: 'Jogar agora',
    criar: 'Criar conta e ganhar 3 baús',
  },
  en: {
    titulo: 'Build your car, race and open crates',
    gratis: 'Free, with nothing to download and no account needed.',
    jogar: 'Play now',
    criar: 'Create an account and get 3 crates',
  },
};

/** O jogo no topo da página inicial: um botão para jogar e, com conta, os prêmios do dia. */
export function BlocoDoJogo() {
  const t = useTextos(TEXTOS);
  const usuario = useUsuario();
  const jogar = (
    <>
      <p className={styles.gratis}>{t.gratis}</p>
      <div className={styles.acoes}>
        <Link to="/corrida" className={`${botao.primario} ${styles.grande}`}>
          {t.jogar}
        </Link>
        {!usuario.data && !usuario.isPending && (
          <Link to="/criar-conta" className={`${botao.secundario} ${styles.grande}`}>
            {t.criar}
          </Link>
        )}
      </div>
    </>
  );

  return (
    <section className={styles.bloco} aria-labelledby="o-jogo">
      <div className={styles.texto}>
        <h2 id="o-jogo" className={styles.titulo}>
          {t.titulo}
        </h2>
        {usuario.data ? (
          <Suspense fallback={jogar}>
            <PremiosDeHoje />
          </Suspense>
        ) : (
          jogar
        )}
      </div>
      <div className={styles.carro} aria-hidden="true">
        <img src={enderecoDoLado('mcl40')} width={1200} height={360} alt="" decoding="async" />
      </div>
    </section>
  );
}
