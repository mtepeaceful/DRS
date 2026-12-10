import {
  type CarroMontadoDTO,
  CIRCUITOS_DA_CORRIDA,
  type EstrategiaDTO,
  fichaDoCarro,
  MODOS_DO_MOTOR,
  type Pesos,
  PLANOS_DE_PNEUS,
  type PlanoDePneus,
} from '@drs/contracts';
import { useId } from 'react';
import { Link } from 'react-router';
import { useIdioma, useTextos } from '../../shared/i18n/idioma';
import { ATRIBUTOS_EN } from '../montagem/catalogo.en';
import { ATRIBUTOS, equipePorId } from '../montagem/catalogo';
import { TEXTOS_DA_CORRIDA } from './textos';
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
    voltas: (voltas: number) => `${voltas} voltas.`,
    pneus: 'Pneus',
    motor: 'Modo do motor',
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
    voltas: (voltas: number) => `${voltas} laps.`,
    pneus: 'Tyres',
    motor: 'Engine mode',
  },
};

function maisImportantes(pesos: Pesos, idioma: 'pt' | 'en') {
  return ATRIBUTOS.map(({ id, nome }) => ({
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
  estrategia: EstrategiaDTO;
  aoEscolherEstrategia: (estrategia: EstrategiaDTO) => void;
}

/** O que a pessoa escolhe antes da largada: carro, pista, pneus e modo do motor. */
export function Preparacao({
  vagas,
  vaga,
  aoEscolherVaga,
  circuito,
  aoEscolherCircuito,
  estrategia,
  aoEscolherEstrategia,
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
            {t.voltas(pista.voltas)} {t.conta(maisImportantes(pista.pesos, idioma))}{' '}
            {t.chuva(Math.round(pista.chanceDeChuva * 100))}
          </p>
        )}
      </div>

      <fieldset className={styles.grupo}>
        <legend className={styles.legenda}>{t.pneus}</legend>
        <div className={styles.opcoes}>
          {(Object.keys(PLANOS_DE_PNEUS) as PlanoDePneus[]).map((plano) => (
            <label
              key={plano}
              className={plano === estrategia.pneus ? styles.opcaoAtiva : styles.opcao}
            >
              <input
                type="radio"
                name={`${id}-pneus`}
                checked={plano === estrategia.pneus}
                onChange={() => aoEscolherEstrategia({ ...estrategia, pneus: plano })}
              />
              <span>
                <strong>{tc.pneus[plano].nome}</strong>
                <span className={styles.detalhe}>{tc.pneus[plano].descricao}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className={styles.grupo}>
        <legend className={styles.legenda}>{t.motor}</legend>
        <div className={styles.opcoes}>
          {MODOS_DO_MOTOR.map((modo) => (
            <label
              key={modo}
              className={modo === estrategia.motor ? styles.opcaoAtiva : styles.opcao}
            >
              <input
                type="radio"
                name={`${id}-motor`}
                checked={modo === estrategia.motor}
                onChange={() => aoEscolherEstrategia({ ...estrategia, motor: modo })}
              />
              <span>
                <strong>{tc.motor[modo].nome}</strong>
                <span className={styles.detalhe}>{tc.motor[modo].descricao}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  );
}
