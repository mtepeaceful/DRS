import type { CarroNaTela, PilotoDoGrid } from '@drs/contracts';
import { useQuery } from '@tanstack/react-query';
import { useTextos } from '../../../shared/i18n/idioma';
import { gridDaCorrida } from '../api';
import { DICAS_DAS_PISTAS } from './dicasDasPistas';
import styles from './TelaDaCorrida.module.css';

const TEXTOS = {
  pt: {
    dica: '💡 Dica',
    curiosidade: '🤓 Curiosidade',
    vizinhos: 'Seus vizinhos de grid',
    piloto: 'Piloto',
    notaPiloto: 'Nota do piloto',
    carro: 'Nota do carro',
    lider: 'líder',
    largaBem: '⚡ larga bem',
    dificil: '🛡️ difícil de passar',
    verGrid: 'Ver grid inteiro (G)',
    fecharGrid: 'Fechar grid (G)',
  },
  en: {
    dica: '💡 Tip',
    curiosidade: '🤓 Fun fact',
    vizinhos: 'Your grid neighbours',
    piloto: 'Driver',
    notaPiloto: 'Driver rating',
    carro: 'Car rating',
    lider: 'leader',
    largaBem: '⚡ good starter',
    dificil: '🛡️ hard to pass',
    verGrid: 'See full grid (G)',
    fecharGrid: 'Close grid (G)',
  },
};

interface Props {
  circuito: string;
  carros: readonly CarroNaTela[];
  /** Índices dos carros na ordem de largada. */
  ordem: readonly number[];
  voce: number;
  cores: readonly string[];
  nome: (indice?: number) => string;
  gridInteiro: boolean;
}

function notaDoPiloto(piloto: PilotoDoGrid | undefined) {
  if (!piloto) return 50;
  const { ritmo, ataque, consistencia, largada } = piloto.notas;
  return Math.round((ritmo * 2 + ataque + consistencia + largada) / 5);
}

/**
 * O que aparece junto com as luzes: a dica e a curiosidade da pista e quem
 * larga perto de você (3 na frente, 2 atrás), com as notas do piloto e do carro.
 */
export function PreCorrida({ circuito, carros, ordem, voce, cores, nome, gridInteiro }: Props) {
  const t = useTextos(TEXTOS);
  const dicas = useTextos(DICAS_DAS_PISTAS);
  const { data: grid } = useQuery(gridDaCorrida);
  const pista = dicas[circuito];
  const meu = Math.max(0, ordem.indexOf(voce));
  const linhas = gridInteiro
    ? ordem.map((_, i) => i)
    : ordem.map((_, i) => i).filter((i) => i >= meu - 3 && i <= meu + 2);

  const pilotoDo = (indice: number) => {
    const id = carros[indice]?.piloto?.id;
    return id ? grid?.pilotos.find((p) => p.id === id) : undefined;
  };
  const notaDoCarro = (indice: number) =>
    grid?.equipes.find((e) => e.id === carros[indice]?.equipe)?.nota;

  return (
    <section className={styles.preCorrida} aria-label={t.vizinhos}>
      {pista && (
        <div className={styles.dicasDaPista}>
          <p>
            <strong>{t.dica}</strong> {pista[0]}
          </p>
          <p>
            <strong>{t.curiosidade}</strong> {pista[1]}
          </p>
        </div>
      )}
      <table className={styles.vizinhos}>
        <caption>{t.vizinhos}</caption>
        <thead>
          <tr>
            <th scope="col">#</th>
            <th scope="col">{t.piloto}</th>
            <th scope="col">{t.notaPiloto}</th>
            <th scope="col">{t.carro}</th>
          </tr>
        </thead>
        <tbody>
          {linhas.map((posicao) => {
            const indice = ordem[posicao] ?? 0;
            const piloto = pilotoDo(indice);
            const etiquetas = [
              posicao === 0 ? t.lider : null,
              piloto && piloto.notas.largada >= 85 ? t.largaBem : null,
              piloto && piloto.notas.ataque >= 85 ? t.dificil : null,
            ].filter(Boolean);
            const eu = indice === voce;
            return (
              <tr key={indice} className={eu ? styles.vizinhoVoce : undefined}>
                <td>{posicao + 1}</td>
                <td>
                  <span className={styles.corDoVizinho} style={{ background: cores[indice] }} />
                  {nome(indice)}
                  {etiquetas.map((etiqueta) => (
                    <span key={etiqueta} className={styles.etiquetaDoVizinho}>
                      {etiqueta}
                    </span>
                  ))}
                </td>
                <td>{piloto || !eu ? notaDoPiloto(piloto) : '—'}</td>
                <td>{eu ? '—' : (notaDoCarro(indice) ?? '—')}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
