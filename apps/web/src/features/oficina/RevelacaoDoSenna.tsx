import { COSMETICO_DO_SENNA } from '@drs/contracts';
import { Link } from 'react-router';
import { useIdioma, useTextos } from '../../shared/i18n/idioma';
import { Compartilhar } from '../perfil/Compartilhar';
import styles from './AberturaDoBau.module.css';
import { NOMES_DAS_RARIDADES } from './cartas';

const TEXTOS = {
  pt: {
    nome: 'Pintura do Senna',
    seu: 'É seu. O número 12 e as cores do capacete.',
    usar: 'Usar agora',
    mostrar: 'Mostrar para um amigo',
    convite: 'Ganhei a Pintura do Senna no DRS!',
    outras: 'Ver as outras cartas',
  },
  en: {
    nome: 'Senna livery',
    seu: "It's yours. Number 12 and the helmet colours.",
    usar: 'Use it now',
    mostrar: 'Show a friend',
    convite: 'I won the Senna livery in DRS!',
    outras: 'See the other cards',
  },
};

/** A hora do prêmio máximo: a Pintura do Senna sozinha na tela. */
export function RevelacaoDoSenna({ aoFechar }: { aoFechar: () => void }) {
  const t = useTextos(TEXTOS);
  const raridade = NOMES_DAS_RARIDADES[useIdioma()].mitica;

  return (
    <section className={styles.senna} aria-label={t.nome}>
      <b>{raridade}</b>
      <h2>{t.nome}</h2>
      <img src="/itens/tributo-senna-grande.webp" alt="" width={1400} height={700} />
      <p>{t.seu}</p>
      <div className={styles.botoes}>
        <Link
          to="/personalizar"
          state={{ usar: COSMETICO_DO_SENNA }}
          data-seguir=""
          className={styles.continuar}
        >
          {t.usar}
        </Link>
        <Compartilhar caminho="/garagem?pintura=senna" titulo={t.convite} rotulo={t.mostrar} />
      </div>
      <button type="button" className={styles.pular} onClick={aoFechar}>
        {t.outras}
      </button>
    </section>
  );
}
