import {
  BONUS_DO_OBJETIVO,
  BONUS_DO_TITULO,
  type CampeaoDaCarreiraDTO,
  type CarreiraDoJogoDTO,
  circuitoDaCorrida,
  type DesafioDaSemanaDTO,
  GPS_DA_CARREIRA,
  TENTATIVAS_DA_SEMANA,
} from '@drs/contracts';
import { useState } from 'react';
import { Link } from 'react-router';
import { useIdioma, useLocale, useTextos } from '../../shared/i18n/idioma';
import botao from '../../shared/ui/botao.module.css';
import { equipePorId } from '../montagem/catalogo';
import { formatarCreditos } from '../montagem/loja';
import { caminhoDoPerfil } from '../perfil/api';
import { objetivoNoTexto, TEXTOS_DA_CORRIDA } from './textos';
import styles from './Corrida.module.css';

const TEXTOS = {
  pt: {
    pista: (pista: string, clima: string, voltas: number) =>
      `${pista} · ${clima} · ${voltas} voltas, igual para todo mundo.`,
    termina: (data: string) => `Fecha ${data}.`,
    tentativas: (usadas: number) => `Tentativas: ${usadas} de ${TENTATIVAS_DA_SEMANA}.`,
    melhor: (posicao: number, diferenca: string) =>
      `Sua melhor: ${posicao}º, ${diferenca} do vencedor.`,
    premios: (premios: string) =>
      `Na segunda, os 3 primeiros do ranking ganham ${premios}. Vale a melhor das 3 tentativas.`,
    ranking: 'Ranking da semana',
    posicao: 'Pos.',
    piloto: 'Piloto',
    chegada: 'Chegada',
    carro: 'Carro',
    vazio: 'Ninguém correu ainda. Seja o primeiro!',
    anterior: 'Vencedores da semana passada',
    precisaConta: 'Entre na sua conta para correr o desafio da semana.',
    entrar: 'Entrar',
    // Carreira
    semCarreira: `Uma temporada de ${GPS_DA_CARREIRA} GPs com o carro da vaga escolhida: classificação, pontos da F1 e um rival fixo do seu nível. A cada GP o chefe de equipe passa um objetivo (+${BONUS_DO_OBJETIVO} créditos). Campeão: +${BONUS_DO_TITULO}.`,
    comecar: 'Começar a carreira com este carro',
    comecando: 'Começando…',
    proximoGp: (gp: number, pista: string) => `GP ${gp} de ${GPS_DA_CARREIRA}: ${pista}`,
    rival: (nome: string, equipe: string) => `Seu rival: ${nome} (${equipe}).`,
    carroDaCarreira: (carro: string, vaga: number) => `Com ${carro} (vaga ${vaga}).`,
    calendario: 'Calendário',
    gp: 'GP',
    resultado: 'Você',
    objetivo: 'Objetivo',
    cumpriu: 'cumprido',
    naoCumpriu: 'não cumprido',
    campeonato: 'Campeonato',
    construtores: 'Construtores',
    suaEquipe: 'sua equipe',
    travado:
      'O carro fica travado na carreira: as peças e a pintura são as do dia em que você começou.',
    pontos: 'Pontos',
    voce: 'você',
    rivalMarca: 'rival',
    terminada: (posicao: number) => `Carreira encerrada: você terminou em ${posicao}º.`,
    nova: 'Começar uma carreira nova',
    recomecar: 'Recomeçar a carreira',
    confirmar: 'Confirmar: apagar esta carreira e começar outra',
    campeoes: 'Campeões das carreiras',
    vitorias: (n: number) => `${n} ${n === 1 ? 'vitória' : 'vitórias'}`,
  },
  en: {
    pista: (pista: string, clima: string, voltas: number) =>
      `${pista} · ${clima} · ${voltas} laps, the same for everyone.`,
    termina: (data: string) => `Closes ${data}.`,
    tentativas: (usadas: number) => `Tries: ${usadas} of ${TENTATIVAS_DA_SEMANA}.`,
    melhor: (posicao: number, diferenca: string) =>
      `Your best: P${posicao}, ${diferenca} behind the winner.`,
    premios: (premios: string) =>
      `On Monday, the top 3 of the ranking get ${premios}. Your best of the 3 tries counts.`,
    ranking: 'Weekly ranking',
    posicao: 'Pos.',
    piloto: 'Driver',
    chegada: 'Finish',
    carro: 'Car',
    vazio: 'Nobody has raced yet. Be the first!',
    anterior: 'Last week’s winners',
    precisaConta: 'Sign in to race the weekly challenge.',
    entrar: 'Sign in',
    semCarreira: `A ${GPS_DA_CARREIRA}-GP season with the car in the chosen slot: qualifying, F1 points and a fixed rival at your level. Each GP the team boss sets an objective (+${BONUS_DO_OBJETIVO} credits). Champion: +${BONUS_DO_TITULO}.`,
    comecar: 'Start the career with this car',
    comecando: 'Starting…',
    proximoGp: (gp: number, pista: string) => `GP ${gp} of ${GPS_DA_CARREIRA}: ${pista}`,
    rival: (nome: string, equipe: string) => `Your rival: ${nome} (${equipe}).`,
    carroDaCarreira: (carro: string, vaga: number) => `With ${carro} (slot ${vaga}).`,
    calendario: 'Calendar',
    gp: 'GP',
    resultado: 'You',
    objetivo: 'Objective',
    cumpriu: 'met',
    naoCumpriu: 'missed',
    campeonato: 'Championship',
    construtores: 'Constructors',
    suaEquipe: 'your team',
    travado:
      'The car is locked for the career: parts and livery are the ones from the day you started.',
    pontos: 'Points',
    voce: 'you',
    rivalMarca: 'rival',
    terminada: (posicao: number) => `Career over: you finished P${posicao}.`,
    nova: 'Start a new career',
    recomecar: 'Start the career over',
    confirmar: 'Confirm: delete this career and start another',
    campeoes: 'Career champions',
    vitorias: (n: number) => `${n} ${n === 1 ? 'win' : 'wins'}`,
  },
};

