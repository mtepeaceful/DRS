import {
  type CarroNaTela,
  circuitoDaCorrida,
  type EquipeDoGrid,
  type PilotoDoGrid,
} from '@drs/contracts';
import { useQuery } from '@tanstack/react-query';
import { useLocale, useTextos } from '../../../shared/i18n/idioma';
import { gridDaCorrida } from '../api';
import { pistaDoCircuito } from '../pista';
import { DICAS_DAS_PISTAS } from './dicasDasPistas';
import styles from './TelaDaCorrida.module.css';

const TEXTOS = {
  pt: {
    pista: 'A pista',
    km: (km: string) => `${km} km`,
    horario: 'sentido horário',
    antiHorario: 'sentido anti-horário',
    pesoCurva: 'curva > reta',
    pesoReta: 'reta > curva',
    pesoIgual: 'curva = reta',
    dica: '💡 Dica',
    curiosidade: '🤓 Curiosidade',
    vizinhos: 'Seus vizinhos de grid',
    gridInteiro: 'O grid inteiro',
    piloto: 'Piloto',
    notaPiloto: 'Piloto',
    carro: 'Carro',
    barras: ['ritmo', 'ataque', 'largada', 'consistência'],
    lider: 'líder',
    rival: '⚔️ seu rival',
    largaBem: '⚡ larga bem',
    dificil: '🛡️ difícil de passar',
    voceXVizinhos: 'Você x vizinhos',
    suaPosicao: (p: number) => `Você larga em ${p}º`,
    avisoLargada: (nome: string) => `${nome} larga muito bem: segure a posição na curva 1.`,
    avisoAtaque: (nome: string) => `${nome} ataca forte: não deixe espaço na freada.`,
    avisoCurva: (nome: string) =>
      `Pista de curva: o carro de ${nome} é o mais forte nelas entre os seus vizinhos.`,
    avisoReta: (nome: string) =>
      `Pista de reta: cuidado com ${nome}, o carro mais rápido em reta perto de você.`,
    avisoRival: (nome: string) => `Seu rival ${nome} larga perto: cada posição conta.`,
    semAvisos: 'Grid equilibrado perto de você: largue limpo e ataque depois.',
  },
  en: {
    pista: 'The track',
    km: (km: string) => `${km} km`,
    horario: 'clockwise',
    antiHorario: 'anticlockwise',
    pesoCurva: 'corners > straights',
    pesoReta: 'straights > corners',
    pesoIgual: 'corners = straights',
    dica: '💡 Tip',
    curiosidade: '🤓 Fun fact',
    vizinhos: 'Your grid neighbours',
    gridInteiro: 'The full grid',
    piloto: 'Driver',
    notaPiloto: 'Driver',
    carro: 'Car',
    barras: ['pace', 'attack', 'start', 'consistency'],
    lider: 'leader',
    rival: '⚔️ your rival',
    largaBem: '⚡ good starter',
    dificil: '🛡️ hard to pass',
    voceXVizinhos: 'You vs neighbours',
    suaPosicao: (p: number) => `You start P${p}`,
    avisoLargada: (nome: string) => `${nome} starts very well: hold your place into turn 1.`,
    avisoAtaque: (nome: string) => `${nome} attacks hard: leave no room under braking.`,
    avisoCurva: (nome: string) =>
      `Corner track: ${nome}'s car is the strongest in them among your neighbours.`,
    avisoReta: (nome: string) =>
      `Straight-line track: watch ${nome}, the fastest car on the straights near you.`,
    avisoRival: (nome: string) => `Your rival ${nome} starts close: every place counts.`,
    semAvisos: 'Balanced grid around you: get a clean start and attack later.',
  },
};

interface Props {
  circuito: string;
  carros: readonly CarroNaTela[];
  /** Índices dos carros na ordem de largada. */
  ordem: readonly number[];
  voce: number;
  /** O rival (desafio ou carreira), se tiver. */
  rival: number | null;
  cores: readonly string[];
  nome: (indice?: number) => string;
  gridInteiro: boolean;
  /** Só a tabela (o grid durante a corrida). */
  soTabela?: boolean;
}

function notaDoPiloto(piloto: PilotoDoGrid) {
  const { ritmo, ataque, consistencia, largada } = piloto.notas;
  return Math.round((ritmo * 2 + ataque + consistencia + largada) / 5);
}

/** Sentido da volta pelo traçado (no desenho, y cresce para baixo). */
function sentidoHorario(pontos: readonly (readonly [number, number])[]) {
  let area = 0;
  for (let i = 0; i < pontos.length; i += 1) {
    const [ax, ay] = pontos[i] ?? [0, 0];
    const [bx, by] = pontos[(i + 1) % pontos.length] ?? [0, 0];
    area += ax * by - bx * ay;
  }
  return area > 0;
}

function Barrinhas({ notas, nomes }: { notas: PilotoDoGrid['notas']; nomes: readonly string[] }) {
  const valores = [notas.ritmo, notas.ataque, notas.largada, notas.consistencia];
  return (
    <span className={styles.barrinhas} aria-hidden="true">
      {valores.map((valor, i) => (
        <span key={nomes[i]} title={`${nomes[i]} ${valor}`} className={styles.barrinha}>
          <span style={{ width: `${Math.max(4, Math.min(100, valor))}%` }} />
        </span>
      ))}
    </span>
  );
}

/**
 * O que aparece junto com as luzes, em três blocos: a pista (traçado, km,
 * sentido, dica e curiosidade), quem larga perto (3 na frente, 2 atrás, com as
 * notas) e você contra eles (até 4 avisos tirados das notas).
 */
