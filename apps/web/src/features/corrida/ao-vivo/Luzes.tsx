import { JANELA_DA_LARGADA, PUNICAO_DA_LARGADA, type RespostaDaReacaoDTO } from '@drs/contracts';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocale, useTextos } from '../../../shared/i18n/idioma';
import type { PreparacaoDaCorrida } from './fonte';
import styles from './TelaDaCorrida.module.css';

const TEXTOS = {
  pt: {
    titulo: 'Luzes da largada',
    subtitulo: (pista: string, posicao: number) => `${pista} · você larga em ${posicao}º`,
    esperando: 'Esperando as luzes…',
    instrucao: 'Aperte quando apagar',
    largar: 'LARGAR',
    tecla: 'ESPAÇO',
    comoFunciona: 'Como funciona',
    automatica: 'Largada automática (sem o mini game)',
    automaticaDica: 'A equipe larga por você, como uma largada média.',
    regras: [
      ['Antes de apagar', `Largada queimada: +${PUNICAO_DA_LARGADA} s no tempo final.`],
      ['Até 0,6 s', 'Largada boa: 0,3 s mais rápida.'],
      ['Mais devagar', 'Perde até 0,5 s. Sem apertar, conta como média.'],
    ],
    luzesAcesas: (n: number) => `${n} de 5 luzes acesas`,
    apagaram: 'Apagaram! Vai!',
    queimou: 'Largada queimada!',
    queimouDica: `+${PUNICAO_DA_LARGADA} s no tempo final. Ataque para compensar.`,
    reacao: (valor: string) => `Reação: ${valor} s`,
    ganhou: (valor: string) => `Largada boa: ${valor} s mais rápido na 1ª volta.`,
    perdeu: (valor: string) => `Largada lenta: ${valor} s perdidos na 1ª volta.`,
    normal: 'Largada normal.',
    media: 'Largada média: a equipe largou por você.',
  },
  en: {
    titulo: 'Start lights',
    subtitulo: (pista: string, posicao: number) => `${pista} · you start P${posicao}`,
    esperando: 'Waiting for the lights…',
    instrucao: 'Press when they go out',
    largar: 'GO',
    tecla: 'SPACE',
    comoFunciona: 'How it works',
    automatica: 'Automatic start (no mini game)',
    automaticaDica: 'The team starts for you, like an average start.',
    regras: [
      ['Before lights out', `Jump start: +${PUNICAO_DA_LARGADA} s on the final time.`],
      ['Up to 0.6 s', 'Good start: 0.3 s faster.'],
      ['Slower', 'Loses up to 0.5 s. Not pressing counts as average.'],
    ],
    luzesAcesas: (n: number) => `${n} of 5 lights on`,
    apagaram: 'Lights out! Go!',
    queimou: 'Jump start!',
    queimouDica: `+${PUNICAO_DA_LARGADA} s on the final time. Push to make it up.`,
    reacao: (valor: string) => `Reaction: ${valor} s`,
    ganhou: (valor: string) => `Good start: ${valor} s faster on lap 1.`,
    perdeu: (valor: string) => `Slow start: ${valor} s lost on lap 1.`,
    normal: 'Normal start.',
    media: 'Average start: the team started for you.',
  },
};

const CHAVE_AUTOMATICA = 'drs:largada-automatica';
/** Sem apertar até aqui depois de apagar, conta como largada média. */
const ESPERA_DA_REACAO = 1500;
/**
 * Os carros arrancam quando a sua reação chega ou, no máximo, este tempo
 * depois de apagar: quem acerta a largada nunca vê o grid sair antes.
 */
const ARRANCADA = JANELA_DA_LARGADA * 1000;

function automaticaSalva() {
  try {
    return window.localStorage.getItem(CHAVE_AUTOMATICA) === '1';
  } catch {
    return false;
  }
}

interface Props {
  preparacao: PreparacaoDaCorrida;
  nomeDaPista: string;
  posicao: number;
  aoTerminar: () => void;
  /** As luzes apagaram e os carros podem sair das vagas. */
  aoArrancar: () => void;
  /** A sua reação chegou: a 1ª volta já pode ser pedida (ela usa a reação). */
  aoReagir: () => void;
  /** O painel está saindo da frente (fade curto antes de a corrida tomar a tela). */
  saindo?: boolean;
}

type Etapa = 'esperando' | 'acendendo' | 'apagou' | 'resultado';

/**
 * O mini game das luzes, por cima da pista com os carros no grid: 5 luzes
 * vermelhas, uma por segundo; aperte quando apagarem.
 */
