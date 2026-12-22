import { COMUNS } from '../../shared/i18n/comuns';
import { useTextos } from '../../shared/i18n/idioma';
import styles from './acervo.module.css';

const TEXTOS = {
  pt: { dados: 'Dados históricos:', licenca: ', sob a licença CC BY 4.0.' },
  en: { dados: 'Historical data:', licenca: ', under the CC BY 4.0 licence.' },
};

export function CreditoDoAcervo() {
  const t = useTextos(TEXTOS);
  const comuns = useTextos(COMUNS);

  return (
    <p className={styles.credito}>
      {t.dados}{' '}
      <a href="https://github.com/f1db/f1db" target="_blank" rel="noopener noreferrer">
        F1DB
        <span className="apenas-leitor">{comuns.novaAba}</span>
      </a>
      {t.licenca}
    </p>
  );
}
