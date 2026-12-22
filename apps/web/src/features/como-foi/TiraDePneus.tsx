import type { CompostoDaCorrida, CorridaContadaDTO } from '@drs/contracts';
import { Fragment } from 'react';
import { porIdioma, useTextos } from '../../shared/i18n/idioma';
import styles from './ComoFoi.module.css';

const LETRAS: Record<CompostoDaCorrida, string> = {
  SOFT: 'S',
  MEDIUM: 'M',
  HARD: 'H',
  INTERMEDIATE: 'I',
  WET: 'W',
  UNKNOWN: '?',
};

const TEXTOS = {
  pt: {
    titulo: 'Pneus e paradas',
    nota: 'Cada faixa é um jogo de pneus. O número é quantas voltas ele durou.',
    compostos: {
      SOFT: 'Macio',
      MEDIUM: 'Médio',
      HARD: 'Duro',
      INTERMEDIATE: 'Intermediário',
      WET: 'Chuva',
      UNKNOWN: 'Desconhecido',
    } as Record<CompostoDaCorrida, string>,
    interrupcao: 'Safety car ou bandeira vermelha',
    voltas: (de: number, ate: number) => `voltas ${de} a ${ate}`,
    usado: (n: number) => `, com ${n} ${n === 1 ? 'volta' : 'voltas'} de uso`,
    semPneusCurto: 'Sem dado confiável',
    semPneus: 'A fonte informou pneus que não batem com as paradas',
    volta: 'Volta',
    tabela: 'Ver tudo em tabela',
    piloto: 'Piloto',
    pneus: 'Pneus',
    paradas: 'Paradas',
    parada: (volta: number) => `Volta ${volta}`,
    parado: (s: string) => `${s} s parado`,
    pitLane: (s: string) => `${s} s no pit lane`,
    nenhuma: 'Nenhuma',
  },
  en: {
    titulo: 'Tyres and pit stops',
    nota: 'Each strip is a set of tyres. The number is how many laps it lasted.',
    compostos: {
      SOFT: 'Soft',
      MEDIUM: 'Medium',
      HARD: 'Hard',
      INTERMEDIATE: 'Intermediate',
      WET: 'Wet',
      UNKNOWN: 'Unknown',
    } as Record<CompostoDaCorrida, string>,
    interrupcao: 'Safety car or red flag',
    voltas: (de: number, ate: number) => `laps ${de} to ${ate}`,
    usado: (n: number) => `, ${n} ${n === 1 ? 'lap' : 'laps'} old when fitted`,
    semPneusCurto: 'No reliable data',
    semPneus: 'The source reported tyres that do not match the stops',
    volta: 'Lap',
    tabela: 'See it all as a table',
    piloto: 'Driver',
    pneus: 'Tyres',
    paradas: 'Stops',
    parada: (volta: number) => `Lap ${volta}`,
    parado: (s: string) => `${s}s stationary`,
    pitLane: (s: string) => `${s}s in the pit lane`,
    nenhuma: 'None',
  },
};

const segundos = porIdioma(
  (locale) => new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
);

function marcasDoEixo(voltas: number) {
  return Array.from({ length: Math.floor(voltas / 10) }, (_, i) => (i + 1) * 10).filter(
    (volta) => volta <= voltas,
  );
}

