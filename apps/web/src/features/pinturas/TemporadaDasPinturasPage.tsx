import { type CSSProperties, useState } from 'react';
import { Link } from 'react-router';
import { porIdioma, useIdioma, useTextos } from '../../shared/i18n/idioma';
import { Bandeira } from '../../shared/ui/Bandeira';
import { TINTAS, type Tinta } from '../garagem/tintas';
import { EQUIPES } from '../montagem/catalogo';
import { CORRIDAS_2026 } from './corridas-2026';
import styles from './TemporadaDasPinturasPage.module.css';

const dia = porIdioma(
  (locale) => new Intl.DateTimeFormat(locale, { day: '2-digit', timeZone: 'UTC' }),
);
const mes = porIdioma(
  (locale) => new Intl.DateTimeFormat(locale, { month: 'short', timeZone: 'UTC' }),
);

const TEXTOS = {
  pt: {
    sobretitulo: 'Temporada 2026',
    titulo: 'A temporada das pinturas',
    resumo: (pinturas: number, corridas: number, total: number) =>
      `${pinturas} pinturas especiais em ${corridas} das ${total} corridas. Escolha uma e veja no carro 3D da garagem, com as peças que você quiser.`,
    filtros: 'Filtrar as corridas',
    todas: 'Todas as equipes',
    soEspeciais: 'Só corridas com pintura especial',
    rodada: (rodada: number) => `Etapa ${rodada}`,
    semEspecial: 'Sem pintura especial',
    verNoCarro: (equipe: string, nome: string) => `Ver a pintura ${nome} da ${equipe} no carro 3D`,
    nenhuma: 'Nenhuma corrida com pintura especial dessa equipe.',
    garagem: 'Abrir a garagem →',
    nota: 'Redesenhos nossos a partir das fotos de cada corrida, não as artes oficiais.',
  },
  en: {
    sobretitulo: '2026 season',
    titulo: 'The season in liveries',
    resumo: (pinturas: number, corridas: number, total: number) =>
      `${pinturas} special liveries at ${corridas} of the ${total} races. Pick one and see it on the 3D car in the garage, with any parts you like.`,
    filtros: 'Filter the races',
    todas: 'All teams',
    soEspeciais: 'Only races with a special livery',
    rodada: (rodada: number) => `Round ${rodada}`,
    semEspecial: 'No special livery',
    verNoCarro: (equipe: string, nome: string) => `See the ${equipe} ${nome} livery on the 3D car`,
    nenhuma: 'No race with a special livery from this team.',
    garagem: 'Open the garage →',
    nota: 'Our own redrawings from photos of each race, not the official artwork.',
  },
};

function nomeDaEquipe(id: string) {
  return EQUIPES.find((equipe) => equipe.id === id)?.nome ?? id;
}

function semPonto(texto: string) {
  return texto.replace('.', '');
}

/** As pinturas especiais de cada dia de corrida. */
function pinturasPorData() {
  const porData = new Map<string, Tinta[]>();
  for (const tinta of TINTAS) {
    porData.set(tinta.data, [...(porData.get(tinta.data) ?? []), tinta]);
  }
  return porData;
}

const POR_DATA = pinturasPorData();
const EQUIPES_COM_ESPECIAL = EQUIPES.filter((equipe) =>
  TINTAS.some((tinta) => tinta.equipe === equipe.id),
);

/**
 * As pinturas especiais de 2026 corrida a corrida, numa lista no estilo de
 * calendário: data grande, a corrida e as pinturas que apareceram nela. Cada
 * pintura abre a garagem com o carro já pintado.
 */
