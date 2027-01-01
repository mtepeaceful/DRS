import { diaDaCorrida, type PremioAReceberDTO } from '@drs/contracts';
import { useIdioma, useLocale, useTextos } from '../../shared/i18n/idioma';
import { NOMES_DAS_MISSOES } from '../corrida/textosDasRecompensas';
import { textoDoContrato } from '../jornada/textos';
import { useDiario } from '../oficina/api';
import styles from './Premios.module.css';
import { useReceber } from './receber';

const TEXTOS = {
  pt: {
    titulo: 'Prêmios para receber',
    recebidos: 'Prêmios de hoje',
    receber: 'Receber',
    recebido: 'Resgatado',
    tudo: 'Resgatar tudo',
    contrato: 'Contrato',
    missao: 'Missão',
    rotulo: (acao: string, premio: string) => `${acao}: ${premio}`,
  },
  en: {
    titulo: 'Prizes to claim',
    recebidos: 'Today’s prizes',
    receber: 'Claim',
    recebido: 'Claimed',
    tudo: 'Claim all',
    contrato: 'Contract',
    missao: 'Mission',
    rotulo: (acao: string, premio: string) => `${acao}: ${premio}`,
  },
};

interface Props {
  /** 'tudo' no fim da corrida; 'contratos' na jornada; 'fora-das-missoes' onde as missões já têm botão. */
  mostra?: 'tudo' | 'contratos' | 'fora-das-missoes';
  /** O rival do mês, para o texto do contrato dele. */
  rival?: string | null;
  className?: string | undefined;
}

function aparece(
  { mostra }: Required<Pick<Props, 'mostra'>>,
  premio: PremioAReceberDTO,
  hoje: string,
) {
  if (mostra === 'tudo' || premio.origem === 'contrato') return true;
  // A missão de um dia que já passou não está mais no cartão das missões.
  return mostra === 'fora-das-missoes' && !premio.id.startsWith(`missao:${hoje}:`);
}

/** Os prêmios ganhos que esperam o toque, com "Receber" em cada um e "Resgatar tudo". */
export function ParaReceber({ mostra = 'tudo', rival = null, className }: Props) {
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();
  const locale = useLocale();
  const missoes = useTextos(NOMES_DAS_MISSOES);
  const diario = useDiario();
  const { receber, ocupado, erro, festa } = useReceber();
  const premios = diario?.premios ?? [];
  const hoje = diaDaCorrida(new Date(diario?.agora ?? 0));
  const lista = premios
    .filter((premio) => aparece({ mostra }, premio, hoje))
    .sort((a, b) => Number(a.recebidoEm !== null) - Number(b.recebidoEm !== null));
  const esperando = premios.filter(({ recebidoEm }) => recebidoEm === null);
  if (lista.length === 0 && esperando.length < 2) return festa;

  const creditos = esperando.reduce((soma, premio) => soma + premio.creditos, 0);
  const xp = esperando.reduce((soma, premio) => soma + premio.xp, 0);

  return (
    <section
      className={`${styles.paraReceber} ${className ?? ''}`}
      data-esperando={esperando.length > 0 || undefined}
      aria-label={t.titulo}
    >
      <h3>{lista.some(({ recebidoEm }) => recebidoEm === null) ? t.titulo : t.recebidos}</h3>
      {lista.length > 0 && (
        <ul>
          {lista.map((premio) => {
            const nome =
              premio.origem === 'missao'
                ? missoes[premio.missao](premio.meta)
                : textoDoContrato(premio.contrato, idioma, rival);
            return (
              <li key={premio.id} data-recebido={premio.recebidoEm !== null || undefined}>
                <span>
                  <small>{premio.origem === 'missao' ? t.missao : t.contrato}</small>
                  {nome}
                </span>
                <Valor creditos={premio.creditos} xp={premio.xp} locale={locale} />
                {premio.recebidoEm === null ? (
                  <button
                    type="button"
                    className={styles.receber}
                    disabled={ocupado}
                    aria-label={t.rotulo(t.receber, nome)}
                    onClick={() => receber(premio.id)}
                  >
                    {t.receber}
                  </button>
                ) : (
                  <em>✓ {t.recebido}</em>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {esperando.length > 1 && (
        <button type="button" className={styles.tudo} disabled={ocupado} onClick={() => receber()}>
          {t.tudo} ({esperando.length})
          <Valor creditos={creditos} xp={xp} locale={locale} />
        </button>
      )}
      {erro && (
        <p className={styles.erro} role="alert">
          {erro}
        </p>
      )}
      {festa}
    </section>
  );
}

function Valor({ creditos, xp, locale }: { creditos: number; xp: number; locale: string }) {
  return (
    <b className={styles.valor}>
      {creditos > 0 && <span>+{creditos.toLocaleString(locale)} CR</span>}
      {xp > 0 && <span data-xp="">+{xp.toLocaleString(locale)} XP</span>}
    </b>
  );
}
