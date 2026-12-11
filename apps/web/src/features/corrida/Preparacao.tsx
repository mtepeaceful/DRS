import {
  ATRIBUTOS_DE_RITMO,
  type CarroMontadoDTO,
  CIRCUITOS_DA_CORRIDA,
  COMPOSTOS_DA_CORRIDA,
  type Composto,
  ESCOLHAS_DE_CLIMA,
  type EscolhaDeClima,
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
  aoEscolherCircuito?: (circuito: string) => void;
  /** Sem ele, a duração vem escolhida (no desafio de amigo) e não aparece. */
  aoEscolherTamanho?: (tamanho: TamanhoDaCorrida) => void;
  tamanho: TamanhoDaCorrida;
  largada: Largada;
  aoEscolherLargada: (largada: Largada) => void;
  /**
   * Na sala ao vivo, quem não criou só vê o clima e a duração (escolhidos por
   * quem criou), sem poder mudar.
   */
  soLeitura?: boolean;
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
}: Props) {
  const t = useTextos(TEXTOS);
  const tc = useTextos(TEXTOS_DA_CORRIDA);
  const idioma = useIdioma();
  const id = useId();
  const pista = CIRCUITOS_DA_CORRIDA.find((item) => item.id === circuito);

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

      {soLeitura ? (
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
    </div>
  );
}
