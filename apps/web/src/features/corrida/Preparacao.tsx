import {
  type AcertoDoCarro,
  acertoIdeal,
  ATRIBUTOS_DE_RITMO,
  type CarroMontadoDTO,
  CIRCUITOS_DA_CORRIDA,
  COMPOSTOS_DA_CORRIDA,
  type Composto,
  ESCOLHAS_DE_CLIMA,
  type EscolhaDeClima,
  efeitoDoAcerto,
  fichaDoCarro,
  MODOS_DO_MOTOR,
  type ModoDoMotor,
  type Pesos,
  TAMANHOS_DA_CORRIDA,
  type TamanhoDaCorrida,
} from '@drs/contracts';
import { useId } from 'react';
import { Link } from 'react-router';
import { useIdioma, useTextos } from '../../shared/i18n/idioma';
import { ATRIBUTOS_EN } from '../montagem/catalogo.en';
import { ATRIBUTOS, equipePorId } from '../montagem/catalogo';
import type { ParadaPlanejada } from './ao-vivo/plano';
import { COR_DO_PNEU, TEXTOS_DA_CORRIDA } from './textos';
import styles from './Corrida.module.css';

const TEXTOS = {
  pt: {
    seuCarro: 'Seu carro',
    semCarro: 'Você ainda não guardou nenhum carro.',
    montar: 'Monte e guarde um na garagem',
    vaga: (numero: number) => `Vaga ${numero}`,
    nota: (nota: number) => `nota ${nota}`,
    pista: 'Pista',
    conta: (atributos: string) => `Aqui conta mais: ${atributos}.`,
    chuva: (chance: number) => `Chance de chuva: ${chance}%.`,
    tamanho: 'Duração',
    pneus: 'Pneu da largada',
    pneusDica: 'No meio da corrida você decide quando parar no box e qual pneu pôr.',
    motor: 'Modo do motor na largada',
    clima: 'Clima',
    grid: 'Quem está no grid: os 22 pilotos e as notas',
    acerto: 'Acerto do carro',
    acertoDica:
      'Os adversários também acertam o carro de cada um para esta pista. Acerto ruim custa até 0,6 s por volta.',
    asa: 'Asa',
    asaPontas: ['baixa: reta', 'alta: curva'] as readonly [string, string],
    altura: 'Altura',
    alturaPontas: ['baixa: pista lisa', 'alta: zebras'] as readonly [string, string],
    suspensao: 'Suspensão',
    suspensaoPontas: ['macia: tração e pneu', 'dura: resposta'] as readonly [string, string],
    efeito: (reta: string, curvas: string, ganho: string) =>
      `Nesta pista: ${reta} na reta, ${curvas} nas curvas. Ganho do acerto: ${ganho} por volta.`,
    sugestao: 'Usar a sugestão dos engenheiros',
    plano: 'Plano de paradas',
    planoDica:
      'A equipe chama você para o box nessas voltas se você não parar antes. Dá para cancelar na corrida.',
    paradas: (n: number) => (n === 0 ? 'Sem parada' : n === 1 ? '1 parada' : `${n} paradas`),
    noFimDaVolta: 'No fim da volta',
    pneuDaParada: 'Pneu',
  },
  en: {
    seuCarro: 'Your car',
    semCarro: 'You have not kept any car yet.',
    montar: 'Build and keep one in the garage',
    vaga: (numero: number) => `Slot ${numero}`,
    nota: (nota: number) => `rating ${nota}`,
    pista: 'Track',
    conta: (atributos: string) => `What matters most here: ${atributos}.`,
    chuva: (chance: number) => `Chance of rain: ${chance}%.`,
    tamanho: 'Length',
    pneus: 'Starting tyre',
    pneusDica: 'During the race you decide when to pit and which tyre to fit.',
    motor: 'Engine mode at the start',
    clima: 'Weather',
    grid: 'Who is on the grid: the 22 drivers and their ratings',
    acerto: 'Car setup',
    acertoDica:
      'The rivals set up their own cars for this track too. A bad setup costs up to 0.6 s a lap.',
    asa: 'Wing',
    asaPontas: ['low: straights', 'high: corners'] as readonly [string, string],
    altura: 'Ride height',
    alturaPontas: ['low: smooth track', 'high: kerbs'] as readonly [string, string],
    suspensao: 'Suspension',
    suspensaoPontas: ['soft: traction and tyres', 'stiff: response'] as readonly [string, string],
    efeito: (reta: string, curvas: string, ganho: string) =>
      `On this track: ${reta} on the straight, ${curvas} in the corners. Setup gain: ${ganho} a lap.`,
    sugestao: 'Use the engineers’ suggestion',
    plano: 'Pit plan',
    planoDica:
      'The team calls you in on these laps unless you pit earlier. You can cancel it during the race.',
    paradas: (n: number) => (n === 0 ? 'No stop' : n === 1 ? '1 stop' : `${n} stops`),
    noFimDaVolta: 'At the end of lap',
    pneuDaParada: 'Tyre',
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
  aoEscolherVaga: (vaga: number) => void;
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
  /** O acerto e o plano de paradas (sem eles, não aparecem: a equipe decide). */
  estrategia?: Estrategia | undefined;
  aoEscolherEstrategia?: ((estrategia: Estrategia) => void) | undefined;
  /** As voltas da corrida (quando não vêm da duração, como no desafio da semana). */
  voltas?: number | undefined;
  /** Esconde a escolha do clima (vem fixo, como no desafio da semana). */
  semClima?: boolean | undefined;
}

/** O acerto do carro e o plano de paradas que a equipe segue. */
export interface Estrategia {
  acerto: AcertoDoCarro;
  plano: ParadaPlanejada[];
}

/** As voltas das paradas de um plano com `n` paradas, espalhadas pela corrida. */
function voltasDoPlano(n: number, voltas: number) {
  return Array.from({ length: n }, (_, indice) =>
    Math.max(1, Math.round((voltas * (indice + 1)) / (n + 1))),
  );
}

/** Como o carro larga: o pneu, o modo do motor e o clima da corrida. */
export interface Largada {
  pneu: Composto;
  motor: ModoDoMotor;
  clima: EscolhaDeClima;
}

/** O que a pessoa escolhe antes da largada: carro, pista, duração, pneu e modo do motor. */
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
  estrategia,
  aoEscolherEstrategia,
  voltas: voltasFixas,
  semClima = false,
}: Props) {
  const t = useTextos(TEXTOS);
  const tc = useTextos(TEXTOS_DA_CORRIDA);
  const idioma = useIdioma();
  const id = useId();
  const pista = CIRCUITOS_DA_CORRIDA.find((item) => item.id === circuito);
  const voltas = voltasFixas ?? TAMANHOS_DA_CORRIDA[tamanho];
  const efeito = estrategia && pista ? efeitoDoAcerto(estrategia.acerto, pista) : null;
  const numero = (valor: number, sinal = true) =>
    `${sinal && valor > 0 ? '+' : ''}${valor.toLocaleString(idioma === 'en' ? 'en' : 'pt-BR', {
      maximumFractionDigits: 2,
    })}`;
  const ajustes = [
    { id: 'asa', nome: t.asa, pontas: t.asaPontas },
    { id: 'altura', nome: t.altura, pontas: t.alturaPontas },
    { id: 'suspensao', nome: t.suspensao, pontas: t.suspensaoPontas },
  ] as const;

  return (
    <div className={styles.preparacao}>
      <fieldset className={styles.grupo}>
        <legend className={styles.legenda}>{t.seuCarro}</legend>
        {vagas.some(Boolean) ? (
          <div className={styles.opcoes}>
            {vagas.map((carro, indice) => {
              if (!carro) return null;
              const ficha = fichaDoCarro(carro);
              const equipe = equipePorId(carro.base.equipe);
              return (
                <label key={indice} className={indice === vaga ? styles.opcaoAtiva : styles.opcao}>
                  <input
                    type="radio"
                    name={`${id}-vaga`}
                    checked={indice === vaga}
                    onChange={() => aoEscolherVaga(indice)}
                  />
                  <span
                    className={styles.amostra}
                    style={{ background: equipe?.cor }}
                    aria-hidden="true"
                  />
                  <span>
                    <strong>{carro.nome}</strong>
                    <span className={styles.detalhe}>
                      {t.vaga(indice + 1)} · {equipe?.nome}
                      {ficha && ` · ${t.nota(ficha.nota)}`}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
        ) : (
          <p className={styles.detalhe}>
            {t.semCarro}{' '}
            <Link to="/garagem" className={styles.link}>
              {t.montar} →
            </Link>
          </p>
        )}
      </fieldset>

      <div className={styles.grupo}>
        {aoEscolherCircuito ? (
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
          <p className={styles.legenda}>
            {t.pista}: <strong>{pista?.nome}</strong>
          </p>
        )}
        {pista && (
          <p className={styles.detalhe}>
            {t.conta(maisImportantes(pista.pesos, idioma))}{' '}
            {t.chuva(Math.round(pista.chanceDeChuva * 100))}
          </p>
        )}
        <p className={styles.detalhe}>
          <Link to="/corrida/grid" className={styles.link}>
            {t.grid} →
          </Link>
        </p>
      </div>

      {semClima ? null : soLeitura ? (
        <div className={styles.grupo}>
          <p className={styles.legenda}>
            {t.clima}: <strong>{tc.clima[largada.clima].nome}</strong>
          </p>
          <p className={styles.detalhe}>{tc.clima[largada.clima].descricao}</p>
          <p className={styles.legenda}>
            {t.tamanho}: <strong>{tc.tamanhos[tamanho].nome}</strong>
          </p>
          <p className={styles.detalhe}>{tc.tamanhos[tamanho].descricao}</p>
        </div>
      ) : (
        <fieldset className={styles.grupo}>
          <legend className={styles.legenda}>{t.clima}</legend>
          <div className={styles.botoesDaDecisao}>
            {ESCOLHAS_DE_CLIMA.map((clima) => (
              <label
                key={clima}
                className={clima === largada.clima ? styles.opcaoAtiva : styles.opcao}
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
                <span>
                  <strong>{tc.clima[clima].nome}</strong>
                </span>
              </label>
            ))}
          </div>
          <p className={styles.detalhe}>{tc.clima[largada.clima].descricao}</p>
        </fieldset>
      )}

      {aoEscolherTamanho && !soLeitura && (
        <fieldset className={styles.grupo}>
          <legend className={styles.legenda}>{t.tamanho}</legend>
          <div className={styles.botoesDaDecisao}>
            {(Object.keys(TAMANHOS_DA_CORRIDA) as TamanhoDaCorrida[]).map((item) => (
              <label key={item} className={item === tamanho ? styles.opcaoAtiva : styles.opcao}>
                <input
                  type="radio"
                  name={`${id}-tamanho`}
                  checked={item === tamanho}
                  onChange={() => aoEscolherTamanho(item)}
                />
                <span>
                  <strong>{tc.tamanhos[item].nome}</strong>
                  <span className={styles.detalhe}>{tc.tamanhos[item].descricao}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <fieldset className={styles.grupo}>
        <legend className={styles.legenda}>{t.pneus}</legend>
        <div className={styles.opcoes}>
          {COMPOSTOS_DA_CORRIDA.map((composto) => (
            <label
              key={composto}
              className={composto === largada.pneu ? styles.opcaoAtiva : styles.opcao}
            >
              <input
                type="radio"
                name={`${id}-pneus`}
                checked={composto === largada.pneu}
                onChange={() => aoEscolherLargada({ ...largada, pneu: composto })}
              />
              <span
                className={styles.bolinhaDoPneu}
                style={{ borderColor: COR_DO_PNEU[composto], marginTop: 5 }}
                aria-hidden="true"
              />
              <span>
                <strong>{tc.pneus[composto].nome}</strong>
                <span className={styles.detalhe}>{tc.pneus[composto].descricao}</span>
              </span>
            </label>
          ))}
        </div>
        <p className={styles.detalhe}>{t.pneusDica}</p>
      </fieldset>

      <fieldset className={styles.grupo}>
        <legend className={styles.legenda}>{t.motor}</legend>
        <div className={styles.botoesDaDecisao}>
          {MODOS_DO_MOTOR.map((modo) => (
            <label key={modo} className={modo === largada.motor ? styles.opcaoAtiva : styles.opcao}>
              <input
                type="radio"
                name={`${id}-motor`}
                checked={modo === largada.motor}
                onChange={() => aoEscolherLargada({ ...largada, motor: modo })}
              />
              <span>
                <strong>{tc.motor[modo].nome}</strong>
              </span>
            </label>
          ))}
        </div>
        <p className={styles.detalhe}>{tc.motor[largada.motor].descricao}</p>
      </fieldset>

      {estrategia && aoEscolherEstrategia && (
        <fieldset className={styles.grupo}>
          <legend className={styles.legenda}>{t.acerto}</legend>
          <p className={styles.detalhe}>{t.acertoDica}</p>
          {ajustes.map((ajuste) => (
            <label key={ajuste.id} className={styles.ajuste}>
              <span className={styles.nomeDoAjuste}>
                {ajuste.nome}: <strong>{estrategia.acerto[ajuste.id]}</strong>
              </span>
              <input
                type="range"
                min={1}
                max={5}
                step={1}
                value={estrategia.acerto[ajuste.id]}
                onChange={(evento) =>
                  aoEscolherEstrategia({
                    ...estrategia,
                    acerto: { ...estrategia.acerto, [ajuste.id]: Number(evento.target.value) },
                  })
                }
              />
              <span className={styles.pontasDoAjuste}>
                <span>{ajuste.pontas[0]}</span>
                <span>{ajuste.pontas[1]}</span>
              </span>
            </label>
          ))}
          {efeito && (
            <p className={styles.detalhe} aria-live="polite">
              {t.efeito(
                `${numero(efeito.reta)} km/h`,
                `${numero(efeito.curvas)} s`,
                `${numero(efeito.ganho, false)} s`,
              )}
            </p>
          )}
          {pista && (
            <button
              type="button"
              className={styles.botaoLink}
              onClick={() => {
                const ideal = acertoIdeal(pista);
                aoEscolherEstrategia({
                  ...estrategia,
                  acerto: {
                    asa: Math.round(ideal.asa),
                    altura: Math.round(ideal.altura),
                    suspensao: Math.round(ideal.suspensao),
                  },
                });
              }}
            >
              {t.sugestao}
            </button>
          )}
        </fieldset>
      )}

      {estrategia && aoEscolherEstrategia && (
        <fieldset className={styles.grupo}>
          <legend className={styles.legenda}>{t.plano}</legend>
          <div className={styles.botoesDaDecisao}>
            {[0, 1, 2, 3].map((n) => (
              <label
                key={n}
                className={estrategia.plano.length === n ? styles.opcaoAtiva : styles.opcao}
              >
                <input
                  type="radio"
                  name={`${id}-paradas`}
                  checked={estrategia.plano.length === n}
                  onChange={() =>
                    aoEscolherEstrategia({
                      ...estrategia,
                      plano: voltasDoPlano(n, voltas).map((volta, indice) => ({
                        volta,
                        composto: estrategia.plano[indice]?.composto ?? 'duro',
                      })),
                    })
                  }
                />
                <span>
                  <strong>{t.paradas(n)}</strong>
                </span>
              </label>
            ))}
          </div>
          {estrategia.plano.map((parada, indice) => (
            <div key={indice} className={styles.paradaDoPlano}>
              <label>
                {t.noFimDaVolta}{' '}
                <input
                  type="number"
                  className={styles.campoCurto}
                  min={1}
                  max={voltas - 1}
                  value={Math.min(voltas - 1, Math.max(1, parada.volta))}
                  onChange={(evento) =>
                    aoEscolherEstrategia({
                      ...estrategia,
                      plano: estrategia.plano.map((item, outro) =>
                        outro === indice ? { ...item, volta: Number(evento.target.value) } : item,
                      ),
                    })
                  }
                />
              </label>
              <label>
                {t.pneuDaParada}{' '}
                <select
                  className={styles.lista}
                  value={parada.composto}
                  onChange={(evento) =>
                    aoEscolherEstrategia({
                      ...estrategia,
                      plano: estrategia.plano.map((item, outro) =>
                        outro === indice
                          ? { ...item, composto: evento.target.value as Composto }
                          : item,
                      ),
                    })
                  }
                >
                  {COMPOSTOS_DA_CORRIDA.map((composto) => (
                    <option key={composto} value={composto}>
                      {tc.composto[composto]}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          ))}
          <p className={styles.detalhe}>{t.planoDica}</p>
        </fieldset>
      )}
    </div>
  );
}