export function Luzes({
  preparacao,
  nomeDaPista,
  posicao,
  aoTerminar,
  aoArrancar,
  aoReagir,
  saindo = false,
}: Props) {
  const t = useTextos(TEXTOS);
  const locale = useLocale();
  const [etapa, setEtapa] = useState<Etapa>('esperando');
  const [acesas, setAcesas] = useState(0);
  const [automatica, setAutomatica] = useState(automaticaSalva);
  const [resposta, setResposta] = useState<RespostaDaReacaoDTO | null>(null);
  const [apagaram, setApagaram] = useState(false);
  const apagouEm = useRef<number | null>(null);
  const reagiu = useRef(false);
  const automaticaAtual = useRef(automatica);
  const botao = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    automaticaAtual.current = automatica;
    try {
      window.localStorage.setItem(CHAVE_AUTOMATICA, automatica ? '1' : '0');
    } catch {
      // Sem armazenamento: vale só nesta corrida.
    }
  }, [automatica]);

  const reagir = useCallback(
    async (reacao: number | null, queimou: boolean) => {
      if (reagiu.current) return;
      reagiu.current = true;
      try {
        setResposta(await preparacao.reagir(reacao, queimou));
      } catch {
        setResposta({ reacao: null, queimou: false, ganho: 0 });
      }
    },
    [preparacao],
  );

  // Acende as luzes (uma por segundo) e espera apagarem.
  useEffect(() => {
    let ativo = true;
    let relogio = 0;
    let espera = 0;
    void (async () => {
      const { apagaram } = await preparacao.acender();
      if (!ativo) return;
      setEtapa('acendendo');
      setAcesas(1);
      botao.current?.focus({ preventScroll: true });
      relogio = window.setInterval(() => setAcesas((n) => Math.min(5, n + 1)), 1000);
      await apagaram;
      if (!ativo) return;
      window.clearInterval(relogio);
      apagouEm.current = performance.now();
      setAcesas(0);
      setApagaram(true);
      setEtapa('apagou');
      if (reagiu.current) return;
      if (automaticaAtual.current) {
        void reagir(null, false);
        return;
      }
      espera = window.setTimeout(() => void reagir(null, false), ESPERA_DA_REACAO);
    })();
    return () => {
      ativo = false;
      window.clearInterval(relogio);
      window.clearTimeout(espera);
    };
  }, [preparacao, reagir]);

  // Apagou: os carros saem quando a reação chega (ou logo depois, no máximo).
  useEffect(() => {
    if (!apagaram) return;
    if (resposta) {
      aoArrancar();
      return;
    }
    const tempo = window.setTimeout(aoArrancar, ARRANCADA);
    return () => window.clearTimeout(tempo);
  }, [apagaram, resposta, aoArrancar]);

  useEffect(() => {
    if (resposta) aoReagir();
  }, [resposta, aoReagir]);

  // Depois do resultado (e das luzes apagadas), o painel sai da frente.
  useEffect(() => {
    if (!resposta || !apagaram) return;
    const tempo = window.setTimeout(aoTerminar, resposta.queimou ? 2600 : 1800);
    return () => window.clearTimeout(tempo);
  }, [resposta, apagaram, aoTerminar]);

  const apertar = useCallback(() => {
    if (automaticaAtual.current || reagiu.current) return;
    if (etapa === 'acendendo') {
      void reagir(null, true);
    } else if (etapa === 'apagou' && apagouEm.current !== null) {
      void reagir((performance.now() - apagouEm.current) / 1000, false);
    }
  }, [etapa, reagir]);

  // Espaço (ou Enter) larga; a tecla vale em qualquer lugar da tela.
  useEffect(() => {
    const tecla = (evento: KeyboardEvent) => {
      if (evento.code !== 'Space' && evento.key !== ' ') return;
      // Com a pergunta de sair aberta, o Espaço é dos botões dela.
      if ((evento.target as HTMLElement | null)?.closest?.('dialog')) return;
      evento.preventDefault();
      if (!evento.repeat) apertar();
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [apertar]);

  const fase: Etapa = resposta ? 'resultado' : etapa;
  const numero = (valor: number) =>
    valor.toLocaleString(locale, { minimumFractionDigits: 3, maximumFractionDigits: 3 });
  const segundos = (valor: number) =>
    Math.abs(valor).toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  return (
    <div
      className={styles.luzes}
      aria-label={t.titulo}
      role="group"
      data-saindo={saindo || undefined}
    >
      <div className={styles.topoDasLuzes}>
        <header className={styles.cabecalhoDasLuzes}>
          <h2>{t.titulo}</h2>
          <p>{t.subtitulo(nomeDaPista, posicao)}</p>
        </header>

        <div className={styles.painelDeLuzes} role="img" aria-label={t.luzesAcesas(acesas)}>
          {[1, 2, 3, 4, 5].map((n) => (
            <span key={n} className={styles.coluna} aria-hidden="true">
              <span className={n <= acesas ? styles.luzAcesa : styles.luz} />
              <span className={n <= acesas ? styles.luzAcesa : styles.luz} />
            </span>
          ))}
        </div>

        <p className={styles.estadoDasLuzes} role="status" aria-live="assertive">
          {fase === 'esperando'
            ? t.esperando
            : fase === 'apagou'
              ? t.apagaram
              : fase === 'resultado' && resposta
                ? resposta.queimou
                  ? t.queimou
                  : resposta.reacao === null
                    ? t.media
                    : t.reacao(numero(resposta.reacao))
                : t.instrucao}
        </p>
        {fase === 'resultado' && resposta && (
          <p
            className={
              resposta.queimou || resposta.ganho < 0
                ? styles.resultadoRuim
                : styles.resultadoDasLuzes
            }
          >
            {resposta.queimou
              ? t.queimouDica
              : resposta.reacao === null
                ? ''
                : resposta.ganho > 0
                  ? t.ganhou(segundos(resposta.ganho))
                  : resposta.ganho < 0
                    ? t.perdeu(segundos(resposta.ganho))
                    : t.normal}
          </p>
        )}
      </div>

      <div className={styles.baseDasLuzes}>
        <button
          ref={botao}
          type="button"
          className={styles.botaoDeLargar}
          disabled={automatica || fase === 'esperando' || fase === 'resultado'}
          onClick={apertar}
        >
          {t.largar}
          <span>{t.tecla}</span>
        </button>

        <label className={styles.automatica} title={t.automaticaDica}>
          <input
            type="checkbox"
            checked={automatica}
            onChange={(evento) => setAutomatica(evento.target.checked)}
          />
          <span>{t.automatica}</span>
        </label>

        <details className={styles.regrasDasLuzes}>
          <summary>{t.comoFunciona}</summary>
          <ul>
            {t.regras.map(([titulo, texto]) => (
              <li key={titulo}>
                <strong>{titulo}</strong>
                {texto}
              </li>
            ))}
          </ul>
        </details>
      </div>
    </div>
  );
}
