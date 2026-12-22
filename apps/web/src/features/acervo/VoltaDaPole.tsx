import { PONTOS_DA_REFERENCIA, VOLTAS_DE_REFERENCIA } from '@drs/contracts';
import { type PointerEvent, useState } from 'react';
import { porIdioma, useTextos } from '../../shared/i18n/idioma';
import styles from './acervo.module.css';

const LARGURA = 720;
const ALTURA = 240;
const MARGEM = { esquerda: 44, direita: 8, topo: 10, base: 34 };
const MAXIMO = 360;
const GRADE = [0, 100, 200, 300];

const TEXTOS = {
  pt: {
    titulo: 'A volta da pole, metro a metro',
    resumo: (piloto: string, tempo: string) =>
      `Telemetria real de ${piloto} em ${tempo}. Arraste para percorrer a volta.`,
    descricao: (maxima: number, minima: number) =>
      `Gráfico de velocidade ao longo da volta: máxima de ${maxima} km/h, mínima de ${minima} km/h.`,
    percorrer: 'Percorrer a volta',
    marcha: (n: string) => `${n}ª marcha`,
    freando: 'Freando',
    freadas: 'Freadas',
    fonte: 'Fonte: OpenF1.',
  },
  en: {
    titulo: 'The pole lap, metre by metre',
    resumo: (piloto: string, tempo: string) =>
      `Real telemetry from ${piloto} in ${tempo}. Drag to follow the lap.`,
    descricao: (maxima: number, minima: number) =>
      `Speed chart along the lap: ${maxima} km/h at most, ${minima} km/h at least.`,
    percorrer: 'Follow the lap',
    marcha: (n: string) => `Gear ${n}`,
    freando: 'Braking',
    freadas: 'Braking zones',
    fonte: 'Source: OpenF1.',
  },
};

const quilometros = porIdioma(
  (locale) => new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
);

function tempoDaVolta(segundos: number) {
  const minutos = Math.floor(segundos / 60);

  return `${minutos}:${(segundos - minutos * 60).toFixed(3).padStart(6, '0')}`;
}

function noX(indice: number) {
  const util = LARGURA - MARGEM.esquerda - MARGEM.direita;

  return MARGEM.esquerda + (indice / (PONTOS_DA_REFERENCIA - 1)) * util;
}

function noY(kmh: number) {
  const util = ALTURA - MARGEM.topo - MARGEM.base;

  return MARGEM.topo + (1 - kmh / MAXIMO) * util;
}

/** Os trechos seguidos de freio, como [início, fim]. */
function freadasDe(freio: string) {
  return [...freio.matchAll(/1+/g)].map(
    ({ index, 0: trecho }) => [index, index + trecho.length - 1] as const,
  );
}

export function VoltaDaPole({ circuito }: { circuito: string }) {
  const t = useTextos(TEXTOS);
  const volta = VOLTAS_DE_REFERENCIA[circuito];
  const [indice, setIndice] = useState(0);

  if (!volta) {
    return null;
  }

  // "OpenF1 car_data, sessão 11230, Russell"
  const piloto = volta.fonte.split(', ').at(-1) ?? '';
  const kmh = volta.kmh[indice] ?? 0;
  const metros = (n: number) => (n / (PONTOS_DA_REFERENCIA - 1)) * volta.metros;
  const caminho = volta.kmh
    .map((valor, i) => `${i === 0 ? 'M' : 'L'}${noX(i).toFixed(1)} ${noY(valor).toFixed(1)}`)
    .join('');

  function acompanhar(evento: PointerEvent<SVGSVGElement>) {
    const quadro = evento.currentTarget.getBoundingClientRect();
    const x = ((evento.clientX - quadro.left) / quadro.width) * LARGURA;
    const parte = (x - MARGEM.esquerda) / (LARGURA - MARGEM.esquerda - MARGEM.direita);
    setIndice(Math.round(Math.min(1, Math.max(0, parte)) * (PONTOS_DA_REFERENCIA - 1)));
  }

  return (
    <section className={styles.cartao} aria-labelledby="volta-da-pole">
      <h2 id="volta-da-pole" className={styles.titulo}>
        {t.titulo}
      </h2>
      <p className={styles.nota}>{t.resumo(piloto, tempoDaVolta(volta.volta))}</p>
      <p className={styles.leitura}>
        <strong>{kmh} km/h</strong>
        <span>{t.marcha(volta.marchas[indice] ?? '')}</span>
        <span>{quilometros().format(metros(indice) / 1000)} km</span>
        {volta.freio[indice] === '1' && <span>{t.freando}</span>}
      </p>
      <svg
        viewBox={`0 0 ${LARGURA} ${ALTURA}`}
        className={styles.grafico}
        role="img"
        aria-label={t.descricao(Math.max(...volta.kmh), Math.min(...volta.kmh))}
        onPointerMove={acompanhar}
        onPointerDown={acompanhar}
      >
        {GRADE.map((valor) => (
          <g key={valor}>
            <line
              x1={MARGEM.esquerda}
              x2={LARGURA - MARGEM.direita}
              y1={noY(valor)}
              y2={noY(valor)}
              className={styles.grade}
            />
            <text
              x={MARGEM.esquerda - 6}
              y={noY(valor) + 4}
              textAnchor="end"
              className={styles.eixo}
            >
              {valor}
            </text>
          </g>
        ))}
        {freadasDe(volta.freio).map(([de, ate]) => (
          <rect
            key={de}
            x={noX(de)}
            y={ALTURA - MARGEM.base + 4}
            width={Math.max(3, noX(ate) - noX(de))}
            height={6}
            rx={2}
            className={styles.freada}
          />
        ))}
        {Array.from({ length: Math.floor(volta.metros / 1000) + 1 }, (_, km) => (
          <text
            key={km}
            x={noX((km * 1000 * (PONTOS_DA_REFERENCIA - 1)) / volta.metros)}
            y={ALTURA - 6}
            textAnchor="middle"
            className={styles.eixo}
          >
            {km} km
          </text>
        ))}
        <path d={caminho} className={styles.linha} />
        <line
          x1={noX(indice)}
          x2={noX(indice)}
          y1={MARGEM.topo}
          y2={ALTURA - MARGEM.base}
          className={styles.cursor}
        />
        <circle cx={noX(indice)} cy={noY(kmh)} r={5} className={styles.ponto} />
      </svg>
      <input
        type="range"
        min={0}
        max={PONTOS_DA_REFERENCIA - 1}
        value={indice}
        onChange={(evento) => setIndice(Number(evento.target.value))}
        aria-label={t.percorrer}
        aria-valuetext={`${quilometros().format(metros(indice) / 1000)} km, ${kmh} km/h`}
        className={styles.percurso}
      />
      <p className={styles.nota}>
        <span className={styles.amostra} aria-hidden="true" />
        {t.freadas}. {t.fonte}
      </p>
    </section>
  );
}
