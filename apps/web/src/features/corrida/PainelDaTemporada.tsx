import {
  BONUS_DO_OBJETIVO,
  BONUS_DO_TITULO,
  type CampeaoDaCarreiraDTO,
  type CarreiraDoJogoDTO,
  circuitoDaCorrida,
  type DesafioDaSemanaDTO,
  BONUS_DA_PROMOCAO,
  DIVISOES_DA_CARREIRA,
  type DivisaoDaCarreira,
  GPS_DA_CARREIRA,
  POSICAO_DA_PROMOCAO,
  TENTATIVAS_DA_SEMANA,
} from '@drs/contracts';
import { type ReactNode, useState } from 'react';
import { Link } from 'react-router';
import { useIdioma, useLocale, useTextos } from '../../shared/i18n/idioma';
import botao from '../../shared/ui/botao.module.css';
import { equipePorId } from '../montagem/catalogo';
import { formatarCreditos } from '../montagem/loja';
import { nomeDaDivisao } from '../jornada/textos';
import { caminhoDoPerfil } from '../perfil/caminho';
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
    semCarreira: `Comece no Kart e suba até a F1: cada temporada tem ${GPS_DA_CARREIRA} GPs contra os pilotos da divisão, classificação, pontos da F1 e um rival fixo do seu nível. A cada GP o chefe de equipe passa um objetivo (+${BONUS_DO_OBJETIVO} créditos). Campeão: +${BONUS_DO_TITULO}.`,
    divisoes: 'Divisão',
    bloqueada: 'fechada: suba pela corrida de promoção',
    meta: (meta: number, pontos: number) =>
      `Meta da temporada: ${meta} pontos (você tem ${pontos}). Bateu a meta, ganha a corrida de promoção: pódio nela (top ${POSICAO_DA_PROMOCAO}) sobe você de divisão e paga +${BONUS_DA_PROMOCAO} créditos.`,
    corridaDePromocao: 'Corrida de promoção: termine no pódio para subir!',
    promovido: (divisao: string) => `Promovido! A ${divisao} está liberada.`,
    falhou: 'Desta vez não deu para subir. Comece outra temporada e tente de novo.',
    comecar: 'Começar a carreira com este carro',
    comecando: 'Começando…',
    proximoGp: (gp: number, total: number, pista: string) => `GP ${gp} de ${total}: ${pista}`,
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
    avisoDeRecomeco: 'Escolha a divisão e o carro. A carreira atual só some ao confirmar.',
    manter: 'Voltar para a carreira atual',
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
    semCarreira: `Start in karting and climb to F1: each season has ${GPS_DA_CARREIRA} GPs against that series’ drivers, qualifying, F1 points and a fixed rival at your level. Each GP the team boss sets an objective (+${BONUS_DO_OBJETIVO} credits). Champion: +${BONUS_DO_TITULO}.`,
    divisoes: 'Series',
    bloqueada: 'locked: move up through the promotion race',
    meta: (meta: number, pontos: number) =>
      `Season target: ${meta} points (you have ${pontos}). Hit it and you get the promotion race: a podium there (top ${POSICAO_DA_PROMOCAO}) moves you up and pays +${BONUS_DA_PROMOCAO} credits.`,
    corridaDePromocao: 'Promotion race: finish on the podium to move up!',
    promovido: (divisao: string) => `Promoted! ${divisao} is unlocked.`,
    falhou: 'Not this time. Start another season and try again.',
    comecar: 'Start the career with this car',
    comecando: 'Starting…',
    proximoGp: (gp: number, total: number, pista: string) => `GP ${gp} of ${total}: ${pista}`,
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
    avisoDeRecomeco:
      'Pick the division and the car. The current career is only deleted on confirm.',
    manter: 'Back to the current career',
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
  /** A divisão mais alta liberada (null enquanto a jornada carrega). */
  liberada: DivisaoDaCarreira | null;
  /** God mode: todas abertas. */
  todasAbertas?: boolean;
  /** Com que carro a temporada começa, para quem tem mais de um. */
  escolhaDoCarro?: ReactNode;
  /** Na tela do começo por cima de uma carreira em andamento. */
  recomecando: boolean;
  aoRecomecar: (recomecando: boolean) => void;
  aoComecar: (recomecar: boolean, divisao: DivisaoDaCarreira) => void;
}

