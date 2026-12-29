import { prontosParaPegar } from '@drs/contracts';
import { Link } from 'react-router';
import { useTextos } from '../../shared/i18n/idioma';
import botao from '../../shared/ui/botao.module.css';
import { useDiario } from '../oficina/api';
import { Bau } from '../oficina/Bau';
import styles from './BlocoDoJogo.module.css';

const TEXTOS = {
  pt: {
    correr: 'Correr',
    baus: 'Abrir baús',
    prontos: (n: number) => (n === 1 ? '1 prêmio pronto!' : `${n} prêmios prontos!`),
    semBau: 'Corra e ganhe um baú',
    missoes: (feitas: number, total: number) => `Missões de hoje ${feitas}/${total}`,
  },
  en: {
    correr: 'Race',
    baus: 'Open crates',
    prontos: (n: number) => (n === 1 ? '1 prize ready!' : `${n} prizes ready!`),
    semBau: 'Race to win a crate',
    missoes: (feitas: number, total: number) => `Today’s missions ${feitas}/${total}`,
  },
};

/**
 * Os prêmios do dia de quem tem conta. Fica num arquivo à parte, baixado só
 * para quem entrou: traz as regras do jogo, que pesam na abertura do site.
 */
export function PremiosDeHoje() {
  const t = useTextos(TEXTOS);
  const diario = useDiario();
  const prontos = diario ? prontosParaPegar(diario) : 0;

  return (
    <>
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
      <div className={styles.acoes}>
        <Link to="/corrida" className={`${botao.primario} ${styles.grande}`}>
          {t.correr}
        </Link>
        {prontos > 0 && (
          <Link to="/oficina" className={`${botao.dourado} ${styles.grande}`}>
            {t.baus}
          </Link>
        )}
      </div>
    </>
  );
}
