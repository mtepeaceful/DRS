import {
  diaDaCorrida,
  idDoPremioDaMissao,
  PREMIO_DA_MISSAO,
  type PremioDoCheckIn,
} from '@drs/contracts';
import { useIdioma, useLocale, useTextos } from '../../shared/i18n/idioma';
import { NOMES_DAS_MISSOES } from '../corrida/textosDasRecompensas';
import { ParaReceber } from '../premios/ParaReceber';
import { useReceber } from '../premios/receber';
import type { AcaoDiaria, AvisoNoCartao, DiarioNaTela } from './api';
import { Bau } from './Bau';
import { NOMES_DOS_BAUS } from './cartas';
import { ErroNoCartao } from './ErroNoCartao';
import { EventoDaSemana } from './EventoDaSemana';
import styles from './Oficina.module.css';
import { contagem, useAgora, useVirarODia } from './relogio';

const TEXTOS = {
  pt: {
    titulo: 'Prêmios de hoje',
    pegar: 'Pegar',
    receber: 'Receber',
    recebido: 'Resgatado',
    receberMissao: (nome: string) => `Receber: ${nome}`,
    abrir: 'Abrir',
    pronto: 'Pronto agora!',
    volta: 'Volta em',
    dia: (dia: number) => `Dia ${dia} de 7`,
    hoje: (premio: string) => `Hoje: ${premio}`,
    amanha: (premio: string) => `Amanhã: ${premio}`,
    diaDoCalendario: (dia: number, premio: string, estado: string) =>
      `Dia ${dia}: ${premio}${estado}`,
    resgatado: ', já é seu',
    deHoje: ', hoje',
    contratos: 'Missões',
    de: (feitos: number) => `${feitos} de 3`,
    faltam: (n: number) => (n === 1 ? 'Falta 1 para o baú' : `Faltam ${n} para o baú`),
    patrocinador: 'Baú do Patrocinador',
    feito: 'Baú aberto. Amanhã tem mais!',
  },
  en: {
    titulo: 'Today’s prizes',
    pegar: 'Claim',
    receber: 'Claim',
    recebido: 'Claimed',
    receberMissao: (nome: string) => `Claim: ${nome}`,
    abrir: 'Open',
    pronto: 'Ready now!',
    volta: 'Back in',
    dia: (dia: number) => `Day ${dia} of 7`,
    hoje: (premio: string) => `Today: ${premio}`,
    amanha: (premio: string) => `Tomorrow: ${premio}`,
    diaDoCalendario: (dia: number, premio: string, estado: string) =>
      `Day ${dia}: ${premio}${estado}`,
    resgatado: ', already yours',
    deHoje: ', today',
    contratos: 'Missions',
    de: (feitos: number) => `${feitos} of 3`,
    faltam: (n: number) => `${n} to go for the crate`,
    patrocinador: 'Sponsor crate',
    feito: 'Crate opened. More tomorrow!',
  },
};

interface Props {
  diario: DiarioNaTela;
  /** Conta nova: só o baú grátis. */
  soGratis?: boolean;
  erro: AvisoNoCartao | null;
  ocupado: boolean;
  aoAgir: (acao: AcaoDiaria) => void;
}

/** O que a pessoa pega todo dia: o baú grátis, o prêmio do calendário e os contratos. */
export function PremiosDoDia({ diario, soGratis = false, erro, ocupado, aoAgir }: Props) {
  const t = useTextos(TEXTOS);
  const agora = useAgora(diario);
  useVirarODia(diario, agora);
  const { bauGratis } = diario;
  const pronto = agora >= bauGratis.prontoEm;

  return (
    <section className={styles.premios} aria-label={t.titulo}>
      {!soGratis && <ParaReceber mostra="fora-das-missoes" />}
      <article className={styles.premio} data-pronto={pronto ? '' : undefined}>
        <Bau tipo="diario" />
        <div>
          <h3>{useNomeDoBau('diario')}</h3>
          <p>
            {pronto ? (
              t.pronto
            ) : (
              <>
                {t.volta}{' '}
                <time className={styles.tempo}>{contagem(bauGratis.prontoEm - agora)}</time>
              </>
            )}
          </p>
        </div>
        {pronto && (
          <button
            type="button"
            className={styles.vermelho}
            disabled={ocupado}
            onClick={() => aoAgir({ acao: 'bau', pedido: { tipo: 'diario' } })}
          >
            {t.pegar}
          </button>
        )}
        <ErroNoCartao erro={erro} onde="diario" />
      </article>
      {!soGratis && (
        <>
          <CheckIn checkIn={diario.checkIn} erro={erro} ocupado={ocupado} aoAgir={aoAgir} />
          <Contratos
            contratos={diario.contratos}
            dia={diaDaCorrida(new Date(diario.agora))}
            erro={erro}
            ocupado={ocupado}
            aoAgir={aoAgir}
          />
          <EventoDaSemana diario={diario} erro={erro} ocupado={ocupado} aoAgir={aoAgir} />
        </>
      )}
    </section>
  );
}

