import type { FimDaCorridaDTO } from '@drs/contracts';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { useIdioma, useLocale, useTextos } from '../../shared/i18n/idioma';
import botao from '../../shared/ui/botao.module.css';
import { nomeDaDivisao } from '../jornada/textos';
import { formatarCreditos } from '../montagem/loja';
import { BauDaCorrida, RodagemNoFim } from '../oficina/OficinaNoFim';
import { useChegada } from './ao-vivo/chegada';
import { ContarAte } from './ContarAte';
import { ParaReceber } from '../premios/ParaReceber';
import { Recompensas } from './Recompensas';
import { SubiuDeLiga } from './SubiuDeLiga';
import styles from './Corrida.module.css';

const TEXTOS = {
  pt: {
    venceu: 'Você venceu!',
    podio: 'Pódio!',
    top10: 'Top 10!',
    ganhouPosicoes: (n: number) => `+${n} ${n === 1 ? 'posição' : 'posições'}!`,
    completa: 'Corrida completa!',
    naFrenteDe: (nome: string) => `Na frente de ${nome}!`,
    criarConta: 'Criar conta e abrir 3 baús',
    semConta: 'Com uma conta, esta corrida já valeria créditos e um baú.',
    venceuRival: (apelido: string) => `Você chegou na frente de @${apelido}!`,
    perdeuRival: (apelido: string) => `@${apelido} chegou na sua frente.`,
    venceuPiloto: (nome: string) => `Você chegou na frente de ${nome}!`,
    perdeuPiloto: (nome: string) => `${nome} chegou na sua frente.`,
    contraPiloto: 'Ninguém da sua liga por perto: contra o computador, vale metade dos pontos.',
    abandono: 'Seu carro não terminou.',
    posicao: (posicao: number, total: number) => `Você terminou em ${posicao}º de ${total}.`,
    ganhou: (creditos: string) => `+${creditos}`,
    saldo: (creditos: string) => `Saldo: ${creditos}`,
    pontos: (pontos: number) => `${pontos >= 0 ? '+' : ''}${pontos} pontos no ranking`,
    placar: (voce: number, outro: number, apelido: string) =>
      `Placar dos desafios: você ${voce} × ${outro} @${apelido}`,
    semPremio:
      'Os desafios que pagam créditos com essa dupla já acabaram hoje. O placar continua valendo.',
    venceuSala: 'Você chegou na frente de todo mundo da sala!',
    perdeuSala: (apelido: string) => `@${apelido} venceu a sala.`,
    chegadaDaSala: 'Chegada da sala',
    noGrid: (posicao: number) => `${posicao}º no grid`,
    voce: 'você',
    tentativa: (tentativa: number, restantes: number) =>
      `Tentativa ${tentativa} da semana · ${restantes === 0 ? 'acabaram as tentativas' : `faltam ${restantes}`}.`,
    testeDaSemana: 'Corrida de teste do god mode: não entrou no ranking.',
    melhorDaSemana: (posicao: number, ranking: number) =>
      `Sua melhor: ${posicao}º na corrida · ${ranking}º no ranking da semana.`,
    gp: (gp: number, pontos: number) => `GP ${gp}: +${pontos} pontos no campeonato.`,
    objetivo: (cumpriu: boolean): string =>
      cumpriu ? 'Objetivo do chefe cumprido!' : 'Objetivo do chefe não cumprido.',
    campeonato: (posicao: number, pontos: number) =>
      `No campeonato: ${posicao}º com ${pontos} pontos.`,
    equipe: (posicao: number) => `Sua equipe nos construtores: ${posicao}º.`,
    campeao: 'Você é campeão da carreira!',
    fimDaCarreira: (posicao: number) => `Carreira encerrada em ${posicao}º.`,
    promocaoGanha: 'Meta batida: o próximo GP é a corrida de promoção!',
    promovido: (divisao: string) => `Promovido para a ${divisao}!`,
    naoSubiu: 'Faltou o pódio (ou a meta de pontos) para subir de divisão.',
    duelo: (venceu: boolean, nome: string, v: number, d: number) =>
      `${venceu ? 'Você venceu' : 'Você perdeu'} o duelo com ${nome}: ${v} × ${d} no mês.`,
    premioDoRival: 'Mês do rival fechado na frente!',
  },
  en: {
    venceu: 'You won!',
    podio: 'Podium!',
    top10: 'Top 10!',
    ganhouPosicoes: (n: number) => `+${n} ${n === 1 ? 'place' : 'places'}!`,
    completa: 'Race complete!',
    naFrenteDe: (nome: string) => `Ahead of ${nome}!`,
    criarConta: 'Create an account and open 3 crates',
    semConta: 'With an account, this race would already earn credits and a crate.',
    venceuRival: (apelido: string) => `You finished ahead of @${apelido}!`,
    perdeuRival: (apelido: string) => `@${apelido} finished ahead of you.`,
    venceuPiloto: (nome: string) => `You finished ahead of ${nome}!`,
    perdeuPiloto: (nome: string) => `${nome} finished ahead of you.`,
    contraPiloto: 'Nobody from your league nearby: against the computer, points are halved.',
    abandono: 'Your car did not finish.',
    posicao: (posicao: number, total: number) => `You finished P${posicao} of ${total}.`,
    ganhou: (creditos: string) => `+${creditos}`,
    saldo: (creditos: string) => `Balance: ${creditos}`,
    pontos: (pontos: number) => `${pontos >= 0 ? '+' : ''}${pontos} ranking points`,
    placar: (voce: number, outro: number, apelido: string) =>
      `Challenge score: you ${voce} × ${outro} @${apelido}`,
    semPremio:
      'The challenges that pay credits for this pair are over for today. The score still counts.',
    venceuSala: 'You finished ahead of everyone in the room!',
    perdeuSala: (apelido: string) => `@${apelido} won the room.`,
    chegadaDaSala: 'Room finish',
    noGrid: (posicao: number) => `P${posicao} overall`,
    voce: 'you',
    tentativa: (tentativa: number, restantes: number) =>
      `Try ${tentativa} of the week · ${restantes === 0 ? 'no tries left' : `${restantes} left`}.`,
    testeDaSemana: 'God mode test run: it did not enter the ranking.',
    melhorDaSemana: (posicao: number, ranking: number) =>
      `Your best: P${posicao} in the race · P${ranking} in the weekly ranking.`,
    gp: (gp: number, pontos: number) => `GP ${gp}: +${pontos} championship points.`,
    objetivo: (cumpriu: boolean): string =>
      cumpriu ? 'Team boss objective met!' : 'Team boss objective missed.',
    campeonato: (posicao: number, pontos: number) =>
      `Championship: P${posicao} with ${pontos} points.`,
    equipe: (posicao: number) => `Your team in the constructors: P${posicao}.`,
    campeao: 'You are the career champion!',
    fimDaCarreira: (posicao: number) => `Career finished in P${posicao}.`,
    promocaoGanha: 'Target hit: the next GP is the promotion race!',
    promovido: (divisao: string) => `Promoted to ${divisao}!`,
    naoSubiu: 'You missed the podium (or the points target) to move up.',
    duelo: (venceu: boolean, nome: string, v: number, d: number) =>
      `${venceu ? 'You won' : 'You lost'} the duel with ${nome}: ${v} × ${d} this month.`,
    premioDoRival: 'Rival month closed ahead!',
  },
};

