import {
  type DecisaoDaClassificacao,
  EFEITOS_DA_CLASSIFICACAO,
  JOGOS_DA_CLASSIFICACAO,
  type PreviaDaChance,
  TEMPO_PARA_DECIDIR,
} from '@drs/contracts';
import { useEffect, useRef } from 'react';
import { useLocale, useTextos } from '../../../shared/i18n/idioma';
import styles from './TelaDaCorrida.module.css';

const TEXTOS = {
  pt: {
    grupo: 'A sua saída',
    primeira: 'Hora de sair',
    segunda: 'Tentar de novo?',
    saidaObrigatoria: 'Você ainda não tem tempo: precisa sair',
    novo: 'Sair com pneu novo',
    novoDica: (jogos: number) =>
      jogos === 0 ? 'Acabou' : jogos === 1 ? 'Gasta o último jogo' : `Restam ${jogos} jogos`,
    usado: 'Sair com pneu usado',
    usadoDica: (s: string) => `Não gasta jogo, ${s} na volta`,
    ficar: 'Ficar nos boxes',
    esperar: 'Esperar a 2ª chance',
    ficarDica: 'Guarda o tempo e o pneu',
    esperarDica: (s: string) => `Pista ${s} mais rápida, mas você só tem uma volta`,
    risco: (p: string) => `Chuva ou bandeira vermelha na 2ª chance: ${p}`,
    jogos: (n: number) => `Pneu novo: ${n} de ${JOGOS_DA_CLASSIFICACAO} jogos`,
    jogosDica: 'O que sobrar vale no 1º pneu da corrida.',
    vacuo: 'Vácuo na reta',
    sozinho: 'Sozinho',
    atrasDe: (nome: string) => `Atrás de ${nome}`,
    vacuoDica: (s: string) => `${s} na volta, mas se o da frente errar você perde a volta junto.`,
    rival: 'Rival do dia',
    planoDoRival: (sair: boolean, novo: boolean) =>
      sair ? `vai sair com pneu ${novo ? 'novo' : 'usado'}` : 'vai ficar nos boxes',
    bonus: (creditos: number) => `Largue na frente: +${creditos} créditos`,
    segundos: (n: number) => `${n} ${n === 1 ? 'segundo' : 'segundos'}`,
    pausado: 'Tempo pausado',
    pausar: 'Pausar o tempo',
    continuar: 'Continuar',
    pronto: 'Pronto',
    semEscolher: 'Sem escolher, a equipe decide.',
    automatica: 'Volta automática',
  },
  en: {
    grupo: 'Your run',
    primeira: 'When to go out',
    segunda: 'Try again?',
    saidaObrigatoria: 'You have no time yet: you must go out',
    novo: 'Go out on new tyres',
    novoDica: (jogos: number) =>
      jogos === 0 ? 'None left' : jogos === 1 ? 'Uses your last set' : `${jogos} sets left`,
    usado: 'Go out on used tyres',
    usadoDica: (s: string) => `Uses no set, ${s} on the lap`,
    ficar: 'Stay in the pits',
    esperar: 'Wait for the 2nd run',
    ficarDica: 'Keeps your time and tyres',
    esperarDica: (s: string) => `Track ${s} faster, but you only get one lap`,
    risco: (p: string) => `Rain or red flag in the 2nd run: ${p}`,
    jogos: (n: number) => `New tyres: ${n} of ${JOGOS_DA_CLASSIFICACAO} sets`,
    jogosDica: 'What you save helps your first race tyre.',
    vacuo: 'Slipstream on the straight',
    sozinho: 'Alone',
    atrasDe: (nome: string) => `Behind ${nome}`,
    vacuoDica: (s: string) =>
      `${s} on the lap, but if the car ahead makes a mistake you lose the lap too.`,
    rival: 'Rival of the day',
    planoDoRival: (sair: boolean, novo: boolean) =>
      sair ? `goes out on ${novo ? 'new' : 'used'} tyres` : 'stays in the pits',
    bonus: (creditos: number) => `Start ahead: +${creditos} credits`,
    segundos: (n: number) => `${n} ${n === 1 ? 'second' : 'seconds'}`,
    pausado: 'Timer paused',
    pausar: 'Pause the timer',
    continuar: 'Resume',
    pronto: 'Ready',
    semEscolher: 'If you do not choose, the team decides.',
    automatica: 'Automatic lap',
  },
};

/** Nas pistas de curva o vácuo não rende nada: nem aparece (s). */
const VACUO_QUE_VALE = 0.05;

interface Props {
  previa: PreviaDaChance;
  escolha: DecisaoDaClassificacao;
  aoEscolher: (escolha: DecisaoDaClassificacao) => void;
  aoConfirmar: () => void;
  nome: (indice?: number) => string;
  restante: number;
  pausado: boolean;
  /** Na sala o tempo não para (undefined). */
  aoPausar?: (() => void) | undefined;
  /** O vácuo e o rival só aparecem depois das primeiras classificações. */
  completa: boolean;
  automatica: boolean;
  aoTrocarAutomatica: (automatica: boolean) => void;
}