export function TiraDePneus({ corrida }: { corrida: CorridaContadaDTO }) {
  const t = useTextos(TEXTOS);
  const { voltas } = corrida;
  const pilotos = corrida.pilotos.filter((piloto) => piloto.voltas > 0);
  const usados = new Set(
    pilotos.flatMap(({ stints }) => (stints ?? []).map(({ composto }) => composto)),
  );
  const interrupcoes = corrida.eventos.filter(
    (evento) => evento.tipo !== 'incidente' && evento.tipo !== 'advertencia',
  );
  const posicao = (de: number, ate: number) => ({
    left: `${((de - 1) / voltas) * 100}%`,
    width: `${((ate - de + 1) / voltas) * 100}%`,
  });

  return (
    <section className={styles.cartao} aria-labelledby="pneus-e-paradas">
      <h3 id="pneus-e-paradas" className={styles.tituloDoCartao}>
        {t.titulo}
      </h3>
      <p className={styles.nota}>{t.nota}</p>
      <ul className={styles.legenda}>
        {(Object.keys(LETRAS) as CompostoDaCorrida[])
          .filter((composto) => usados.has(composto))
          .map((composto) => (
            <li key={composto}>
              <span className={styles.amostra} data-composto={composto}>
                {LETRAS[composto]}
              </span>
              {t.compostos[composto]}
            </li>
          ))}
        {interrupcoes.length > 0 && (
          <li>
            <span className={styles.amostraDaInterrupcao} />
            {t.interrupcao}
          </li>
        )}
      </ul>

      <div className={styles.tiras} aria-hidden="true">
        {pilotos.map((piloto) => (
          <Fragment key={piloto.numero}>
            <span className={styles.sigla} title={piloto.nome}>
              {piloto.sigla}
            </span>
            <span className={styles.tira}>
              {interrupcoes.map((evento) => (
                <span
                  key={`${evento.tipo}-${evento.volta}`}
                  className={styles.interrupcao}
                  style={posicao(evento.volta, evento.ate ?? evento.volta)}
                />
              ))}
              {piloto.stints ? (
                piloto.stints.map((stint) => (
                  <span
                    key={stint.de}
                    className={styles.stint}
                    data-composto={stint.composto}
                    style={posicao(stint.de, Math.min(stint.ate, voltas))}
                    title={`${piloto.nome}: ${t.compostos[stint.composto]}, ${t.voltas(stint.de, stint.ate)}${stint.idade > 0 ? t.usado(stint.idade) : ''}`}
                  >
                    <span>{LETRAS[stint.composto]}</span>
                    <span className={styles.duracao}>{stint.ate - stint.de + 1}</span>
                  </span>
                ))
              ) : (
                <span className={styles.semPneus} title={t.semPneus}>
                  {t.semPneusCurto}
                </span>
              )}
            </span>
          </Fragment>
        ))}
        <span className={styles.rotuloDoEixo}>{t.volta}</span>
        <span className={styles.eixo}>
          {marcasDoEixo(voltas).map((volta) => (
            <span key={volta} style={{ left: `${((volta - 0.5) / voltas) * 100}%` }}>
              {volta}
            </span>
          ))}
        </span>
      </div>

      <details className={styles.detalhes}>
        <summary>{t.tabela}</summary>
        <div className={styles.rolagem}>
          <table className={styles.tabela}>
            <thead>
              <tr>
                <th scope="col">{t.piloto}</th>
                <th scope="col">{t.pneus}</th>
                <th scope="col">{t.paradas}</th>
              </tr>
            </thead>
            <tbody>
              {pilotos.map((piloto) => (
                <tr key={piloto.numero}>
                  <th scope="row">{piloto.nome}</th>
                  <td>
                    {piloto.stints ? (
                      <ul>
                        {piloto.stints.map((stint) => (
                          <li key={stint.de}>
                            {t.compostos[stint.composto]}, {t.voltas(stint.de, stint.ate)}
                            {stint.idade > 0 && t.usado(stint.idade)}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      t.semPneus
                    )}
                  </td>
                  <td>
                    {piloto.paradas.length === 0 ? (
                      t.nenhuma
                    ) : (
                      <ul>
                        {piloto.paradas.map((parada) => (
                          <li key={parada.volta}>
                            {[
                              t.parada(parada.volta),
                              parada.parado !== null && t.parado(segundos().format(parada.parado)),
                              parada.noPitLane !== null &&
                                t.pitLane(segundos().format(parada.noPitLane)),
                            ]
                              .filter(Boolean)
                              .join(', ')}
                          </li>
                        ))}
                      </ul>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
