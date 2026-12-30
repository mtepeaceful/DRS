import {
  ATRIBUTOS_DE_RITMO,
  type CarroMontadoDTO,
  CIRCUITOS_DA_CORRIDA,
  COMPOSTOS_DA_CORRIDA,
  type Composto,
  ESCOLHAS_DE_CLIMA,
  type EscolhaDeClima,
  fichaComInventario,
  type ModoDoMotor,
  type Pesos,
  TAMANHOS_PARA_ESCOLHER,
  type TamanhoDaCorrida,
  voltasDaCorrida,
} from '@drs/contracts';
import { type ReactNode, useId } from 'react';
import { Link } from 'react-router';
import { useIdioma, useTextos } from '../../shared/i18n/idioma';
import { ATRIBUTOS_EN } from '../montagem/catalogo.en';
import { ATRIBUTOS } from '../montagem/catalogo';
import { useCarteira } from '../montagem/loja';
import { CarroDaLargada } from './CarroDaLargada';
import { pistaDoCircuito } from './pista';
import { COR_DO_PNEU, TEXTOS_DA_CORRIDA } from './textos';
import styles from './Corrida.module.css';

const TEXTOS = {
  pt: {
    semCarro: 'Você ainda não guardou nenhum carro.',
    carregando: 'Buscando seus carros…',
    montar: 'Monte e guarde um na garagem',
    pista: 'Pista',
    pistaDoDia: 'Pista do dia',
    conta: (atributos: string) => `Aqui conta mais: ${atributos}.`,
    chuva: (chance: number) => `Chance de chuva: ${chance}%.`,
    tamanho: 'Duração',
    pneus: 'Pneu da largada',
    pneusDica: 'Na corrida você decide o box, o pneu e o modo do motor (teclas 1, 2 e 3).',
    clima: 'Clima',
    grid: 'Os 22 pilotos e as notas',
    tracado: (nome: string) => `Traçado de ${nome}`,
    voltas: (n: number) => `${n} voltas`,
  },
  en: {
    semCarro: 'You have not kept any car yet.',
    carregando: 'Loading your cars…',
    montar: 'Build and keep one in the garage',
    pista: 'Track',
    pistaDoDia: 'Track of the day',
    conta: (atributos: string) => `What matters most here: ${atributos}.`,
    chuva: (chance: number) => `Chance of rain: ${chance}%.`,
    tamanho: 'Length',
    pneus: 'Starting tyre',
    pneusDica:
      'In the race you decide the pit stops, the tyres and the engine mode (keys 1, 2, 3).',
    clima: 'Weather',
    grid: 'The 22 drivers and their ratings',
    tracado: (nome: string) => `${nome} layout`,
    voltas: (n: number) => `${n} laps`,
  },
};

function maisImportantes(pesos: Pesos, idioma: 'pt' | 'en') {
  return ATRIBUTOS.filter(({ id }) => (ATRIBUTOS_DE_RITMO as readonly string[]).includes(id))
    .map(({ id, nome }) => ({
      peso: pesos[id],
      nome: idioma === 'en' ? ATRIBUTOS_EN[id] : nome,
    }))
    .sort((a, b) => b.peso - a.peso)
    .slice(0, 2)
    .map(({ nome }) => nome.toLowerCase())
    .join(idioma === 'en' ? ' and ' : ' e ');
}

interface Props {
  vagas: readonly (CarroMontadoDTO | null)[];
  vaga: number;
  /** Sem ele, o carro vem escolhido (na carreira) e as outras vagas não aparecem. */
  aoEscolherVaga?: ((vaga: number) => void) | undefined;
  circuito: string;
  /** Sem ele, a pista vem escolhida (no desafio de amigo) e só aparece o nome. */
  aoEscolherCircuito?: ((circuito: string) => void) | undefined;
  /** Sem ele, a duração vem escolhida (no desafio de amigo) e não aparece. */
  aoEscolherTamanho?: ((tamanho: TamanhoDaCorrida) => void) | undefined;
  tamanho: TamanhoDaCorrida;
  largada: Largada;
  aoEscolherLargada: (largada: Largada) => void;
  /**
   * Na sala ao vivo, quem não criou só vê o clima e a duração (escolhidos por
   * quem criou), sem poder mudar.
   */
  soLeitura?: boolean;
  /** Esconde a escolha do clima (vem fixo, como no desafio da semana). */
  semClima?: boolean | undefined;
  /** O que vem no fim da coluna das escolhas: o botão de largar fica sempre à vista. */
  children?: ReactNode;
  /** O carro que corre no lugar do da vaga (o travado da carreira ou o escalado da liga). */
  naPista?: CarroMontadoDTO | null;
  /** O carro travado da carreira (não muda na garagem). */
  travado?: boolean;
  /** Corrida rápida: só o carro e a pista do dia, sem as escolhas. */
  resumida?: boolean;
  /** Os carros da conta ainda estão chegando: sem o aviso de "nenhum carro". */
  carregando?: boolean;
}

/**
 * Como o carro larga: o pneu, o modo do motor (sempre normal na largada; muda
 * na corrida) e o clima da corrida.
 */
