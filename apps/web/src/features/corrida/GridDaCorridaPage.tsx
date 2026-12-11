import { type EquipeDoGrid, type PilotoDoGrid } from '@drs/contracts';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { useTextos } from '../../shared/i18n/idioma';
import botao from '../../shared/ui/botao.module.css';
import { equipePorId } from '../montagem/catalogo';
import { gridDaCorrida } from './api';
import styles from './Corrida.module.css';

const TEXTOS = {
  pt: {
    sobretitulo: 'Corrida da garagem',
    titulo: 'Quem está no grid',
    resumo:
      'Você corre contra os 22 pilotos de verdade, 2 por equipe. Cada carro e cada piloto têm notas tiradas dos resultados da temporada.',
    reserva:
      'Os resultados da temporada não chegaram agora. Por enquanto vale a reserva: o carro pelo nível de tecnologia da equipe e todos os pilotos na média (50).',
    fonte: (rodadas: number, ano: number) =>
      `Calculado das ${rodadas} corridas de ${ano} (Jolpica): classificação, chegada, abandonos, pontos e tempo no box.`,
    equipes: 'Os carros',
    pilotos: 'Os pilotos',
    equipe: 'Equipe',
    nota: 'Nota',
    reta: 'Reta',
    curva: 'Curva',
    tracao: 'Tração',
    frenagem: 'Frenagem',
    confiabilidade: 'Confiab.',
    mecanicos: 'Mecânicos',
    piloto: 'Piloto',
    ritmo: 'Ritmo',
    ataque: 'Ataque',
    consistencia: 'Consistência',
    largada: 'Largada',
    comoTitulo: 'Como as notas contam na corrida',
    como: [
      'Carro: reta, curva, tração e frenagem fazem o ritmo, com o peso de cada pista (Monza pede reta, Mônaco pede curva). Cada ponto de ritmo vale cerca de 0,09 s por volta.',
      'Energia é o tamanho da bateria (boost e modo ataque) e confiabilidade é a chance de quebrar.',
      'Piloto: ritmo soma até ±3 pontos no carro (cerca de ±0,27 s por volta). Ataque muda o quanto ele precisa ser mais rápido para passar e para segurar quem vem atrás. Largada ganha tempo na 1ª volta. Consistência pesa na chuva.',
      'As notas do piloto comparam ele com o companheiro de equipe, que tem o mesmo carro: quem classifica e chega na frente, ganha posições e abandona menos tem nota acima de 50.',
      'Box: o tempo do pit lane da pista mais a parada. Mecânicos melhores param mais rápido (2,0 a 3,2 s) e erram menos (2% a 5% de pneu preso). Se os dois carros da equipe param na mesma volta, o segundo espera o primeiro.',
      'Nota do carro: nota do construtor pelos pontos do campeonato (de 61 a 77); o perfil de reta e curva sai de onde a equipe classifica melhor ou pior; confiabilidade, dos abandonos.',
    ],
    correr: 'Correr contra eles',
    carregando: 'Carregando o grid…',
  },
  en: {
    sobretitulo: 'Garage race',
    titulo: 'Who is on the grid',
    resumo:
      'You race the 22 real drivers, 2 per team. Every car and every driver has ratings taken from the season’s results.',
    reserva:
      'The season’s results did not arrive just now. For the moment the fallback applies: the car by the team’s technology level and every driver at the average (50).',
    fonte: (rodadas: number, ano: number) =>
      `Worked out from the ${rodadas} races of ${ano} (Jolpica): qualifying, finishes, retirements, points and pit lane time.`,
    equipes: 'The cars',
    pilotos: 'The drivers',
    equipe: 'Team',
    nota: 'Rating',
    reta: 'Straight',
    curva: 'Corners',
    tracao: 'Traction',
    frenagem: 'Braking',
    confiabilidade: 'Reliab.',
    mecanicos: 'Pit crew',
    piloto: 'Driver',
    ritmo: 'Pace',
    ataque: 'Racecraft',
    consistencia: 'Consistency',
    largada: 'Starts',
    comoTitulo: 'How the ratings count in the race',
    como: [
      'Car: straight, corners, traction and braking make the pace, weighted by each track (Monza wants straight-line speed, Monaco wants corners). Each pace point is worth about 0.09 s a lap.',
      'Energy is the battery size (boost and attack mode) and reliability is the chance of breaking down.',
      'Driver: pace adds up to ±3 points to the car (about ±0.27 s a lap). Racecraft changes how much faster a driver must be to pass, and to hold off whoever is behind. Starts gain time on lap 1. Consistency matters in the rain.',
      'Driver ratings compare each driver with their team-mate, who has the same car: whoever qualifies and finishes ahead, gains places and retires less is rated above 50.',
      'Pit stop: the track’s pit lane time plus the stop. Better crews stop faster (2.0 to 3.2 s) and make fewer mistakes (2% to 5% stuck wheel). If both team cars pit on the same lap, the second waits for the first.',
      'Car rating: the constructor’s championship points (61 to 77); the straight and corner profile comes from where the team qualifies better or worse; reliability, from retirements.',
    ],
    correr: 'Race against them',
    carregando: 'Loading the grid…',
  },
};

