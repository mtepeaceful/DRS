import { barraDaMaestria, type IdDaCategoria, type OficinaDaCorridaDTO } from '@drs/contracts';
import { Link } from 'react-router';
import { useIdioma, useTextos } from '../../shared/i18n/idioma';
import { Bau } from './Bau';
import { nomeDaPeca, NOMES_DOS_BAUS } from './cartas';
import styles from './OficinaNoFim.module.css';

const TEXTOS = {
  pt: {
    ganhou: 'Você ganhou!',
    semVaga: 'Suas 4 vagas estão cheias. Abra um baú para caber outro!',
    abrir: 'Ver meus baús →',
    rodagem: 'Rodagem das peças',
    combinou: '×2 pista certa',
    subiu: (nivel: number) => `Rodagem ${nivel}!`,
    voltas: (n: number) => `+${n} ${n === 1 ? 'volta' : 'voltas'}`,
    mais: (n: number) => `+${n} ${n === 1 ? 'peça' : 'peças'} ganhando rodagem`,
  },
  en: {
    ganhou: 'You won it!',
    semVaga: 'Your 4 slots are full. Open a crate to fit another!',
    abrir: 'See my crates →',
    rodagem: 'Part mileage',
    combinou: '×2 right track',
    subiu: (nivel: number) => `Mileage ${nivel}!`,
    voltas: (n: number) => `+${n} ${n === 1 ? 'lap' : 'laps'}`,
    mais: (n: number) => `+${n} more ${n === 1 ? 'part' : 'parts'} gaining mileage`,
  },
};

/** No fim da corrida: o baú ganho e a rodagem das peças que correram. */
export function OficinaNoFim({ oficina }: { oficina: OficinaDaCorridaDTO }) {
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();

  // As que subiram de nível primeiro; no máximo 3 linhas para caber no cartão do fim.
  const ordenadas = [...oficina.maestria].sort((a, b) => {
    const subiu = (g: typeof a) =>
      barraDaMaestria(g.depois).nivel > barraDaMaestria(g.antes).nivel ? 1 : 0;
    return subiu(b) - subiu(a) || b.voltas - a.voltas;
  });
  const linhas = ordenadas.slice(0, 3);
  const resto = ordenadas.length - linhas.length;

  if (!oficina.bau && !oficina.semVaga && oficina.maestria.length === 0) return null;

  return (
    <div className={styles.bloco}>
      {oficina.bau && (
        <div className={styles.ganho}>
          <Bau tipo={oficina.bau} />
          <p>
            <strong>{NOMES_DOS_BAUS[idioma][oficina.bau]}</strong>
            {t.ganhou}
          </p>
          <Link to="/oficina" className={styles.abrir}>
            {t.abrir}
          </Link>
        </div>
      )}
      {oficina.semVaga && (
        <div className={styles.ganho}>
          <p>{t.semVaga}</p>
          <Link to="/oficina" className={styles.abrir}>
            {t.abrir}
          </Link>
        </div>
      )}
      {oficina.maestria.length > 0 && (
        <ul className={styles.maestria} aria-label={t.rodagem}>
          {linhas.map((ganho) => {
            const antes = barraDaMaestria(ganho.antes);
            const depois = barraDaMaestria(ganho.depois);
            const subiu = depois.nivel > antes.nivel;
            return (
              <li key={`${ganho.categoria}:${ganho.peca}`}>
                <span className={styles.nome}>
                  {nomeDaPeca(ganho.categoria as IdDaCategoria, ganho.peca, idioma)}
                  {ganho.combinou && <em>{t.combinou}</em>}
                </span>
                <span className={styles.barra}>
                  <span
                    style={{
                      width: `${depois.doNivel ? (depois.noNivel / depois.doNivel) * 100 : 100}%`,
                    }}
                  />
                </span>
                <span className={subiu ? styles.subiu : styles.valor}>
                  {subiu ? t.subiu(depois.nivel) : t.voltas(ganho.voltas)}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {resto > 0 && <p className={styles.fontes}>{t.mais(resto)}</p>}
    </div>
  );
}