export interface Largada {
  pneu: Composto;
  motor: ModoDoMotor;
  clima: EscolhaDeClima;
}

/** Os pneus de chuva só aparecem quando a corrida começa molhada. */
function compostosDoClima(clima: EscolhaDeClima): readonly Composto[] {
  return clima === 'leve' || clima === 'forte'
    ? COMPOSTOS_DA_CORRIDA
    : COMPOSTOS_DA_CORRIDA.filter(
        (composto) => composto !== 'intermediario' && composto !== 'chuva',
      );
}

/**
 * Tudo antes da largada numa tela só: o carro grande à esquerda (com as
 * outras vagas embaixo) e, à direita, a pista, o clima, a duração e o pneu.
 * O acerto vem do carro (aba Acerto da garagem) e o motor larga no normal.
 */
export function Preparacao({
  vagas,
  vaga,
  aoEscolherVaga,
  circuito,
  aoEscolherCircuito,
  tamanho,
  aoEscolherTamanho,
  largada,
  aoEscolherLargada,
  soLeitura = false,
  semClima = false,
  children,
  travado = false,
  naPista = null,
  carregando = false,
  resumida = false,
}: Props) {
  const t = useTextos(TEXTOS);
  const inventario = useCarteira()?.inventario ?? null;
  const tc = useTextos(TEXTOS_DA_CORRIDA);
  const idioma = useIdioma();
  const id = useId();
  const pista = CIRCUITOS_DA_CORRIDA.find((item) => item.id === circuito);
  const tracado = pistaDoCircuito(circuito);
  const carro = naPista ?? vagas[vaga] ?? null;
  const pneus = compostosDoClima(largada.clima);

  return (
    <div className={styles.preparacao}>
      <section
        className={styles.ladoDoCarro}
        aria-label={idioma === 'en' ? 'Your car' : 'Seu carro'}
      >
        {carro ? (
          <CarroDaLargada carro={carro} vaga={vaga} travado={travado} pneu={largada.pneu} />
        ) : carregando ? (
          <p className={styles.semCarro} aria-busy="true">
            {t.carregando}
          </p>
        ) : (
          <p className={styles.semCarro}>
            {t.semCarro}{' '}
            <Link to="/garagem?montar=1" className={styles.link}>
              {t.montar} →
            </Link>
          </p>
        )}
        {aoEscolherVaga && vagas.filter(Boolean).length > 1 && (
          <div
            className={styles.vagas}
            role="radiogroup"
            aria-label={idioma === 'en' ? 'Car' : 'Carro'}
          >
            {vagas.map((item, indice) => {
              if (!item) return null;
              const ficha = fichaComInventario(item, inventario);
              return (
                <label key={indice} className={indice === vaga ? styles.vagaAtiva : styles.vaga}>
                  <input
                    type="radio"
                    name={`${id}-vaga`}
                    checked={indice === vaga}
                    onChange={() => aoEscolherVaga(indice)}
                  />
                  <span className={styles.nomeDaVaga}>{item.nome}</span>
                  {ficha && <span className={styles.notaDaVaga}>{ficha.nota}</span>}
                </label>
              );
            })}
          </div>
        )}
      </section>

      <div className={styles.ladoDasEscolhas}>
        <div className={styles.pistaDaLargada}>
          {tracado && pista && (
            <svg
              className={styles.tracado}
              viewBox="-40 -40 1080 1080"
              role="img"
              aria-label={t.tracado(pista.nome)}
            >
              <polygon points={tracado.desenho} />
            </svg>
          )}
          <div className={styles.grupo}>
            {aoEscolherCircuito && !resumida ? (
              <>
                <label htmlFor={`${id}-pista`} className={styles.legenda}>
                  {t.pista}
                </label>
                <select
                  id={`${id}-pista`}
                  className={styles.lista}
                  value={circuito}
                  onChange={(evento) => aoEscolherCircuito(evento.target.value)}
                >
                  {CIRCUITOS_DA_CORRIDA.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.nome}
                    </option>
                  ))}
                </select>
              </>
            ) : (
              <>
                <p className={styles.legenda}>{resumida ? t.pistaDoDia : t.pista}</p>
                <p className={styles.nomeDaPista}>{pista?.nome}</p>
                {resumida && (
                  <p className={styles.detalhe}>{t.voltas(voltasDaCorrida(circuito, tamanho))}</p>
                )}
              </>
            )}
            {pista && !resumida && (
              <p className={styles.detalhe}>
                {t.conta(maisImportantes(pista.pesos, idioma))}{' '}
                {t.chuva(Math.round(pista.chanceDeChuva * 100))}{' '}
                <Link to="/corrida/grid" className={styles.link}>
                  {t.grid} →
                </Link>
              </p>
            )}
          </div>
        </div>

        {!resumida && (!semClima || (aoEscolherTamanho && !soLeitura)) && (
          <div className={styles.linhaDeEscolhas}>
            {semClima ? null : soLeitura ? (
              <div className={styles.grupo}>
                <p className={styles.legenda}>{t.clima}</p>
                <p>
                  <strong>{tc.clima[largada.clima].nome}</strong> ·{' '}
                  {t.voltas(voltasDaCorrida(circuito, tamanho))}
                </p>
              </div>
            ) : (
              <fieldset className={styles.grupo}>
                <legend className={styles.legenda}>{t.clima}</legend>
                <div className={styles.segmentos}>
                  {ESCOLHAS_DE_CLIMA.map((clima) => (
                    <label
                      key={clima}
                      className={clima === largada.clima ? styles.segmentoAtivo : styles.segmento}
                      title={tc.clima[clima].descricao}
                    >
                      <input
                        type="radio"
                        name={`${id}-clima`}
                        checked={clima === largada.clima}
                        onChange={() =>
                          aoEscolherLargada({
                            ...largada,
                            clima,
                            // Chuva escolhida: já sugere o pneu certo.
                            pneu:
                              clima === 'leve'
                                ? 'intermediario'
                                : clima === 'forte'
                                  ? 'chuva'
                                  : largada.pneu === 'intermediario' || largada.pneu === 'chuva'
                                    ? 'medio'
                                    : largada.pneu,
                          })
                        }
                      />
                      {tc.clima[clima].nome}
                    </label>
                  ))}
                </div>
              </fieldset>
            )}

            {aoEscolherTamanho && !soLeitura && (
              <fieldset className={styles.grupo}>
                <legend className={styles.legenda}>{t.tamanho}</legend>
                <div className={styles.segmentos}>
                  {TAMANHOS_PARA_ESCOLHER.map((item) => (
                    <label
                      key={item}
                      className={item === tamanho ? styles.segmentoAtivo : styles.segmento}
                      title={tc.tamanhos[item].descricao}
                    >
                      <input
                        type="radio"
                        name={`${id}-tamanho`}
                        checked={item === tamanho}
                        onChange={() => aoEscolherTamanho(item)}
                      />
                      {tc.tamanhos[item].nome} · {t.voltas(voltasDaCorrida(circuito, item))}
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
          </div>
        )}

        {!resumida && (
          <fieldset className={styles.grupo}>
            <legend className={styles.legenda}>{t.pneus}</legend>
            <div className={styles.pneus}>
              {pneus.map((composto) => (
                <label
                  key={composto}
                  className={composto === largada.pneu ? styles.pneuAtivo : styles.pneu}
                  title={tc.pneus[composto].descricao}
                >
                  <input
                    type="radio"
                    name={`${id}-pneus`}
                    checked={composto === largada.pneu}
                    onChange={() => aoEscolherLargada({ ...largada, pneu: composto })}
                  />
                  <PneuDesenhado composto={composto} />
                  <span className={styles.nomeDoPneu}>{tc.pneus[composto].nome}</span>
                </label>
              ))}
            </div>
            <p className={styles.detalhe}>
              {tc.pneus[largada.pneu].descricao} {t.pneusDica}
            </p>
          </fieldset>
        )}

        {children && <div className={styles.largadaFixa}>{children}</div>}
      </div>
    </div>
  );
}

/** O pneu visto de lado: a borracha, a faixa do composto e a roda, como na TV. */
export function PneuDesenhado({ composto }: { composto: Composto }) {
  const cor = COR_DO_PNEU[composto];
  const chuva = composto === 'intermediario' || composto === 'chuva';

  return (
    <svg className={styles.desenhoDoPneu} viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="48" fill="#111113" />
      <circle cx="50" cy="50" r="47" fill="none" stroke="#2a2a2e" strokeWidth="1.5" />
      {chuva &&
        Array.from({ length: 24 }, (_, indice) => {
          const angulo = (indice / 24) * Math.PI * 2;
          const x = 50 + Math.cos(angulo) * 44;
          const y = 50 + Math.sin(angulo) * 44;
          return (
            <line
              key={indice}
              x1={x}
              y1={y}
              x2={50 + Math.cos(angulo + 0.12) * 40}
              y2={50 + Math.sin(angulo + 0.12) * 40}
              stroke="#2c2c31"
              strokeWidth="2"
            />
          );
        })}
      <circle cx="50" cy="50" r="33" fill="none" stroke={cor} strokeWidth="3.5" />
      <circle
        cx="50"
        cy="50"
        r="37"
        fill="none"
        stroke={cor}
        strokeWidth="1.2"
        strokeDasharray="20 10"
        opacity="0.55"
      />
      <circle cx="50" cy="50" r="27" fill="#3b3b41" />
      <circle cx="50" cy="50" r="25" fill="#1d1d21" />
      {Array.from({ length: 10 }, (_, indice) => {
        const angulo = (indice / 10) * Math.PI * 2;
        return (
          <line
            key={indice}
            x1={50 + Math.cos(angulo) * 9}
            y1={50 + Math.sin(angulo) * 9}
            x2={50 + Math.cos(angulo) * 24}
            y2={50 + Math.sin(angulo) * 24}
            stroke="#55555c"
            strokeWidth="3"
            strokeLinecap="round"
          />
        );
      })}
      <circle cx="50" cy="50" r="8" fill="#6a6a72" />
      <circle cx="50" cy="50" r="3" fill="#1d1d21" />
    </svg>
  );
}
