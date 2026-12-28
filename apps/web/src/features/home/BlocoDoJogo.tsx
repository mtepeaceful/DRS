import { prontosParaPegar } from '@drs/contracts';
import { Link } from 'react-router';
import { useTextos } from '../../shared/i18n/idioma';
import botao from '../../shared/ui/botao.module.css';
import { useUsuario } from '../conta/api';
import { FotoDoCarro } from '../garagem/FotoDoCarro';
import { carroDaEquipe } from '../garagem/modelos';
import { useDiario } from '../oficina/api';
import { Bau } from '../oficina/Bau';
import styles from './BlocoDoJogo.module.css';

const TEXTOS = {
  pt: {
    titulo: 'Monte seu carro, corra e abra baús',
    gratis: 'Grátis, sem baixar nada e sem criar conta.',
    jogar: 'Jogar agora',
    criar: 'Criar conta e ganhar 3 baús',
    correr: 'Correr',
    baus: 'Abrir baús',
    prontos: (n: number) => (n === 1 ? '1 prêmio pronto!' : `${n} prêmios prontos!`),
    semBau: 'Corra e ganhe um baú',
    missoes: (feitas: number, total: number) => `Missões de hoje ${feitas}/${total}`,
  },
  en: {
    titulo: 'Build your car, race and open crates',
    gratis: 'Free, with nothing to download and no account needed.',
    jogar: 'Play now',
    criar: 'Create an account and get 3 crates',
    correr: 'Race',
    baus: 'Open crates',
    prontos: (n: number) => (n === 1 ? '1 prize ready!' : `${n} prizes ready!`),
    semBau: 'Race to win a crate',
    missoes: (feitas: number, total: number) => `Today’s missions ${feitas}/${total}`,
  },
};

/** O jogo no topo da página inicial: um botão para jogar e, com conta, os prêmios do dia. */
export function BlocoDoJogo() {
  const t = useTextos(TEXTOS);
  const usuario = useUsuario();
  const diario = useDiario();
  const prontos = diario ? prontosParaPegar(diario) : 0;

  return (
    <section className={styles.bloco} aria-labelledby="o-jogo">
      <div className={styles.texto}>
        <h2 id="o-jogo" className={styles.titulo}>
          {t.titulo}
        </h2>
        {usuario.data ? (
          <p className={styles.hoje}>
            {prontos > 0 && <Bau tipo="diario" />}
            <span>
              <strong>{prontos > 0 ? t.prontos(prontos) : t.semBau}</strong>
              {diario && (
                <span>
                  {t.missoes(
                    diario.contratos.lista.filter((missao) => missao.cumprida).length,
                    diario.contratos.lista.length,
                  )}
                </span>
              )}
            </span>
          </p>
        ) : (
          <p className={styles.gratis}>{t.gratis}</p>
        )}
        <div className={styles.acoes}>
          <Link to="/corrida" className={`${botao.primario} ${styles.grande}`}>
            {usuario.data ? t.correr : t.jogar}
          </Link>
          {usuario.data
            ? prontos > 0 && (
                <Link to="/oficina" className={`${botao.dourado} ${styles.grande}`}>
                  {t.baus}
                </Link>
              )
            : !usuario.isPending && (
                <Link to="/criar-conta" className={`${botao.secundario} ${styles.grande}`}>
                  {t.criar}
                </Link>
              )}
        </div>
      </div>
      <div className={styles.carro} aria-hidden="true">
        <FotoDoCarro modelo={carroDaEquipe('mclaren')} />
      </div>
    </section>
  );
}