interface Props {
  fim: FimDaCorridaDTO;
  /** Seu carro abandonou (não tem posição de chegada de verdade). */
  abandonou?: boolean;
  /** Mostra os créditos (só para quem entrou). */
  comPremio: boolean;
  children?: ReactNode;
}

/** O placar do fim da corrida: em que posição você chegou e o que ganhou. */
export function ResultadoFinal({ fim, abandonou = false, comPremio, children }: Props) {
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();
  const locale = useLocale();
  const { venceu, adversario } = fim;
  const sala = fim.sala && fim.sala.length > 2 ? fim.sala : null;
  const chegada = useChegada();
  const ganhou = abandonou ? 0 : (chegada?.ganhou ?? 0);
  const bateu = abandonou ? null : (chegada?.bateu ?? null);
  // A manchete comemora o melhor da corrida, mesmo sem vitória.
  const manchete = abandonou
    ? (chegada?.fim?.titulo ?? t.abandono)
    : fim.posicao === 1
      ? t.venceu
      : fim.posicao <= 3
        ? t.podio
        : fim.posicao <= 10
          ? t.top10
          : ganhou > 0
            ? t.ganhouPosicoes(ganhou)
            : bateu && fim.posicao <= fim.total / 2
              ? t.naFrenteDe(bateu)
              : t.completa;
  const duelo = sala
    ? venceu
      ? t.venceuSala
      : t.perdeuSala(sala[0]?.apelido ?? '')
    : adversario
      ? venceu
        ? t.venceuRival(adversario)
        : t.perdeuRival(adversario)
      : fim.piloto
        ? venceu
          ? t.venceuPiloto(fim.piloto)
          : t.perdeuPiloto(fim.piloto)
        : null;
  const detalhes = [
    abandonou ? null : t.posicao(fim.posicao, fim.total),
    ganhou > 0 && manchete !== t.ganhouPosicoes(ganhou) ? t.ganhouPosicoes(ganhou) : null,
    bateu && manchete !== t.naFrenteDe(bateu) ? t.naFrenteDe(bateu) : null,
  ].filter(Boolean);
  // Um total só, com tudo o que a corrida pagou (missões e contratos ficam para receber).
  const creditos =
    fim.creditosGanhos + (fim.recompensas?.creditos ?? 0) + (fim.jornada?.premioDoRival ?? 0);
  const bom = !abandonou && (venceu || fim.posicao <= 10 || ganhou > 0);

  return (
    <section className={bom ? styles.vitoria : styles.derrota} role="status">
      <p className={styles.manchete}>{manchete}</p>
      {detalhes.length > 0 && (
        <p className={styles.detalhe}>
          {detalhes.map((texto) => (
            <span key={texto}>{texto} </span>
          ))}
        </p>
      )}
      {abandonou && chegada?.fim && (
        <p className={styles.detalhe}>
          <span>{chegada.fim.causa} </span>
          <span>{chegada.fim.dica}</span>
        </p>
      )}
      {chegada?.recado && <p className={styles.detalhe}>{chegada.recado}</p>}
      {duelo && <p className={styles.placar}>{duelo}</p>}
      {comPremio && (
        <p className={styles.premio}>
          {creditos > 0 && (
            <strong>
              <ContarAte
                valor={creditos}
                formatar={(valor) => t.ganhou(formatarCreditos(valor, locale))}
              />
            </strong>
          )}
          <span>{t.saldo(formatarCreditos(fim.creditos, locale))}</span>
          {fim.pontosGanhos !== null && <span>{t.pontos(fim.pontosGanhos)}</span>}
        </p>
      )}
      {comPremio ? (
        fim.oficina && <BauDaCorrida oficina={fim.oficina} />
      ) : (
        <div className={styles.convite}>
          <p>{t.semConta}</p>
          <Link to="/criar-conta" className={botao.dourado}>
            {t.criarConta}
          </Link>
        </div>
      )}
      {comPremio && fim.subiuDeLiga && <SubiuDeLiga {...fim.subiuDeLiga} />}
      {fim.piloto && <p className={styles.detalhe}>{t.contraPiloto}</p>}
      {fim.placar && adversario && (
        <p className={styles.placar}>
          {t.placar(fim.placar.voce, fim.placar.adversario, adversario)}
        </p>
      )}
      {fim.semana && (
        <p className={styles.placar}>
          {fim.semana.contou === false
            ? t.testeDaSemana
            : t.tentativa(fim.semana.tentativa, fim.semana.restantes)}{' '}
          {t.melhorDaSemana(fim.semana.melhor.posicao, fim.semana.noRanking)}
        </p>
      )}
      {fim.carreira && (
        <div className={styles.placar}>
          <p>{t.gp(fim.carreira.gp + 1, fim.carreira.pontos)}</p>
          <p>{t.objetivo(fim.carreira.cumpriu)}</p>
          <p>{t.campeonato(fim.carreira.posicaoNoCampeonato, fim.carreira.pontosNoCampeonato)}</p>
          {fim.carreira.posicaoDaEquipe !== undefined && (
            <p>{t.equipe(fim.carreira.posicaoDaEquipe)}</p>
          )}
          {fim.carreira.terminada && (
            <p>
              <strong>
                {fim.carreira.campeao
                  ? t.campeao
                  : t.fimDaCarreira(fim.carreira.posicaoNoCampeonato)}
              </strong>
            </p>
          )}
          {fim.carreira.promocao === 'pendente' && (
            <p>
              <strong>🏁 {t.promocaoGanha}</strong>
            </p>
          )}
          {fim.carreira.subiuPara && (
            <p>
              <strong>🏆 {t.promovido(nomeDaDivisao(fim.carreira.subiuPara, idioma))}</strong>
            </p>
          )}
          {fim.carreira.promocao === 'falhou' && <p>{t.naoSubiu}</p>}
        </div>
      )}
      {comPremio && <ParaReceber rival={fim.jornada?.rival?.nome ?? null} />}
      {comPremio && (fim.jornada?.rival || fim.jornada?.premioDoRival) && (
        <div className={styles.placar}>
          {fim.jornada.rival && (
            <p>
              {t.duelo(
                fim.jornada.rival.venceu,
                fim.jornada.rival.nome,
                fim.jornada.rival.vitorias,
                fim.jornada.rival.derrotas,
              )}
            </p>
          )}
          {fim.jornada.premioDoRival ? <p>{t.premioDoRival}</p> : null}
        </div>
      )}
      {sala && (
        <>
          <p className={styles.legenda}>{t.chegadaDaSala}</p>
          <ol className={styles.chegadaDaSala}>
            {sala.map((linha) => (
              <li key={linha.apelido} className={linha.voce ? styles.chegadaSua : undefined}>
                <strong>@{linha.apelido}</strong>
                {linha.voce && ` (${t.voce})`} · {t.noGrid(linha.posicao)}
              </li>
            ))}
          </ol>
        </>
      )}
      {comPremio && fim.recompensas && <Recompensas recompensas={fim.recompensas} />}
      {fim.oficina && <RodagemNoFim oficina={fim.oficina} />}
      {comPremio && fim.placar && fim.creditosGanhos === 0 && (
        <p className={styles.detalhe}>{t.semPremio}</p>
      )}
      {children}
    </section>
  );
}
