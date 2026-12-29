import {
  type ProgressoDTO,
  type RecompensasDaCorridaDTO,
  TETO_DE_CREDITOS_DAS_CONQUISTAS,
} from '@drs/contracts';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useTextos } from '../../shared/i18n/idioma';
import { NOMES_DAS_CONQUISTAS, NOMES_DAS_MISSOES } from './textosDasRecompensas';
import styles from './Recompensas.module.css';

const TEXTOS = {
  pt: {
    titulo: 'Recompensas',
    combo: (combo: number) => `Combo máximo ×${combo}`,
    xp: (xp: number) => `+${xp} XP`,
    chegada: 'Resultado da corrida',
    limpas: (n: number) => (n === 1 ? '1 volta sem erro' : `${n} voltas sem erro`),
    pontos: (n: number) => `+${n} pontos de piloto`,
    slot: 'Novo slot de token aberto!',
    trofeus: (n: number) => (n === 1 ? '+1 troféu para a roleta' : `+${n} troféus para a roleta`),
    usar: 'Usar agora',
    missaoFeita: 'Missão do dia',
    sequencia: (dias: number) => `${dias} ${dias === 1 ? 'dia seguido' : 'dias seguidos'}!`,
    nivel: (nivel: number) => `Nível ${nivel}`,
    subiu: (nivel: number) => `Subiu para o nível ${nivel}!`,
    teto: 'Os créditos das conquistas de hoje já chegaram ao teto. O XP continua.',
  },
  en: {
    titulo: 'Rewards',
    combo: (combo: number) => `Best combo ×${combo}`,
    xp: (xp: number) => `+${xp} XP`,
    chegada: 'Race result',
    limpas: (n: number) => (n === 1 ? '1 clean lap' : `${n} clean laps`),
    pontos: (n: number) => `+${n} driver points`,
    slot: 'New token slot open!',
    trofeus: (n: number) => (n === 1 ? '+1 trophy for the wheel' : `+${n} trophies for the wheel`),
    usar: 'Use now',
    missaoFeita: 'Daily mission',
    sequencia: (dias: number) => `${dias}-day streak!`,
    nivel: (nivel: number) => `Level ${nivel}`,
    subiu: (nivel: number) => `Level up: ${nivel}!`,
    teto: 'Today’s reward credits hit the cap. XP still counts.',
  },
};