/** A escolha antes de cada chance: sair (com que pneu) ou ficar, e em quem colar. */
export function EscolhaDaChance({
  previa,
  escolha,
  aoEscolher,
  aoConfirmar,
  nome,
  restante,
  pausado,
  aoPausar,
  completa,
  automatica,
  aoTrocarAutomatica,
}: Props) {
  const t = useTextos(TEXTOS);
  const locale = useLocale();
  const pronto = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    pronto.current?.focus({ preventScroll: true });
  }, []);

  const segunda = previa.passo % 2 === 1;
  const numero = (valor: number) =>
    `${Math.abs(valor).toLocaleString(locale, { maximumFractionDigits: 2 })} s`;
  const { jogos, temUsado, podeFicar, risco, vacuo, rival } = previa;
  const opcoes = [
    {
      chave: 'novo',
      ativa: escolha.sair && escolha.pneu === 'novo',
      mostra: true,
      travada: jogos === 0,
      titulo: t.novo,
      dica: t.novoDica(jogos),
      decisao: { sair: true, pneu: 'novo', vacuo: escolha.vacuo } as const,
    },
    {
      chave: 'usado',
      ativa: escolha.sair && escolha.pneu === 'usado',
      mostra: temUsado,
      travada: false,
      titulo: t.usado,
      dica: t.usadoDica(`+${numero(EFEITOS_DA_CLASSIFICACAO.usado)}`),
      decisao: { sair: true, pneu: 'usado', vacuo: escolha.vacuo } as const,
    },
    {
      chave: 'ficar',
      ativa: !escolha.sair,
      mostra: podeFicar,
      travada: false,
      titulo: segunda ? t.ficar : t.esperar,
      dica: segunda ? t.ficarDica : t.esperarDica(numero(EFEITOS_DA_CLASSIFICACAO.borracha)),
      decisao: { sair: false, pneu: 'usado', vacuo: null } as const,
    },
  ];
  const nivelDoRisco = risco >= 0.35 ? 'alto' : risco >= 0.2 ? 'medio' : 'baixo';

  return (
    <>
      <div className={styles.prazo} role="timer" aria-live="off">
        <strong>{pausado ? '‖' : restante}</strong>
        <span>{pausado ? t.pausado : t.segundos(restante)}</span>
        <span className={styles.barraDoPrazo} aria-hidden="true">
          <span style={{ width: `${(restante / TEMPO_PARA_DECIDIR) * 100}%` }} />
        </span>
        {aoPausar && (
          <button type="button" className={styles.botaoLink} onClick={aoPausar}>
            {pausado ? t.continuar : t.pausar}
          </button>
        )}
      </div>

      <div className={styles.escolhasDaChance}>
        <fieldset className={styles.grupoDaEscolha}>
          <legend>{segunda ? (podeFicar ? t.segunda : t.saidaObrigatoria) : t.primeira}</legend>
          <div className={styles.saidas}>
            {opcoes
              .filter((opcao) => opcao.mostra)
              .map((opcao) => (
                <button
                  key={opcao.chave}
                  type="button"
                  aria-pressed={opcao.ativa}
                  disabled={opcao.travada}
                  className={styles.saida}
                  onClick={() => aoEscolher(opcao.decisao)}
                >
                  <strong>{opcao.titulo}</strong>
                  <span>{opcao.dica}</span>
                </button>
              ))}
          </div>
          <p>
            <span className={styles.risco} data-nivel={nivelDoRisco}>
              {t.risco(risco.toLocaleString(locale, { style: 'percent' }))}
            </span>
          </p>
        </fieldset>
        {completa && escolha.sair && vacuo.ganho >= VACUO_QUE_VALE && vacuo.carros.length > 0 && (
          <fieldset className={styles.grupoDaEscolha}>
            <legend>{t.vacuo}</legend>
            <div className={styles.segmentado}>
              {[null, ...vacuo.carros.slice(0, 2)].map((carro) => (
                <button
                  key={carro ?? 'sozinho'}
                  type="button"
                  aria-pressed={escolha.vacuo === carro}
                  className={escolha.vacuo === carro ? styles.segmentoAtivo : styles.segmento}
                  onClick={() => aoEscolher({ ...escolha, vacuo: carro })}
                >
                  {carro === null ? t.sozinho : t.atrasDe(nome(carro))}
                </button>
              ))}
            </div>
            <p>{t.vacuoDica(`−${numero(vacuo.ganho)}`)}</p>
          </fieldset>
        )}
      </div>

      <div className={styles.oQueVoceTem}>
        <p title={t.jogosDica}>
          <span className={styles.jogosDePneu} role="img" aria-label={t.jogos(jogos)}>
            {Array.from({ length: JOGOS_DA_CLASSIFICACAO }, (_, indice) => (
              <span key={indice} data-gasto={indice >= jogos ? 'sim' : 'nao'} />
            ))}
          </span>
          <span>{t.jogosDica}</span>
        </p>
        {completa && rival && (
          <p>
            <strong>
              {t.rival}: {nome(rival.carro)}
            </strong>{' '}
            <span>{t.planoDoRival(rival.sair, rival.pneu === 'novo')}</span>
            {rival.bonus > 0 && <em className={styles.ganho}> {t.bonus(rival.bonus)}</em>}
          </p>
        )}
      </div>

      <div className={styles.pronto}>
        <button ref={pronto} type="button" className={styles.botaoPronto} onClick={aoConfirmar}>
          {t.pronto}
        </button>
        <p>{t.semEscolher}</p>
        <label className={styles.voltaAutomatica}>
          <input
            type="checkbox"
            checked={automatica}
            onChange={(evento) => aoTrocarAutomatica(evento.target.checked)}
          />
          {t.automatica}
        </label>
      </div>
    </>
  );
}