function nomeDaPista(id: string) {
  return circuitoDaCorrida(id)?.nome ?? id;
}

/** O desafio da semana: a pista e o clima de todo mundo, as suas tentativas e o ranking. */
export function PainelDaSemana({
  semana,
  conectado,
}: {
  semana: DesafioDaSemanaDTO | undefined;
  conectado: boolean;
}) {
  const t = useTextos(TEXTOS);
  const tc = useTextos(TEXTOS_DA_CORRIDA);
  const locale = useLocale();
  const segundos = (valor: number) =>
    `${valor.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} s`;

  if (!conectado) {
    return (
      <p className={styles.detalhe}>
        {t.precisaConta}{' '}
        <Link to="/entrar?voltar=/corrida?modo=semana" className={styles.link}>
          {t.entrar} →
        </Link>
      </p>
    );
  }
  if (!semana) return null;

  return (
    <div className={styles.grupo}>
      <p className={styles.legenda}>
        {t.pista(nomeDaPista(semana.circuito), tc.clima[semana.clima].nome, semana.voltas)}
      </p>
      <p className={styles.detalhe}>
        {t.tentativas(semana.tentativas.usadas)}{' '}
        {semana.tentativas.melhor &&
          t.melhor(
            semana.tentativas.melhor.posicao,
            segundos(semana.tentativas.melhor.diferenca),
          )}{' '}
        {t.termina(
          new Date(semana.terminaEm).toLocaleString(locale, {
            weekday: 'long',
            hour: '2-digit',
            minute: '2-digit',
          }),
        )}
      </p>
      <p className={styles.detalhe}>
        {t.premios(semana.premios.map((premio) => formatarCreditos(premio, locale)).join(' / '))}
      </p>
      <p className={styles.legenda}>{t.ranking}</p>
      {semana.ranking.length === 0 ? (
        <p className={styles.detalhe}>{t.vazio}</p>
      ) : (
        <div className={styles.tabelaComRolagem}>
          <table className={styles.tabela}>
            <thead>
              <tr>
                <th scope="col">{t.posicao}</th>
                <th scope="col">{t.piloto}</th>
                <th scope="col">{t.chegada}</th>
                <th scope="col">{t.carro}</th>
              </tr>
            </thead>
            <tbody>
              {semana.ranking.map((linha, indice) => (
                <tr key={linha.apelido} className={linha.voce ? styles.chegadaSua : undefined}>
                  <td>{indice + 1}</td>
                  <th scope="row">
                    <Link to={caminhoDoPerfil(linha.apelido)} className={styles.link}>
                      @{linha.apelido}
                    </Link>
                  </th>
                  <td>
                    {linha.posicao}º{linha.diferenca > 0 ? ` · +${segundos(linha.diferenca)}` : ''}
                  </td>
                  <td>{linha.carro}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {semana.anterior && semana.anterior.vencedores.length > 0 && (
        <>
          <p className={styles.legenda}>{t.anterior}</p>
          <ol className={styles.chegadaDaSala}>
            {semana.anterior.vencedores.map((linha) => (
              <li key={linha.apelido} className={linha.voce ? styles.chegadaSua : undefined}>
                <strong>@{linha.apelido}</strong> · {linha.carro}
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  );
}

interface PropsDaCarreira {
  carreira: CarreiraDoJogoDTO | null | undefined;
  campeoes: readonly CampeaoDaCarreiraDTO[];
  conectado: boolean;
  podeComecar: boolean;
  comecando: boolean;
  aoComecar: (recomecar: boolean) => void;
}

/** O modo carreira: o calendário, o campeonato, o rival e os campeões. */
export function PainelDaCarreira({
  carreira,
  campeoes,
  conectado,
  podeComecar,
  comecando,
  aoComecar,
}: PropsDaCarreira) {
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();
  const [confirmando, setConfirmando] = useState(false);
  const ativa = carreira && !carreira.terminada ? carreira : null;

  const listaDeCampeoes = campeoes.length > 0 && (
    <>
      <p className={styles.legenda}>{t.campeoes}</p>
      <ol className={styles.chegadaDaSala}>
        {campeoes.slice(0, 10).map((campeao) => (
          <li key={`${campeao.apelido}-${campeao.terminadaEm}`}>
            <strong>@{campeao.apelido}</strong> · {campeao.carro} · {campeao.pontos}{' '}
            {t.pontos.toLowerCase()} · {t.vitorias(campeao.vitorias)}
          </li>
        ))}
      </ol>
    </>
  );

  if (!conectado) {
    return (
      <div className={styles.grupo}>
        <p className={styles.detalhe}>
          {t.semCarreira}{' '}
          <Link to="/entrar?voltar=/corrida?modo=carreira" className={styles.link}>
            {t.entrar} →
          </Link>
        </p>
        {listaDeCampeoes}
      </div>
    );
  }
  if (carreira === undefined) return null;

  if (!ativa) {
    return (
      <div className={styles.grupo}>
        {carreira?.terminada && carreira.posicaoFinal !== null && (
          <p className={styles.legenda}>{t.terminada(carreira.posicaoFinal)}</p>
        )}
        <p className={styles.detalhe}>{t.semCarreira}</p>
        <div className={styles.acoes}>
          <button
            type="button"
            className={botao.primario}
            disabled={!podeComecar || comecando}
            onClick={() => aoComecar(false)}
          >
            {comecando ? t.comecando : carreira ? t.nova : t.comecar}
          </button>
        </div>
        {listaDeCampeoes}
      </div>
    );
  }

  const equipeDoRival = equipePorId(ativa.rival.equipe)?.nome ?? ativa.rival.equipe;
  return (
    <div className={styles.grupo}>
      <p className={styles.legenda}>
        {t.proximoGp(ativa.gp + 1, nomeDaPista(ativa.calendario[ativa.gp] ?? ''))}
      </p>
      <p className={styles.detalhe}>
        {t.carroDaCarreira(ativa.carro, ativa.vaga + 1)} {t.rival(ativa.rival.nome, equipeDoRival)}
      </p>
      {ativa.carroTravado && <p className={styles.detalhe}>🔒 {t.travado}</p>}

      <p className={styles.legenda}>{t.calendario}</p>
      <div className={styles.tabelaComRolagem}>
        <table className={styles.tabela}>
          <thead>
            <tr>
              <th scope="col">{t.gp}</th>
              <th scope="col">{t.resultado}</th>
              <th scope="col">{t.objetivo}</th>
            </tr>
          </thead>
          <tbody>
            {ativa.calendario.map((pista, indice) => {
              const resultado = ativa.resultados[indice];
              return (
                <tr
                  key={`${pista}-${indice}`}
                  className={indice === ativa.gp ? styles.chegadaSua : undefined}
                >
                  <th scope="row">
                    {indice + 1}. {nomeDaPista(pista)}
                  </th>
                  <td>
                    {resultado
                      ? `${resultado.posicao}º · +${resultado.pontos} (${t.rivalMarca} ${resultado.posicaoDoRival}º)`
                      : '—'}
                  </td>
                  <td>
                    {resultado
                      ? `${objetivoNoTexto(resultado.objetivo, ativa.rival.nome, idioma)} ${
                          resultado.cumpriu ? `✓ ${t.cumpriu}` : `✗ ${t.naoCumpriu}`
                        }`
                      : '—'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {ativa.campeonato.length > 0 && (
        <>
          <p className={styles.legenda}>{t.campeonato}</p>
          <ol className={styles.chegadaDaSala}>
            {ativa.campeonato.slice(0, 10).map((linha) => (
              <li
                key={linha.id}
                className={linha.voce || linha.rival ? styles.chegadaSua : undefined}
              >
                <strong>{linha.nome}</strong> · {linha.pontos} {t.pontos.toLowerCase()}
                {linha.voce && ` (${t.voce})`}
                {linha.rival && ` (${t.rivalMarca})`}
              </li>
            ))}
          </ol>
        </>
      )}

      {ativa.construtores.some((linha) => linha.pontos > 0) && (
        <>
          <p className={styles.legenda}>{t.construtores}</p>
          <ol className={styles.chegadaDaSala}>
            {ativa.construtores.slice(0, 11).map((linha) => (
              <li key={linha.equipe} className={linha.sua ? styles.chegadaSua : undefined}>
                <strong>{equipePorId(linha.equipe)?.nome ?? linha.equipe}</strong> · {linha.pontos}{' '}
                {t.pontos.toLowerCase()}
                {linha.sua && ` (${t.suaEquipe})`}
              </li>
            ))}
          </ol>
        </>
      )}

      <div className={styles.acoes}>
        {confirmando ? (
          <button
            type="button"
            className={botao.secundario}
            disabled={comecando || !podeComecar}
            onClick={() => {
              setConfirmando(false);
              aoComecar(true);
            }}
          >
            {t.confirmar}
          </button>
        ) : (
          <button type="button" className={styles.botaoLink} onClick={() => setConfirmando(true)}>
            {t.recomecar}
          </button>
        )}
      </div>
      {listaDeCampeoes}
    </div>
  );
}