/** O que a corrida rendeu: as conquistas, as missões, a sequência e a barra do nível. */
export function Recompensas({ recompensas }: { recompensas: RecompensasDaCorridaDTO }) {
  const t = useTextos(TEXTOS);
  const conquistas = useTextos(NOMES_DAS_CONQUISTAS);
  const missoes = useTextos(NOMES_DAS_MISSOES);
  const { progresso, nivelAntes, resultado, limpas, piloto } = recompensas;
  const subiu = progresso.nivel > nivelAntes;
  const porcentagem = Math.round((progresso.noNivel / progresso.paraOProximo) * 100);
  // A barra enche depois de aparecer (de zero, se subiu de nível).
  const [barra, setBarra] = useState(0);
  useEffect(() => {
    const quadro = requestAnimationFrame(() => setBarra(porcentagem));
    return () => cancelAnimationFrame(quadro);
  }, [porcentagem]);
  const semCreditos =
    recompensas.conquistas.length > 0 &&
    progresso.creditosDeHoje >= TETO_DE_CREDITOS_DAS_CONQUISTAS;

  return (
    <div className={styles.recompensas}>
      <p className={styles.titulo}>
        {t.titulo}
        <span className={styles.ganhos}>
          <strong>{t.xp(recompensas.xp)}</strong>
        </span>
      </p>
      {(recompensas.conquistas.length > 0 || resultado || limpas) && (
        <ul className={styles.conquistas}>
          {resultado && (
            <li>
              <span>{t.chegada}</span>
              <span className={styles.valor}>{t.xp(resultado.xp)}</span>
            </li>
          )}
          {limpas && limpas.voltas > 0 && (
            <li>
              <span>{t.limpas(limpas.voltas)}</span>
              <span className={styles.valor}>{t.xp(limpas.xp)}</span>
            </li>
          )}
          {recompensas.conquistas.map((item) => (
            <li key={item.tipo}>
              <span>
                {conquistas[item.tipo]}
                {item.quantas > 1 && ` ×${item.quantas}`}
              </span>
              <span className={styles.valor}>{t.xp(item.xp)}</span>
            </li>
          ))}
        </ul>
      )}
      {recompensas.combo > 1 && <p className={styles.combo}>{t.combo(recompensas.combo)}</p>}
      {recompensas.missoes.map((id) => {
        const missao = progresso.missoes.find((item) => item.id === id);
        return (
          <p key={id} className={styles.missao}>
            ✓ {t.missaoFeita}: {missoes[id](missao?.meta ?? 1)}
          </p>
        );
      })}
      {recompensas.sequencia && (
        <p className={styles.sequencia}>🔥 {t.sequencia(recompensas.sequencia.dias)}</p>
      )}
      <div className={subiu ? styles.nivelSubiu : styles.nivel}>
        <span>{subiu ? t.subiu(progresso.nivel) : t.nivel(progresso.nivel)}</span>
        <div
          className={styles.barra}
          role="progressbar"
          aria-label={t.nivel(progresso.nivel)}
          aria-valuemin={0}
          aria-valuemax={progresso.paraOProximo}
          aria-valuenow={progresso.noNivel}
        >
          <span style={{ width: `${barra}%` }} />
        </div>
        <span className={styles.xpDoNivel}>
          {progresso.noNivel}/{progresso.paraOProximo} XP
        </span>
      </div>
      {piloto && (piloto.pontos > 0 || piloto.slots > 0 || piloto.trofeus > 0) && (
        <div className={styles.doPiloto}>
          <ul>
            {piloto.pontos > 0 && <li>{t.pontos(piloto.pontos)}</li>}
            {piloto.slots > 0 && <li>{t.slot}</li>}
            {piloto.trofeus > 0 && <li>{t.trofeus(piloto.trofeus)}</li>}
          </ul>
          <Link to="/oficina?aba=pilotos">{t.usar} →</Link>
        </div>
      )}
      {semCreditos && <p className={styles.teto}>{t.teto}</p>}
    </div>
  );
}

const TEXTOS_DO_CHIP = {
  pt: {
    rotulo: 'Seu progresso',
    nivel: (nivel: number) => `Nível ${nivel}`,
    sequencia: (dias: number) => `🔥 ${dias} ${dias === 1 ? 'dia' : 'dias'}`,
    missoes: (feitas: number, total: number) => `Missões de hoje ${feitas}/${total}`,
  },
  en: {
    rotulo: 'Your progress',
    nivel: (nivel: number) => `Level ${nivel}`,
    sequencia: (dias: number) => `🔥 ${dias}-day streak`,
    missoes: (feitas: number, total: number) => `Today’s missions ${feitas}/${total}`,
  },
};

/** Nível, sequência de dias e as 3 missões do dia, em uma linha (página das corridas). */
export function ChipDoProgresso({ progresso }: { progresso: ProgressoDTO }) {
  const t = useTextos(TEXTOS_DO_CHIP);
  const missoes = useTextos(NOMES_DAS_MISSOES);
  const porcentagem = Math.round((progresso.noNivel / progresso.paraOProximo) * 100);

  return (
    <section className={styles.chip} aria-label={t.rotulo}>
      <span className={styles.chipNivel}>
        {t.nivel(progresso.nivel)}
        <span
          className={styles.barra}
          role="progressbar"
          aria-label={t.nivel(progresso.nivel)}
          aria-valuemin={0}
          aria-valuemax={progresso.paraOProximo}
          aria-valuenow={progresso.noNivel}
        >
          <span style={{ width: `${porcentagem}%` }} />
        </span>
      </span>
      {progresso.sequencia > 0 && <span>{t.sequencia(progresso.sequencia)}</span>}
      <details className={styles.chipMissoes}>
        <summary>
          {t.missoes(
            progresso.missoes.filter((missao) => missao.cumprida).length,
            progresso.missoes.length,
          )}
        </summary>
        <ul>
          {progresso.missoes.map((missao) => (
            <li key={missao.id} className={missao.cumprida ? styles.feita : undefined}>
              {missao.cumprida ? '✓ ' : ''}
              {missoes[missao.id](missao.meta)}
              {!missao.cumprida && missao.meta > 1 && ` · ${missao.feito}/${missao.meta}`}
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}