export function PreCorrida({
  circuito,
  carros,
  ordem,
  voce,
  rival,
  cores,
  nome,
  gridInteiro,
  soTabela = false,
}: Props) {
  const t = useTextos(TEXTOS);
  const dicas = useTextos(DICAS_DAS_PISTAS);
  const locale = useLocale();
  const { data: grid } = useQuery(gridDaCorrida);
  const pista = pistaDoCircuito(circuito);
  const real = circuitoDaCorrida(circuito);
  const dica = dicas[circuito];
  const meu = Math.max(0, ordem.indexOf(voce));
  const linhas = gridInteiro
    ? ordem.map((_, i) => i)
    : ordem.map((_, i) => i).filter((i) => i >= meu - 3 && i <= meu + 2);

  const pilotoDo = (indice: number) => {
    const id = carros[indice]?.piloto?.id;
    return id ? grid?.pilotos.find((p) => p.id === id) : undefined;
  };
  const equipeDo = (indice: number): EquipeDoGrid | undefined =>
    indice === voce ? undefined : grid?.equipes.find((e) => e.id === carros[indice]?.equipe);

  // Os avisos: tirados das notas de quem larga perto (até 4).
  const perto = ordem
    .map((indice, posicao) => ({ indice, posicao }))
    .filter(({ indice, posicao }) => indice !== voce && Math.abs(posicao - meu) <= 3);
  const avisos: string[] = [];
  if (rival !== null && perto.some(({ indice }) => indice === rival)) {
    avisos.push(t.avisoRival(nome(rival)));
  }
  const comPiloto = perto.map(({ indice, posicao }) => ({
    indice,
    posicao,
    piloto: pilotoDo(indice),
  }));
  const largador = comPiloto
    .filter(({ posicao, piloto }) => posicao > meu && (piloto?.notas.largada ?? 0) >= 75)
    .sort((a, b) => (b.piloto?.notas.largada ?? 0) - (a.piloto?.notas.largada ?? 0))[0];
  if (largador) avisos.push(t.avisoLargada(nome(largador.indice)));
  const atacante = comPiloto
    .filter(({ piloto }) => (piloto?.notas.ataque ?? 0) >= 75)
    .sort((a, b) => (b.piloto?.notas.ataque ?? 0) - (a.piloto?.notas.ataque ?? 0))[0];
  if (atacante) avisos.push(t.avisoAtaque(nome(atacante.indice)));
  const peso = real ? real.pesos.curva - real.pesos.reta : 0;
  const chave = peso >= 0 ? 'curva' : 'reta';
  const forte = perto
    .map(({ indice }) => ({ indice, valor: equipeDo(indice)?.atributos[chave] ?? 0 }))
    .sort((a, b) => b.valor - a.valor)[0];
  if (forte && forte.valor > 0 && Math.abs(peso) >= 0.01) {
    avisos.push(
      chave === 'curva' ? t.avisoCurva(nome(forte.indice)) : t.avisoReta(nome(forte.indice)),
    );
  }

  const km = real?.comprimento?.toLocaleString(locale, { maximumFractionDigits: 3 }) ?? '';
  const inicio = pista?.pontos[0];

  return (
    <section
      className={soTabela ? styles.soTabela : styles.preCorrida}
      aria-label={gridInteiro ? t.gridInteiro : t.vizinhos}
    >
      {!soTabela && (
        <div className={styles.blocoDaPista}>
          <h3>{t.pista}</h3>
          {pista && (
            <svg viewBox="-40 -40 1080 1080" className={styles.miniTracado} aria-hidden="true">
              <polygon points={pista.desenho} />
              {inicio && <circle cx={inicio[0]} cy={inicio[1]} r={26} />}
            </svg>
          )}
          <p className={styles.fichaDaPista}>
            {km && <span>{t.km(km)}</span>}
            {pista && <span>{sentidoHorario(pista.pontos) ? t.horario : t.antiHorario}</span>}
            {real && (
              <span>
                {Math.abs(peso) < 0.01 ? t.pesoIgual : peso > 0 ? t.pesoCurva : t.pesoReta}
              </span>
            )}
          </p>
          {dica && (
            <div className={styles.dicasDaPista}>
              <p>
                <strong>{t.dica}</strong> {dica[0]}
              </p>
              <p>
                <strong>{t.curiosidade}</strong> {dica[1]}
              </p>
            </div>
          )}
        </div>
      )}

      <table className={styles.vizinhos}>
        <caption>{gridInteiro ? t.gridInteiro : t.vizinhos}</caption>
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
            const eu = indice === voce;
            const etiquetas = [
              posicao === 0 ? t.lider : null,
              indice === rival ? t.rival : null,
              piloto && piloto.notas.largada >= 85 ? t.largaBem : null,
              piloto && piloto.notas.ataque >= 85 ? t.dificil : null,
            ].filter((etiqueta): etiqueta is string => Boolean(etiqueta));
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
                  {piloto && <Barrinhas notas={piloto.notas} nomes={t.barras} />}
                </td>
                <td>{piloto ? notaDoPiloto(piloto) : '—'}</td>
                <td>{equipeDo(indice)?.nota ?? '—'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {!soTabela && (
        <div className={styles.blocoVoce}>
          <h3>{t.voceXVizinhos}</h3>
          <p className={styles.suaPosicao}>{t.suaPosicao(meu + 1)}</p>
          <ul>
            {(avisos.length ? avisos.slice(0, 4) : [t.semAvisos]).map((aviso) => (
              <li key={aviso}>{aviso}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
