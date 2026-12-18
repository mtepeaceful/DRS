import { circuitoDaCorrida, type RivalDTO } from '@drs/contracts';
import { useTextos } from '../../shared/i18n/idioma';
import corrida from '../corrida/Corrida.module.css';
import { equipePorId } from '../montagem/catalogo';
import styles from './Perfil.module.css';

const TEXTOS = {
  pt: {
    titulo: 'Rival do mês',
    vitorias: 'Vitórias',
    derrotas: 'Derrotas',
    contra: (nome: string) => `contra ${nome}`,
    amigo: 'amigo',
    anteriores: 'Meses anteriores',
    venceu: 'Venceu',
    perdeu: 'Perdeu',
    duelo: (pista: string, voce: number, ele: number) => `${pista}: P${voce} × P${ele}`,
  },
  en: {
    titulo: 'Rival of the month',
    vitorias: 'Wins',
    derrotas: 'Losses',
    contra: (nome: string) => `against ${nome}`,
    amigo: 'friend',
    anteriores: 'Previous months',
    venceu: 'Won',
    perdeu: 'Lost',
    duelo: (pista: string, voce: number, ele: number) => `${pista}: P${voce} × P${ele}`,
  },
};

/** O cara a cara do mês contra o rival (piloto do grid ou amigo), no perfil público. */
export function BlocoDoRival({ rival }: { rival: RivalDTO }) {
  const t = useTextos(TEXTOS);
  const nome = rival.tipo === 'amigo' ? `@${rival.nome}` : rival.nome;
  const equipe =
    rival.tipo === 'amigo' ? t.amigo : (equipePorId(rival.equipe)?.nome ?? rival.equipe);

  return (
    <section className={styles.corridas} aria-labelledby="rival-do-perfil">
      <h2 id="rival-do-perfil" className={corrida.tituloDoCartao}>
        {t.titulo} · {rival.temporada}
      </h2>
      <p className={styles.dono}>
        {t.contra(nome)} ({equipe})
      </p>
      <dl className={styles.numerosDeCorrida}>
        <div>
          <dt>{t.vitorias}</dt>
          <dd>{rival.vitorias}</dd>
        </div>
        <div>
          <dt>{t.derrotas}</dt>
          <dd>{rival.derrotas}</dd>
        </div>
      </dl>
      {rival.duelos.length > 0 && (
        <ul className={styles.historico}>
          {rival.duelos.slice(0, 5).map((duelo, indice) => (
            <li key={`${duelo.quando}-${indice}`}>
              <span className={duelo.voce < duelo.ele ? styles.venceu : styles.perdeu}>
                {duelo.voce < duelo.ele ? t.venceu : t.perdeu}
              </span>
              <span>
                {t.duelo(
                  circuitoDaCorrida(duelo.circuito)?.nome ?? duelo.circuito,
                  duelo.voce,
                  duelo.ele,
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
      {rival.anteriores.length > 0 && (
        <p className={styles.dono}>
          {t.anteriores}:{' '}
          {rival.anteriores
            .slice(0, 3)
            .map((mes) => `${mes.temporada} ${mes.nome} ${mes.vitorias}×${mes.derrotas}`)
            .join(' · ')}
        </p>
      )}
    </section>
  );
}
