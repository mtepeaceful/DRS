import { barraDaMaestria, type IdDaCategoria, type OficinaDaCorridaDTO } from '@drs/contracts';
import { Link } from 'react-router';
import { useIdioma, useTextos } from '../../shared/i18n/idioma';
import botao from '../../shared/ui/botao.module.css';
import { Bau } from './Bau';
import { nomeDaPeca, NOMES_DOS_BAUS } from './cartas';
import styles from './OficinaNoFim.module.css';

const TEXTOS = {
  pt: {
    ganhou: 'Você ganhou!',
    semVaga: 'Você já tem baús demais guardados. Abra alguns para ganhar mais!',
    abrir: 'Abrir baú',
    rodagem: 'Rodagem das peças',
    combinou: '×2 pista certa',
    subiu: (nivel: number) => `Rodagem ${nivel}!`,
    voltas: (n: number) => `+${n} ${n === 1 ? 'volta' : 'voltas'}`,
    mais: (n: number) => `+${n} ${n === 1 ? 'peça' : 'peças'} ganhando rodagem`,
  },
  en: {
    ganhou: 'You won it!',
    semVaga: 'You have too many crates stored. Open some to win more!',
    abrir: 'Open crate',
    rodagem: 'Part mileage',
    combinou: '×2 right track',
    subiu: (nivel: number) => `Mileage ${nivel}!`,
    voltas: (n: number) => `+${n} ${n === 1 ? 'lap' : 'laps'}`,
    mais: (n: number) => `+${n} more ${n === 1 ? 'part' : 'parts'} gaining mileage`,
  },
};

/** O baú que a corrida deu, logo no topo do resultado, com o botão que leva a ele. */
export function BauDaCorrida({ oficina }: { oficina: OficinaDaCorridaDTO }) {
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();
  if (!oficina.bau && !oficina.semVaga) return null;

  return (
    <div className={`${styles.bloco} ${styles.ganho}`}>
      {oficina.bau && <Bau tipo={oficina.bau} />}
      <p>
        {oficina.bau ? (
          <>
            <strong>{NOMES_DOS_BAUS[idioma][oficina.bau]}</strong>
            {t.ganhou}
          </>
        ) : (
          t.semVaga
        )}
      </p>
      <Link to="/baus#da-corrida" className={botao.dourado}>
        {t.abrir}
      </Link>
    </div>
  );
}

/** A rodagem das peças que correram. */
export function RodagemNoFim({ oficina }: { oficina: OficinaDaCorridaDTO }) {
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

  if (oficina.maestria.length === 0) return null;

  return (
    <div className={styles.bloco}>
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