/** Os botões de divisão: as liberadas para escolher, as outras com cadeado. */
function EscolhaDaDivisao({
  liberada,
  escolhida,
  todasAbertas,
  aoEscolher,
}: {
  liberada: DivisaoDaCarreira;
  escolhida: DivisaoDaCarreira;
  todasAbertas: boolean;
  aoEscolher: (divisao: DivisaoDaCarreira) => void;
}) {
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();
  const ate = DIVISOES_DA_CARREIRA.indexOf(liberada);
  return (
    <div className={styles.grupo} role="group" aria-label={t.divisoes}>
      <p className={styles.legenda}>{t.divisoes}</p>
      <div className={styles.modos}>
        {DIVISOES_DA_CARREIRA.map((divisao, indice) => {
          const aberta = todasAbertas || indice <= ate;
          return (
            <button
              key={divisao}
              type="button"
              className={divisao === escolhida ? styles.modoAtivo : styles.modo}
              aria-pressed={divisao === escolhida}
              disabled={!aberta}
              title={aberta ? undefined : t.bloqueada}
              onClick={() => aoEscolher(divisao)}
            >
              {aberta ? '' : '🔒 '}
              {nomeDaDivisao(divisao, idioma)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** O modo carreira: o calendário, o campeonato, o rival e os campeões. */
export function PainelDaCarreira({
  carreira,
  campeoes,
  conectado,
  podeComecar,
  comecando,
  liberada,
  todasAbertas = false,
  escolhaDoCarro = null,
  recomecando,
  aoRecomecar,
  aoComecar,
}: PropsDaCarreira) {
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();
  const [escolhida, setEscolhida] = useState<DivisaoDaCarreira | null>(null);
  const emAndamento = carreira && !carreira.terminada ? carreira : null;
  const ativa = recomecando ? null : emAndamento;
  const divisao = escolhida ?? emAndamento?.divisao ?? liberada ?? 'kart';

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
        {carreira?.terminada && carreira.promocao === 'promovido' && liberada && (
          <p className={styles.chegadaSua}>🏆 {t.promovido(nomeDaDivisao(liberada, idioma))}</p>
        )}
        {carreira?.terminada && carreira.promocao === 'falhou' && (
          <p className={styles.detalhe}>{t.falhou}</p>
        )}
        <p className={styles.detalhe}>{recomecando ? t.avisoDeRecomeco : t.semCarreira}</p>
        {liberada && (
          <EscolhaDaDivisao
            liberada={liberada}
            escolhida={divisao}
            todasAbertas={todasAbertas}
            aoEscolher={setEscolhida}
          />
        )}
        {escolhaDoCarro}
        <div className={styles.acoes}>
          <button
            type="button"
            className={botao.primario}
            disabled={!podeComecar || comecando || !liberada}
            onClick={() => aoComecar(recomecando, divisao)}
          >
            {comecando ? t.comecando : recomecando ? t.confirmar : carreira ? t.nova : t.comecar}
          </button>
          {recomecando && (
            <button type="button" className={styles.botaoLink} onClick={() => aoRecomecar(false)}>
              {t.manter}
            </button>
          )}
        </div>
        {listaDeCampeoes}
      </div>
    );
  }

  const equipeDoRival = equipePorId(ativa.rival.equipe)?.nome ?? ativa.rival.equipe;
  return (
    <div className={styles.grupo}>
      <p className={styles.legenda}>
        {nomeDaDivisao(ativa.divisao, idioma)} ·{' '}
        {t.proximoGp(
          ativa.gp + 1,
          ativa.calendario.length,
          nomeDaPista(ativa.calendario[ativa.gp] ?? ''),
        )}
      </p>
      {ativa.promocao === 'pendente' && (
        <p className={styles.chegadaSua}>🏁 {t.corridaDePromocao}</p>
      )}
      {ativa.divisao !== 'f1' && ativa.promocao === 'nenhuma' && (
        <p className={styles.detalhe}>
          {t.meta(ativa.metaDePontos, ativa.campeonato.find((linha) => linha.voce)?.pontos ?? 0)}
        </p>
      )}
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
        <button type="button" className={styles.botaoLink} onClick={() => aoRecomecar(true)}>
          {t.recomecar}
        </button>
      </div>
      {listaDeCampeoes}
    </div>
  );
}
