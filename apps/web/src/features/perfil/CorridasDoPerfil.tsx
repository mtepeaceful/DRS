import { circuitoDaCorrida, divisaoDosPontos, type PerfilPublicoDTO } from '@drs/contracts';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { useLocale, useTextos } from '../../shared/i18n/idioma';
import corrida from '../corrida/Corrida.module.css';
import { caminhoDoPerfil } from './caminho';
import styles from './Perfil.module.css';

const TEXTOS = {
  pt: {
    titulo: 'Corridas',
    pontos: 'Pontos',
    divisao: 'Divisão no ranking',
    vitorias: 'Vitórias',
    ultimas: 'Últimas corridas',
    nenhuma: 'Nenhuma corrida ainda.',
    venceu: 'Venceu',
    perdeu: 'Perdeu',
    contra: (apelido: string | null) => (apelido ? `contra @${apelido}` : 'contra conta excluída'),
    desafio: 'desafio',
    ranking: 'Ver o ranking',
  },
  en: {
    titulo: 'Races',
    pontos: 'Points',
    divisao: 'Ranking division',
    vitorias: 'Wins',
    ultimas: 'Latest races',
    nenhuma: 'No races yet.',
    venceu: 'Won',
    perdeu: 'Lost',
    contra: (apelido: string | null) =>
      apelido ? `against @${apelido}` : 'against deleted account',
    desafio: 'challenge',
    ranking: 'See the ranking',
  },
};

interface Props {
  corridas: NonNullable<PerfilPublicoDTO['corridas']>;
  /** Botões extras (o "Desafiar", por exemplo). */
  acoes?: ReactNode;
}

/** Pontos, divisão e as últimas corridas do dono do perfil. */
export function CorridasDoPerfil({ corridas, acoes }: Props) {
  const t = useTextos(TEXTOS);
  const locale = useLocale();
  const data = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' });

  return (
    <section className={styles.corridas} aria-labelledby="corridas-do-perfil">
      <h2 id="corridas-do-perfil" className={corrida.tituloDoCartao}>
        {t.titulo}
      </h2>
      <dl className={styles.numerosDeCorrida}>
        <div>
          <dt>{t.pontos}</dt>
          <dd>{corridas.pontos}</dd>
        </div>
        <div>
          <dt>{t.divisao}</dt>
          <dd>{divisaoDosPontos(corridas.pontos).nome}</dd>
        </div>
        <div>
          <dt>{t.vitorias}</dt>
          <dd>
            {corridas.vitorias}/{corridas.corridas}
          </dd>
        </div>
      </dl>
      {acoes}
      <h3 className={corrida.subtitulo}>{t.ultimas}</h3>
      {corridas.historico.length === 0 ? (
        <p className={corrida.detalhe}>{t.nenhuma}</p>
      ) : (
        <ul className={styles.historico}>
          {corridas.historico.map((item) => (
            <li key={item.id}>
              <span className={item.venceu ? styles.venceu : styles.perdeu}>
                {item.venceu ? t.venceu : t.perdeu}
              </span>
              <Link to={`/corrida/${item.id}`} className={corrida.link}>
                {circuitoDaCorrida(item.circuito)?.nome ?? item.circuito}
              </Link>
              <span className={corrida.detalhe}>
                {item.contra ? (
                  <Link to={caminhoDoPerfil(item.contra)} className={corrida.link}>
                    {t.contra(item.contra)}
                  </Link>
                ) : (
                  t.contra(null)
                )}
                {' · '}
                {data.format(new Date(item.criadaEm))}
                {item.tipo === 'desafio' && ` · ${t.desafio}`}
                {item.largou &&
                  item.pontos !== null &&
                  ` · ${item.pontos >= 0 ? '+' : ''}${item.pontos}`}
              </span>
            </li>
          ))}
        </ul>
      )}
      <Link to="/ranking" className={corrida.link}>
        {t.ranking} →
      </Link>
    </section>
  );
}
