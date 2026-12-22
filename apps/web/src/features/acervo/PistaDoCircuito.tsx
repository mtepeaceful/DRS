import type { AcervoDoCircuitoDTO } from '@drs/contracts';
import { porIdioma, useTextos } from '../../shared/i18n/idioma';
import { faixasDeAnos } from './anos';
import styles from './acervo.module.css';

const TEXTOS = {
  pt: {
    titulo: 'A pista',
    comprimento: 'Extensão',
    curvas: 'Curvas',
    sentido: 'Sentido',
    tipo: 'Tipo',
    sentidos: { CLOCKWISE: 'Horário', ANTI_CLOCKWISE: 'Anti-horário' },
    tipos: { RACE: 'Autódromo', STREET: 'Circuito de rua', ROAD: 'Estradas fechadas' },
    evolucao: 'Como o traçado mudou',
    tracado: (km: string, curvas: number) => `${km} km, ${curvas} curvas`,
    corridas: (n: number) => (n === 1 ? '1 corrida' : `${n} corridas`),
  },
  en: {
    titulo: 'The track',
    comprimento: 'Length',
    curvas: 'Turns',
    sentido: 'Direction',
    tipo: 'Type',
    sentidos: { CLOCKWISE: 'Clockwise', ANTI_CLOCKWISE: 'Anti-clockwise' },
    tipos: { RACE: 'Race circuit', STREET: 'Street circuit', ROAD: 'Closed public roads' },
    evolucao: 'How the layout changed',
    tracado: (km: string, curvas: number) => `${km} km, ${curvas} turns`,
    corridas: (n: number) => (n === 1 ? '1 race' : `${n} races`),
  },
};

const quilometros = porIdioma(
  (locale) => new Intl.NumberFormat(locale, { minimumFractionDigits: 3, maximumFractionDigits: 3 }),
);

export function PistaDoCircuito({ pista }: { pista: AcervoDoCircuitoDTO }) {
  const t = useTextos(TEXTOS);
  const medidas = [
    [t.comprimento, `${quilometros().format(pista.comprimento)} km`],
    [t.curvas, pista.curvas],
    [t.sentido, t.sentidos[pista.sentido]],
    [t.tipo, t.tipos[pista.tipo]],
  ];

  return (
    <section className={styles.cartao} aria-labelledby="pista-do-circuito">
      <h2 id="pista-do-circuito" className={styles.titulo}>
        {t.titulo}
      </h2>
      <dl className={styles.medidas}>
        {medidas.map(([rotulo, valor]) => (
          <div key={rotulo}>
            <dt>{rotulo}</dt>
            <dd>{valor}</dd>
          </div>
        ))}
      </dl>
      {pista.tracados.length > 1 && (
        <>
          <h3 className={styles.nota}>{t.evolucao}</h3>
          <ol className={styles.lista}>
            {pista.tracados.map((tracado) => (
              <li key={`${tracado.comprimento}-${tracado.curvas}-${tracado.anos[0] ?? ''}`}>
                <span className={styles.quem}>
                  {t.tracado(quilometros().format(tracado.comprimento), tracado.curvas)}
                  <span className={styles.detalhe}>{faixasDeAnos(tracado.anos)}</span>
                </span>
                <span className={styles.valor}>{t.corridas(tracado.corridas)}</span>
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}