export function TemporadaDasPinturasPage() {
  const idioma = useIdioma();
  const t = useTextos(TEXTOS);
  const [equipe, setEquipe] = useState<string | null>(null);
  const [soEspeciais, setSoEspeciais] = useState(false);

  const linhas = CORRIDAS_2026.map((corrida) => ({
    corrida,
    pinturas: (POR_DATA.get(corrida.data) ?? []).filter(
      (tinta) => !equipe || tinta.equipe === equipe,
    ),
  })).filter((linha) => !(soEspeciais || equipe) || linha.pinturas.length > 0);

  const comEspecial = CORRIDAS_2026.filter((corrida) => POR_DATA.has(corrida.data)).length;

  return (
    <>
      <title>{`${t.titulo} · DRS`}</title>

      <header className={styles.topo}>
        <p className={styles.sobretitulo}>{t.sobretitulo}</p>
        <h1 className={styles.titulo}>{t.titulo}</h1>
        <p className={styles.resumo}>
          {t.resumo(TINTAS.length, comEspecial, CORRIDAS_2026.length)}
        </p>
      </header>

      <div className={styles.filtros} role="group" aria-label={t.filtros}>
        <button
          type="button"
          className={styles.filtro}
          aria-pressed={equipe === null}
          onClick={() => setEquipe(null)}
        >
          {t.todas}
        </button>
        {EQUIPES_COM_ESPECIAL.map((item) => (
          <button
            key={item.id}
            type="button"
            className={styles.filtro}
            aria-pressed={equipe === item.id}
            onClick={() => setEquipe((atual) => (atual === item.id ? null : item.id))}
            style={{ '--cor-da-equipe': item.cor } as CSSProperties}
          >
            <span className={styles.pontoDaEquipe} aria-hidden="true" />
            {item.nome}
          </button>
        ))}
        <label className={styles.soEspeciais}>
          <input
            type="checkbox"
            checked={soEspeciais || equipe !== null}
            disabled={equipe !== null}
            onChange={(evento) => setSoEspeciais(evento.target.checked)}
          />
          {t.soEspeciais}
        </label>
      </div>

      {linhas.length === 0 ? (
        <p className={styles.resumo}>{t.nenhuma}</p>
      ) : (
        <ol className={styles.lista}>
          {linhas.map(({ corrida, pinturas }) => {
            const quando = new Date(`${corrida.data}T12:00:00Z`);
            const primeira = pinturas[0];

            return (
              <li
                key={corrida.rodada}
                className={pinturas.length > 0 ? styles.corrida : styles.corridaSemEspecial}
                style={
                  primeira ? ({ '--acento-da-linha': primeira.acento } as CSSProperties) : undefined
                }
              >
                <span className={styles.rodada}>{String(corrida.rodada).padStart(2, '0')}</span>
                <time className={styles.data} dateTime={corrida.data}>
                  <span className={styles.dia}>{dia().format(quando)}</span>
                  <span className={styles.mes}>{semPonto(mes().format(quando))}</span>
                </time>
                <div className={styles.gp}>
                  <span className={styles.rotuloDaRodada}>{t.rodada(corrida.rodada)}</span>
                  <h2 className={styles.nomeDoGp}>
                    <Bandeira pais={corrida.pais} />
                    {corrida.nome[idioma]}
                  </h2>
                  <span className={styles.circuito}>{corrida.circuito}</span>
                </div>
                <div className={styles.pinturas}>
                  {pinturas.length === 0 && (
                    <span className={styles.semEspecial}>{t.semEspecial}</span>
                  )}
                  {pinturas.map((tinta) => {
                    const dona = nomeDaEquipe(tinta.equipe);
                    const [cor = '#555', outra = cor] = tinta.amostra;

                    return (
                      <Link
                        key={tinta.id}
                        className={styles.pintura}
                        to={`/garagem?equipe=${tinta.equipe}&pintura=${tinta.id}`}
                        aria-label={t.verNoCarro(dona, tinta.nome[idioma])}
                        style={{ '--acento-da-pintura': tinta.acento } as CSSProperties}
                      >
                        <span
                          className={styles.amostra}
                          aria-hidden="true"
                          style={{
                            background: `linear-gradient(135deg, ${cor} 0 55%, ${outra} 55% 100%)`,
                          }}
                        />
                        <span className={styles.textoDaPintura}>
                          <span className={styles.equipe}>{dona}</span>
                          <span className={styles.nomeDaPintura}>{tinta.nome[idioma]}</span>
                          <span className={styles.historia}>{tinta.historia[idioma]}</span>
                        </span>
                        <span className={styles.seta} aria-hidden="true">
                          →
                        </span>
                      </Link>
                    );
                  })}
                </div>
              </li>
            );
          })}
        </ol>
      )}

      <p className={styles.nota}>
        {t.nota}{' '}
        <Link to="/garagem?montar=1" className={styles.linkDaGaragem}>
          {t.garagem}
        </Link>
      </p>
    </>
  );
}