function useNomeDoBau(tipo: keyof (typeof NOMES_DOS_BAUS)['pt']) {
  return NOMES_DOS_BAUS[useIdioma()][tipo];
}

/** O prêmio em poucas letras: 120 CR, 30 ◆ ou o nome do baú. */
function useNomeDoPremio() {
  const idioma = useIdioma();
  const locale = useLocale();

  return (premio: PremioDoCheckIn | undefined) => {
    if (!premio) return '';
    if (premio.tipo === 'bau') return NOMES_DOS_BAUS[idioma][premio.bau];
    return `${premio.quantos.toLocaleString(locale)} ${premio.tipo === 'creditos' ? 'CR' : '◆'}`;
  };
}

/** O calendário de 7 dias; o sétimo é o Baú Lendário. */
function CheckIn({
  checkIn,
  erro,
  ocupado,
  aoAgir,
}: Pick<Props, 'erro' | 'ocupado' | 'aoAgir'> & { checkIn: DiarioNaTela['checkIn'] }) {
  const t = useTextos(TEXTOS);
  const nome = useNomeDoPremio();
  const { dia, resgatado, premios } = checkIn;

  return (
    <article className={styles.calendario} data-pronto={resgatado ? undefined : ''}>
      <div>
        <div>
          <h3>{t.dia(dia)}</h3>
          <p>
            {resgatado
              ? t.amanha(nome(premios[dia % premios.length]))
              : t.hoje(nome(premios[dia - 1]))}
          </p>
        </div>
        {!resgatado && (
          <button
            type="button"
            className={styles.dourado}
            disabled={ocupado}
            onClick={() => aoAgir({ acao: 'check-in' })}
          >
            {t.pegar}
          </button>
        )}
      </div>
      <ol className={styles.dias}>
        {premios.map((premio, indice) => {
          const numero = indice + 1;
          const pego = numero < dia || (numero === dia && resgatado);
          const estado = pego ? 'pego' : numero === dia ? 'hoje' : undefined;
          return (
            <li
              key={numero}
              data-estado={estado}
              data-final={numero === premios.length || undefined}
              aria-label={t.diaDoCalendario(
                numero,
                nome(premio),
                pego ? t.resgatado : estado ? t.deHoje : '',
              )}
              title={nome(premio)}
            >
              {pego ? (
                '✓'
              ) : premio.tipo === 'bau' ? (
                <Bau tipo={premio.bau} />
              ) : premio.tipo === 'creditos' ? (
                <i className={styles.moeda} />
              ) : (
                <i className={styles.cristal} />
              )}
            </li>
          );
        })}
      </ol>
      <ErroNoCartao erro={erro} onde="check-in" />
    </article>
  );
}

/** Os 3 contratos dos patrocinadores e o baú de quem cumpre todos. */
function Contratos({
  contratos: { lista, pronto, resgatado },
  dia,
  erro,
  ocupado,
  aoAgir,
}: Pick<Props, 'erro' | 'ocupado' | 'aoAgir'> & {
  contratos: DiarioNaTela['contratos'];
  /** O dia das missões. */
  dia: string;
}) {
  const t = useTextos(TEXTOS);
  const nomes = useTextos(NOMES_DAS_MISSOES);
  const { receber, ocupado: recebendo, erro: erroAoReceber, festa } = useReceber();
  const feitos = lista.filter((contrato) => contrato.cumprida).length;

  return (
    <article className={styles.contratos} data-pronto={pronto ? '' : undefined}>
      <h3>
        {t.contratos} <em>{t.de(feitos)}</em>
      </h3>
      <ul>
        {lista.map(({ id, meta, feito, premio }) => (
          <li key={id} data-premio={premio}>
            <span>
              {nomes[id](meta)}
              <small>
                +{PREMIO_DA_MISSAO.creditos} CR · +{PREMIO_DA_MISSAO.xp} XP
              </small>
            </span>
            {premio === 'receber' ? (
              <button
                type="button"
                className={styles.dourado}
                disabled={recebendo}
                aria-label={t.receberMissao(nomes[id](meta))}
                onClick={() => receber(idDoPremioDaMissao(dia, id))}
              >
                {t.receber}
              </button>
            ) : premio === 'recebido' ? (
              <b>✓ {t.recebido}</b>
            ) : (
              <>
                <progress max={meta} value={feito} aria-label={nomes[id](meta)} />
                <b>
                  {feito}/{meta}
                </b>
              </>
            )}
          </li>
        ))}
      </ul>
      {erroAoReceber && (
        <p className={styles.erro} role="alert">
          {erroAoReceber}
        </p>
      )}
      {festa}
      <div className={styles.patrocinador}>
        <Bau tipo="patrocinador" aberto={resgatado} />
        <p>{resgatado ? t.feito : pronto ? t.patrocinador : t.faltam(lista.length - feitos)}</p>
        {pronto && (
          <button
            type="button"
            className={styles.dourado}
            disabled={ocupado}
            onClick={() => aoAgir({ acao: 'bau', pedido: { tipo: 'patrocinador' } })}
          >
            {t.abrir}
          </button>
        )}
      </div>
      <ErroNoCartao erro={erro} onde="patrocinador" />
    </article>
  );
}
