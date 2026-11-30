import { useId, useState } from 'react';
import { Link } from 'react-router';
import { porIdioma, useIdioma, useTextos, type Idioma } from '../../shared/i18n/idioma';
import { useRolarAteAncora } from '../../shared/lib/useRolarAteAncora';
import { AsaTraseira } from '../../shared/ui/AsaTraseira';
import { useAbrirAsaDoLogo } from '../../shared/ui/modoDrs';
import { TERMOS } from '../glossario/termos';
import { TERMOS_EN } from '../glossario/termos.en';
import { CAPITULOS, type Capitulo } from './capitulos';
import { CAPITULOS_EN } from './capitulos.en';
import styles from './HistoriaDoDrsPage.module.css';

const NOME_DO_TERMO: Record<Idioma, Map<string, string>> = {
  pt: new Map(TERMOS.map((termo) => [termo.id, termo.nome])),
  en: new Map(TERMOS.map((termo) => [termo.id, TERMOS_EN[termo.id]?.nome ?? termo.nome])),
};
const CAPITULOS_TRADUZIDOS: Capitulo[] = CAPITULOS.map((capitulo) => ({
  ...capitulo,
  ...CAPITULOS_EN[capitulo.id],
}));
const LIMITE_EM_SEGUNDOS = 1;

const decimal = porIdioma(
  (locale) =>
    new Intl.NumberFormat(locale, {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    }),
);

const TEXTOS = {
  pt: {
    titulo: 'A história do DRS',
    resumo:
      'Antes de ser o nome deste site, DRS era uma asa que abria. Do truque da McLaren em 2010 à despedida em 2026, a peça que mudou o jeito de ultrapassar na Fórmula 1.',
    capitulos: 'Capítulos',
    testeARegra: 'Teste a regra',
    diferenca: 'Diferença para o carro da frente no ponto de detecção',
    segundos: (valor: string, um: boolean) => `${valor} segundo${um ? '' : 's'}`,
    liberado: 'DRS liberado: a asa abre na reta.',
    longe: 'Longe demais: a asa fica fechada.',
    dica: 'Repare no logo lá em cima: a asa dele abre junto.',
    noGlossario: 'No glossário:',
    porQue: 'Por que este site se chama DRS',
    explicacao:
      'Aqui, DRS quer dizer Data Retrieval System: o site busca os dados da temporada, dos pilotos e da história da F1 e organiza tudo num lugar só. A asa no logo abre enquanto os dados carregam, como o DRS abria na reta.',
    verAsa: 'Veja a asa traseira no carro por dentro →',
    evolucao: 'A evolução dos carros →',
  },
  en: {
    titulo: 'The story of DRS',
    resumo:
      "Before it was the name of this site, DRS was a wing that opened. From McLaren's trick in 2010 to its farewell in 2026, the part that changed how overtaking works in Formula 1.",
    capitulos: 'Chapters',
    testeARegra: 'Try the rule',
    diferenca: 'Gap to the car ahead at the detection point',
    segundos: (valor: string, um: boolean) => `${valor} second${um ? '' : 's'}`,
    liberado: 'DRS enabled: the wing opens on the straight.',
    longe: 'Too far: the wing stays closed.',
    dica: 'Look at the logo up top: its wing opens too.',
    noGlossario: 'In the glossary:',
    porQue: 'Why this site is called DRS',
    explicacao:
      'Here, DRS stands for Data Retrieval System: the site fetches data on the season, the drivers and F1 history and puts it all in one place. The wing in the logo opens while data loads, just like DRS opened on the straight.',
    verAsa: 'See the rear wing in the car explained →',
    evolucao: 'How the cars evolved →',
  },
};

function ZonaDeDrs() {
  const id = useId();
  const [diferenca, mudarDiferenca] = useState(1.4);
  const liberado = diferenca <= LIMITE_EM_SEGUNDOS;
  const t = useTextos(TEXTOS);
  const valor = decimal().format(diferenca);

  // Modo DRS: com a asa liberada aqui, a do logo abre e a linha do topo acende.
  useAbrirAsaDoLogo(liberado);

  return (
    <section aria-labelledby={`${id}-titulo`} className={styles.zona}>
      <div className={styles.palco} data-liberado={liberado || undefined}>
        <AsaTraseira aberta={liberado} />
      </div>
      <div className={styles.controles}>
        <h2 id={`${id}-titulo`} className={styles.tituloDaZona}>
          {t.testeARegra}
        </h2>
        <label htmlFor={`${id}-diferenca`} className={styles.rotulo}>
          {t.diferenca}
        </label>
        <input
          id={`${id}-diferenca`}
          type="range"
          min="0.1"
          max="2"
          step="0.1"
          value={diferenca}
          onChange={(evento) => mudarDiferenca(Number(evento.target.value))}
          aria-valuetext={t.segundos(valor, diferenca === 1)}
          className={styles.regua}
        />
        <p className={styles.leitura}>
          <span className={styles.segundos}>{valor} s</span>
          <span role="status" className={styles.veredito}>
            {liberado ? t.liberado : t.longe}
          </span>
        </p>
        <p className={styles.dica}>{t.dica}</p>
      </div>
    </section>
  );
}

export function HistoriaDoDrsPage() {
  useRolarAteAncora();
  const idioma = useIdioma();
  const t = useTextos(TEXTOS);
  const capitulos = idioma === 'en' ? CAPITULOS_TRADUZIDOS : CAPITULOS;
  const nomeDoTermo = NOME_DO_TERMO[idioma];

  return (
    <>
      <title>{`${t.titulo} · DRS`}</title>

      <header className={styles.topo}>
        <h1 className={styles.titulo}>{t.titulo}</h1>
        <p className={styles.resumo}>{t.resumo}</p>
        <nav aria-label={t.capitulos} className={styles.capitulos}>
          {capitulos.map((capitulo) => (
            <a key={capitulo.id} href={`#${capitulo.id}`} className={styles.atalho}>
              {capitulo.ano}
            </a>
          ))}
        </nav>
      </header>

      <ZonaDeDrs />

      <ol className={styles.historia}>
        {capitulos.map((capitulo) => (
          <li key={capitulo.id} id={capitulo.id} tabIndex={-1} className={styles.capitulo}>
            <span className={styles.ano}>{capitulo.ano}</span>
            <h2 className={styles.tituloDoCapitulo}>{capitulo.titulo}</h2>
            {capitulo.texto.map((paragrafo) => (
              <p key={paragrafo} className={styles.texto}>
                {paragrafo}
              </p>
            ))}
            {capitulo.termos.length > 0 && (
              <p className={styles.termos}>
                {t.noGlossario}{' '}
                {capitulo.termos.map((termo, indice) => (
                  <span key={termo}>
                    {indice > 0 && ', '}
                    <Link to={`/glossario#${termo}`}>{nomeDoTermo.get(termo) ?? termo}</Link>
                  </span>
                ))}
              </p>
            )}
          </li>
        ))}
      </ol>

      <section aria-labelledby="o-nome" className={styles.nome}>
        <h2 id="o-nome" className={styles.tituloDoCapitulo}>
          {t.porQue}
        </h2>
        <p className={styles.texto}>{t.explicacao}</p>
        <p className={styles.links}>
          <Link to="/carro?peca=asa-traseira">{t.verAsa}</Link>
          <Link to="/historia/carros">{t.evolucao}</Link>
        </p>
      </section>
    </>
  );
}
