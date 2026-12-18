import { useEffect } from 'react';
import { Link } from 'react-router';
import { useIdioma, useTextos } from '../../shared/i18n/idioma';
import { liberarTributo } from '../../shared/lib/senna';
import { CapaceteDoSenna } from './CapaceteDoSenna';
import {
  CORRIDAS_ETERNAS,
  LINHA_DO_TEMPO,
  NUMEROS,
  VITORIAS_EM_MONACO,
  type NumeroDoSenna,
} from './conteudo';
import {
  CARROS_DO_SENNA,
  enderecoDaFoto,
  enderecoDaLicenca,
  FOTOS_DA_CARREIRA,
  paginaDaFoto,
  RETRATO,
  type FotoDoCommons,
} from './fotos';
import styles from './SennaPage.module.css';

const TEXTOS = {
  pt: {
    titulo: 'Ayrton Senna',
    sobretitulo: '1960 – 1994',
    resumo:
      'Três vezes campeão do mundo, o maior vencedor de Mônaco e o piloto que fez o Brasil acordar cedo no domingo. Uma homenagem do DRS.',
    numeros: 'Em números',
    rotulos: {
      titulos: 'títulos mundiais',
      vitorias: 'vitórias',
      poles: 'pole positions',
      podios: 'pódios',
      largadas: 'largadas',
      monaco: 'vitórias em Mônaco',
    } satisfies Record<NumeroDoSenna, string>,
    vida: 'Linha do tempo',
    eternas: 'Corridas eternas',
    monaco: 'O rei de Mônaco',
    monacoTexto:
      'Ninguém venceu tantas vezes nas ruas do Principado: seis, cinco delas seguidas. Em 1988 liderava com folga quando bateu na Portier, e a lição virou a sequência de 1989 a 1993.',
    carros: 'Os carros dele',
    carrosResumo: 'Fotos de carros preservados, com crédito de quem fotografou.',
    legado: 'O legado',
    legadoTexto: [
      'Depois de Ímola, a F1 mudou: cockpits mais altos e protegidos, barreiras e áreas de escape refeitas, testes de batida mais duros e a associação dos pilotos voltou com força.',
      'Fora das pistas, o Instituto Ayrton Senna, criado pela família em 1994, trabalha pela educação pública no Brasil.',
    ],
    tributo: 'Achou a pintura secreta: o Tributo está liberado na garagem.',
    abrirTributo: 'Ver a pintura Tributo →',
    foto: 'Foto',
    creditos:
      'Fotos: Wikimedia Commons. Capacete em 3D desenhado pelo DRS nas cores do Brasil, sem logos.',
    historia: 'Mais história da F1 →',
  },
  en: {
    titulo: 'Ayrton Senna',
    sobretitulo: '1960 – 1994',
    resumo:
      'Three-time world champion, the most successful driver ever at Monaco and the man who got Brazil up early on Sundays. A tribute from DRS.',
    numeros: 'By the numbers',
    rotulos: {
      titulos: 'world titles',
      vitorias: 'wins',
      poles: 'pole positions',
      podios: 'podiums',
      largadas: 'starts',
      monaco: 'Monaco wins',
    } satisfies Record<NumeroDoSenna, string>,
    vida: 'Timeline',
    eternas: 'Races that live forever',
    monaco: 'The king of Monaco',
    monacoTexto:
      'Nobody has won more often on the streets of the Principality: six times, five in a row. In 1988 he was well clear when he hit the wall at Portier, and that lesson became the run from 1989 to 1993.',
    carros: 'His cars',
    carrosResumo: 'Photos of preserved cars, credited to the photographers.',
    legado: 'The legacy',
    legadoTexto: [
      'After Imola, F1 changed: higher, safer cockpits, rebuilt barriers and run-off areas, tougher crash tests and a revived drivers’ association.',
      'Away from the track, the Ayrton Senna Institute, set up by his family in 1994, works for public education in Brazil.',
    ],
    tributo: 'You found the secret livery: Tributo is now unlocked in the garage.',
    abrirTributo: 'See the Tributo livery →',
    foto: 'Photo',
    creditos:
      'Photos: Wikimedia Commons. 3D helmet drawn by DRS in the colours of Brazil, with no logos.',
    historia: 'More F1 history →',
  },
};

function Credito({ foto }: { foto: FotoDoCommons }) {
  const t = useTextos(TEXTOS);
  return (
    <small className={styles.credito}>
      {t.foto}:{' '}
      <a href={paginaDaFoto(foto)} target="_blank" rel="noreferrer">
        {foto.autor}
      </a>
      ,{' '}
      <a href={enderecoDaLicenca(foto)} target="_blank" rel="noreferrer">
        {foto.licenca}
      </a>
    </small>
  );
}

