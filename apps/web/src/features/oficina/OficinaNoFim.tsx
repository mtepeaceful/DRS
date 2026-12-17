import {
  barraDaMaestria,
  type IdDaCategoria,
  type OficinaDaCorridaDTO,
  type TipoDeBau,
} from '@drs/contracts';
import { Link } from 'react-router';
import { useIdioma, useTextos } from '../../shared/i18n/idioma';
import { nomeDaPeca } from './cartas';
import styles from './OficinaNoFim.module.css';

const TEXTOS = {
  pt: {
    titulo: 'Oficina Lendária',
    baus: (n: number) => (n === 1 ? '+1 baú' : `+${n} baús`),
    tipos: {
      'boas-vindas': 'boas-vindas',
      dia: '1ª corrida do dia',
      missao: 'missão',
      gp: 'objetivo do GP',
      teste: 'teste',
    } satisfies Record<TipoDeBau, string>,
    abrir: (n: number) => `Abrir ${n} ${n === 1 ? 'baú' : 'baús'} na Oficina →`,
    maestria: 'Maestria das peças',
    combinou: '×2 pista certa',
    subiu: (nivel: number) => `Maestria ${nivel}!`,
    faltam: (n: number) => `faltam ${n}`,
    mais: (n: number) => `+${n} ${n === 1 ? 'peça' : 'peças'} ganhando maestria`,
  },
  en: {
    titulo: 'Legendary Workshop',
    baus: (n: number) => (n === 1 ? '+1 crate' : `+${n} crates`),
    tipos: {
      'boas-vindas': 'welcome',
      dia: 'first race of the day',
      missao: 'mission',
      gp: 'GP goal',
      teste: 'test',
    } satisfies Record<TipoDeBau, string>,
    abrir: (n: number) => `Open ${n} ${n === 1 ? 'crate' : 'crates'} in the Workshop →`,
    maestria: 'Part mastery',
    combinou: '×2 right track',
    subiu: (nivel: number) => `Mastery ${nivel}!`,
    faltam: (n: number) => `${n} to go`,
    mais: (n: number) => `+${n} more ${n === 1 ? 'part' : 'parts'} gaining mastery`,
  },
};

/** No fim da corrida: os baús ganhos e as barras de maestria das peças que correram. */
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

  if (oficina.baus.length === 0 && oficina.maestria.length === 0 && oficina.fechados === 0) {
    return null;
  }

  return (
    <div className={styles.bloco}>
      <p className={styles.titulo}>
        {t.titulo}
        {oficina.baus.length > 0 && <strong>{t.baus(oficina.baus.length)}</strong>}
      </p>
      {oficina.baus.length > 0 && (
        <p className={styles.fontes}>{oficina.baus.map((tipo) => t.tipos[tipo]).join(' · ')}</p>
      )}
      {oficina.maestria.length > 0 && (
        <ul className={styles.maestria} aria-label={t.maestria}>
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
                  {subiu
                    ? t.subiu(depois.nivel)
                    : `+${ganho.voltas}${depois.faltam !== null ? ` · ${t.faltam(depois.faltam)}` : ''}`}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {resto > 0 && <p className={styles.fontes}>{t.mais(resto)}</p>}
      {oficina.fechados > 0 && (
        <Link to="/oficina" className={styles.abrir}>
          {t.abrir(oficina.fechados)}
        </Link>
      )}
    </div>
  );
}
