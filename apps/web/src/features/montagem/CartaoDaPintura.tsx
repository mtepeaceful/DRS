import { Link } from 'react-router';
import { useTextos } from '../../shared/i18n/idioma';
import botao from '../../shared/ui/botao.module.css';
import styles from './MontagemPage.module.css';

const TEXTOS = {
  pt: {
    pintura: 'Pintura e adesivos',
    adesivos: (n: number) => (n === 0 ? 'sem adesivos' : n === 1 ? '1 adesivo' : `${n} adesivos`),
    texto: 'Cores, brilhos, pinturas prontas e adesivos, direto no carro.',
    abrir: 'Mudar pintura e adesivos',
    temporada: 'Ver a temporada das pinturas →',
  },
  en: {
    pintura: 'Paint and stickers',
    adesivos: (n: number) => (n === 0 ? 'no stickers' : n === 1 ? '1 sticker' : `${n} stickers`),
    texto: 'Colours, finishes, ready liveries and stickers, right on the car.',
    abrir: 'Change paint and stickers',
    temporada: 'See the season in liveries →',
  },
};

/** Na garagem de peças: a pintura de agora e a porta para a tela dela. */
export function CartaoDaPintura({
  nome,
  adesivos,
  para,
  vaga,
}: {
  nome: string;
  adesivos: number;
  /** /personalizar com o carro montado no endereço. */
  para: string;
  vaga: number | null;
}) {
  const t = useTextos(TEXTOS);

  return (
    <section className={styles.categoria} aria-label={t.pintura}>
      <h3 className={styles.legenda}>{t.pintura}</h3>
      <p>
        <strong>{nome}</strong> · {t.adesivos(adesivos)}
      </p>
      <p className={styles.descricao}>{t.texto}</p>
      <Link to={para} state={{ vaga }} className={botao.primario}>
        {t.abrir}
      </Link>
      <Link to="/pinturas" className={styles.linkDaTemporada}>
        {t.temporada}
      </Link>
    </section>
  );
}