function nomeDaEquipe(id: string) {
  return equipePorId(id)?.nome ?? id;
}

function Barra({ valor }: { valor: number }) {
  return (
    <span className={styles.notaComBarra}>
      <span className={styles.barra} aria-hidden="true">
        <span
          style={{
            width: `${Math.min(100, Math.max(0, valor))}%`,
            background:
              valor > 55 ? 'var(--cor-sucesso)' : valor < 45 ? 'var(--cor-corrida)' : undefined,
          }}
        />
      </span>
      {Math.round(valor)}
    </span>
  );
}

/** A página /corrida/grid: os carros e os pilotos oficiais com as notas e de onde vieram. */
export function GridDaCorridaPage() {
  const t = useTextos(TEXTOS);
  const { data: grid } = useQuery(gridDaCorrida);
  const equipes: EquipeDoGrid[] = grid ? [...grid.equipes].sort((a, b) => b.nota - a.nota) : [];
  const pilotos: PilotoDoGrid[] = grid
    ? [...grid.pilotos].sort(
        (a, b) =>
          equipes.findIndex((e) => e.id === a.equipe) -
            equipes.findIndex((e) => e.id === b.equipe) || b.notas.ritmo - a.notas.ritmo,
      )
    : [];

  return (
    <>
      <title>{`${t.titulo} · DRS`}</title>
      <header className={styles.topo}>
        <p className={styles.sobretitulo}>{t.sobretitulo}</p>
        <h1 className={styles.titulo}>{t.titulo}</h1>
        <p className={styles.resumo}>{t.resumo}</p>
        {grid && (
          <p className={styles.detalhe}>
            {grid.fonte === 'dados' ? t.fonte(grid.rodadas, grid.temporada) : t.reserva}
          </p>
        )}
      </header>

      {!grid && (
        <p className={styles.detalhe} role="status">
          {t.carregando}
        </p>
      )}

      {grid && (
        <>
          <h2 className={styles.subtitulo}>{t.equipes}</h2>
          <div className={styles.tabelaComRolagem}>
            <table className={styles.tabela}>
              <thead>
                <tr>
                  <th scope="col">{t.equipe}</th>
                  <th scope="col">{t.nota}</th>
                  <th scope="col">{t.reta}</th>
                  <th scope="col">{t.curva}</th>
                  <th scope="col">{t.tracao}</th>
                  <th scope="col">{t.frenagem}</th>
                  <th scope="col">{t.confiabilidade}</th>
                  <th scope="col">{t.mecanicos}</th>
                </tr>
              </thead>
              <tbody>
                {equipes.map((equipe) => (
                  <tr key={equipe.id}>
                    <th scope="row">
                      <span
                        className={styles.amostra}
                        style={{ background: equipePorId(equipe.id)?.cor }}
                        aria-hidden="true"
                      />{' '}
                      {nomeDaEquipe(equipe.id)}
                    </th>
                    <td>
                      <strong>{equipe.nota}</strong>
                    </td>
                    <td>{Math.round(equipe.atributos.reta ?? 0)}</td>
                    <td>{Math.round(equipe.atributos.curva ?? 0)}</td>
                    <td>{Math.round(equipe.atributos.tracao ?? 0)}</td>
                    <td>{Math.round(equipe.atributos.frenagem ?? 0)}</td>
                    <td>{Math.round(equipe.atributos.confiabilidade ?? 0)}</td>
                    <td>
                      <Barra valor={equipe.mecanicos} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h2 className={styles.subtitulo}>{t.pilotos}</h2>
          <div className={styles.tabelaComRolagem}>
            <table className={styles.tabela}>
              <thead>
                <tr>
                  <th scope="col">{t.piloto}</th>
                  <th scope="col">{t.equipe}</th>
                  <th scope="col">{t.ritmo}</th>
                  <th scope="col">{t.ataque}</th>
                  <th scope="col">{t.consistencia}</th>
                  <th scope="col">{t.largada}</th>
                </tr>
              </thead>
              <tbody>
                {pilotos.map((piloto) => (
                  <tr key={piloto.id}>
                    <th scope="row">
                      <span className={styles.numeroDoPiloto}>{piloto.numero}</span>
                      {piloto.nome}
                    </th>
                    <td>{nomeDaEquipe(piloto.equipe)}</td>
                    <td>
                      <Barra valor={piloto.notas.ritmo} />
                    </td>
                    <td>
                      <Barra valor={piloto.notas.ataque} />
                    </td>
                    <td>
                      <Barra valor={piloto.notas.consistencia} />
                    </td>
                    <td>
                      <Barra valor={piloto.notas.largada} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h2 className={styles.subtitulo}>{t.comoTitulo}</h2>
          <ul className={styles.explicacao}>
            {t.como.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <div className={styles.acoes}>
            <Link to="/corrida" className={botao.primario}>
              {t.correr}
            </Link>
          </div>
        </>
      )}
    </>
  );
}