function Foto({ foto, texto, retrato }: { foto: FotoDoCommons; texto: string; retrato?: boolean }) {
  return (
    <figure className={styles.foto} data-retrato={retrato || undefined}>
      <img
        src={enderecoDaFoto(foto)}
        alt={texto}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={(evento) => {
          // Sem a foto (rede ou Commons fora), some a moldura e fica o texto.
          evento.currentTarget.closest('figure')?.setAttribute('data-sem-foto', '');
        }}
      />
      <figcaption>
        <span>{texto}</span>
        <Credito foto={foto} />
      </figcaption>
    </figure>
  );
}

export function SennaPage() {
  const idioma = useIdioma();
  const t = useTextos(TEXTOS);
  const numero = new Intl.NumberFormat(idioma === 'en' ? 'en-GB' : 'pt-BR');

  // Quem chega até aqui ganha a pintura secreta.
  useEffect(() => {
    liberarTributo();
  }, []);

  return (
    <>
      <title>{`${t.titulo} · DRS`}</title>

      <header className={styles.topo}>
        <div className={styles.abertura}>
          <p className={styles.sobretitulo}>{t.sobretitulo}</p>
          <h1 className={styles.titulo}>{t.titulo}</h1>
          <p className={styles.resumo}>{t.resumo}</p>
          <p className={styles.tributo} role="status">
            {t.tributo} <Link to="/garagem?pintura=senna">{t.abrirTributo}</Link>
          </p>
        </div>
        <CapaceteDoSenna />
      </header>

      <section aria-labelledby="numeros" className={styles.secao}>
        <h2 id="numeros" className={styles.tituloDaSecao}>
          {t.numeros}
        </h2>
        <ul className={styles.numeros}>
          {NUMEROS.map(({ id, valor }) => (
            <li key={id}>
              <strong>{numero.format(valor)}</strong>
              <span>{t.rotulos[id]}</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="vida" className={styles.secao}>
        <h2 id="vida" className={styles.tituloDaSecao}>
          {t.vida}
        </h2>
        <div className={styles.vidaComFotos}>
          <ol className={styles.linha}>
            {LINHA_DO_TEMPO[idioma].map((marco) => (
              <li key={marco.ano}>
                <span className={styles.ano}>{marco.ano}</span>
                <h3>{marco.titulo}</h3>
                <p>{marco.texto}</p>
              </li>
            ))}
          </ol>
          <div className={styles.colunaDeFotos}>
            <Foto foto={RETRATO} texto="Ayrton Senna" retrato />
            <Foto
              foto={FOTOS_DA_CARREIRA.kart}
              texto={idioma === 'en' ? 'Karting, where it all began' : 'No kart, onde tudo começou'}
            />
            <Foto
              foto={FOTOS_DA_CARREIRA.formulaFord}
              texto={idioma === 'en' ? 'Formula Ford, 1981' : 'Fórmula Ford, 1981'}
            />
          </div>
        </div>
      </section>

      <section aria-labelledby="eternas" className={styles.secao}>
        <h2 id="eternas" className={styles.tituloDaSecao}>
          {t.eternas}
        </h2>
        <ul className={styles.eternas}>
          {CORRIDAS_ETERNAS[idioma].map((corrida) => (
            <li key={corrida.id}>
              <span className={styles.ano}>
                {corrida.lugar} · {corrida.ano}
              </span>
              <h3>{corrida.titulo}</h3>
              <p>{corrida.texto}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="monaco" className={`${styles.secao} ${styles.monaco}`}>
        <div>
          <h2 id="monaco" className={styles.tituloDaSecao}>
            {t.monaco}
          </h2>
          <p className={styles.texto}>{t.monacoTexto}</p>
          <ol className={styles.anosDeMonaco}>
            {VITORIAS_EM_MONACO.map((ano) => (
              <li key={ano}>{ano}</li>
            ))}
          </ol>
        </div>
        <Foto
          foto={FOTOS_DA_CARREIRA.monaco}
          texto={idioma === 'en' ? 'Monaco, 1992' : 'Mônaco, 1992'}
          retrato
        />
      </section>

      <section aria-labelledby="carros" className={styles.secao}>
        <h2 id="carros" className={styles.tituloDaSecao}>
          {t.carros}
        </h2>
        <p className={styles.texto}>{t.carrosResumo}</p>
        <ul className={styles.carros}>
          {CARROS_DO_SENNA.map((carro) => (
            <li key={carro.foto.id}>
              <Foto foto={carro.foto} texto={`${carro.carro} · ${carro.anos}`} />
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="legado" className={`${styles.secao} ${styles.legado}`}>
        <div>
          <h2 id="legado" className={styles.tituloDaSecao}>
            {t.legado}
          </h2>
          {t.legadoTexto.map((paragrafo) => (
            <p key={paragrafo} className={styles.texto}>
              {paragrafo}
            </p>
          ))}
        </div>
        <Foto
          foto={FOTOS_DA_CARREIRA.podio}
          texto={idioma === 'en' ? 'Podium, Belgium 1989' : 'Pódio na Bélgica, 1989'}
          retrato
        />
      </section>

      <footer className={styles.rodape}>
        <p>{t.creditos}</p>
        <Link to="/historia">{t.historia}</Link>
      </footer>
    </>
  );
}
