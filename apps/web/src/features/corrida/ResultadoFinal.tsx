import type { FimDaCorridaDTO } from '@drs/contracts';
import type { ReactNode } from 'react';
import { useIdioma, useLocale, useTextos } from '../../shared/i18n/idioma';
import { nomeDaDivisao, textoDoContrato } from '../jornada/textos';
import { formatarCreditos } from '../montagem/loja';
import { OficinaNoFim } from '../oficina/OficinaNoFim';
import { ContarAte } from './ContarAte';
import { Recompensas } from './Recompensas';
import { SubiuDeLiga } from './SubiuDeLiga';
import styles from './Corrida.module.css';

const TEXTOS = {
  pt: {
    venceuTreino: 'Você venceu!',
    venceuRival: (apelido: string) => `Você chegou na frente de @${apelido}!`,
    perdeuTreino: 'Não foi desta vez.',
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
    melhorDaSemana: (posicao: number, ranking: number) =>
      `Sua melhor: ${posicao}º na corrida · ${ranking}º no ranking da semana.`,
    gp: (gp: number, pontos: number) => `GP ${gp}: +${pontos} pontos no campeonato.`,
    objetivo: (cumpriu: boolean): string =>
      cumpriu ? 'Objetivo do chefe cumprido: +100 créditos.' : 'Objetivo do chefe não cumprido.',
    campeonato: (posicao: number, pontos: number) =>
      `No campeonato: ${posicao}º com ${pontos} pontos.`,
    equipe: (posicao: number) => `Sua equipe nos construtores: ${posicao}º.`,
    campeao: 'Você é campeão da carreira! +1.000 créditos.',
    fimDaCarreira: (posicao: number) => `Carreira encerrada em ${posicao}º.`,
    promocaoGanha: 'Meta batida: o próximo GP é a corrida de promoção!',
    promovido: (divisao: string) => `Promovido para a ${divisao}! +750 créditos.`,
    naoSubiu: 'Faltou o pódio (ou a meta de pontos) para subir de divisão.',
    contrato: (texto: string, creditos: number) => `Contrato cumprido: ${texto} (+${creditos}).`,
    duelo: (venceu: boolean, nome: string, v: number, d: number) =>
      `${venceu ? 'Você venceu' : 'Você perdeu'} o duelo com ${nome}: ${v} × ${d} no mês.`,
    premioDoRival: (creditos: number) => `Mês do rival fechado na frente: +${creditos} créditos.`,
  },
  en: {
    venceuTreino: 'You won!',
    venceuRival: (apelido: string) => `You finished ahead of @${apelido}!`,
    perdeuTreino: 'Not this time.',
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
    melhorDaSemana: (posicao: number, ranking: number) =>
      `Your best: P${posicao} in the race · P${ranking} in the weekly ranking.`,
    gp: (gp: number, pontos: number) => `GP ${gp}: +${pontos} championship points.`,
    objetivo: (cumpriu: boolean): string =>
      cumpriu ? 'Team boss objective met: +100 credits.' : 'Team boss objective missed.',
    campeonato: (posicao: number, pontos: number) =>
      `Championship: P${posicao} with ${pontos} points.`,
    equipe: (posicao: number) => `Your team in the constructors: P${posicao}.`,
    campeao: 'You are the career champion! +1,000 credits.',
    fimDaCarreira: (posicao: number) => `Career finished in P${posicao}.`,
    promocaoGanha: 'Target hit: the next GP is the promotion race!',
    promovido: (divisao: string) => `Promoted to ${divisao}! +750 credits.`,
    naoSubiu: 'You missed the podium (or the points target) to move up.',
    contrato: (texto: string, creditos: number) => `Contract done: ${texto} (+${creditos}).`,
    duelo: (venceu: boolean, nome: string, v: number, d: number) =>
      `${venceu ? 'You won' : 'You lost'} the duel with ${nome}: ${v} × ${d} this month.`,
    premioDoRival: (creditos: number) => `Rival month closed ahead: +${creditos} credits.`,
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
  const manchete = sala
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
        : venceu
          ? t.venceuTreino
          : t.perdeuTreino;

  return (
    <section className={venceu ? styles.vitoria : styles.derrota} role="status">
      <p className={styles.manchete}>{manchete}</p>
      <p className={styles.detalhe}>{abandonou ? t.abandono : t.posicao(fim.posicao, fim.total)}</p>
      {comPremio && (
        <p className={styles.premio}>
          {fim.creditosGanhos > 0 && (
            <strong>
              <ContarAte
                valor={fim.creditosGanhos}
                formatar={(valor) => t.ganhou(formatarCreditos(valor, locale))}
              />
            </strong>
          )}
          <span>{t.saldo(formatarCreditos(fim.creditos, locale))}</span>
          {fim.pontosGanhos !== null && <span>{t.pontos(fim.pontosGanhos)}</span>}
        </p>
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
          {t.tentativa(fim.semana.tentativa, fim.semana.restantes)}{' '}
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
      {comPremio && fim.jornada && (
        <div className={styles.placar}>
          {fim.jornada.contratos.map((contrato) => (
            <p key={contrato.id}>
              ✅{' '}
              {t.contrato(
                textoDoContrato(contrato, idioma, fim.jornada?.rival?.nome ?? null),
                contrato.creditos,
              )}
            </p>
          ))}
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
          {fim.jornada.premioDoRival ? <p>{t.premioDoRival(fim.jornada.premioDoRival)}</p> : null}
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
      {fim.oficina && <OficinaNoFim oficina={fim.oficina} />}
      {comPremio && fim.placar && fim.creditosGanhos === 0 && (
        <p className={styles.detalhe}>{t.semPremio}</p>
      )}
      {children}
    </section>
  );
}
