import {
  CARGAS_DE_BOOST,
  construtoresDaCorrida,
  COMPOSTOS_DA_CORRIDA,
  type Composto,
  type CorridaAoVivoDTO,
  type DecisaoDaVolta,
  type FimDaCorridaDTO,
  JANELA_DO_BOOST,
  MODOS_DO_MOTOR,
  type VoltaDaCorrida,
} from '@drs/contracts';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocale, useTextos } from '../../../shared/i18n/idioma';
import botao from '../../../shared/ui/botao.module.css';
import { useMensagemDaConta } from '../../conta/mensagens';
import { equipePorId } from '../../montagem/catalogo';
import { coresDosCarros } from '../cores';
import { pistaDoCircuito } from '../pista';
import { COR_DO_PNEU, TEXTOS_DA_CORRIDA } from '../textos';
import styles from '../Corrida.module.css';
import { type CarroNoDesenho, desenharCorrida } from './desenhar';
import type { FonteDaCorrida } from './fonte';
import {
  diferencaParaOLider,
  distanciaAteAFrente,
  fimDoRelogio,
  limiteDoRelogio,
  ordemNaTela,
  type PosicaoNaTela,
  posicaoNoRelogio,
  pneuNaTela,
} from './relogio';

/** Segundos de tela por volta na velocidade 1×. */
const SEGUNDOS_POR_VOLTA = 10;
const VELOCIDADES = [1, 2, 4] as const;

const TEXTOS = {
  pt: {
    mapa: (pista: string) => `Mapa de ${pista} com os carros na pista`,
    posicoes: 'Posições',
    construtores: 'Construtores nesta corrida',
    pontos: (pontos: number) => `${pontos} pts`,
    momentos: 'Momentos da corrida',
    seuCarro: 'Seu carro',
    posicao: (posicao: number, total: number) => `${posicao}º de ${total}`,
    pneu: 'Pneu',
    desgaste: (valor: number) => `${valor}% gasto`,
    bateria: 'Bateria',
    boost: 'Boost de ultrapassagem',
    usarBoost: (cargas: number) => `Usar boost (${cargas})`,
    boostMarcado: 'Boost na próxima volta',
    boostLonge: `Chegue a ${JANELA_DO_BOOST} s do carro da frente para usar.`,
    boostAcabou: 'As cargas acabaram.',
    box: 'Box',
    boxMarcado: (volta: number, composto: string) =>
      `Para no fim da volta ${volta} e põe ${composto}.`,
    boxPara: (composto: string) => `Box: ${composto}`,
    cancelar: 'Cancelar',
    motor: 'Motor',
    lider: 'Líder',
    box2: 'BOX',
    fora: 'Fora',
    pausar: 'Pausar',
    continuar: 'Continuar',
    pular: 'Pular para o fim',
    pulando: 'Terminando…',
    deNovo: 'Assistir de novo',
    esperando: 'Esperando a próxima volta…',
    tentar: 'Tentar de novo',
    chuva: 'Chuva',
    chuvaForte: 'Chuva forte',
    velocidade: 'Velocidade',
    pilotoAutomatico: 'Se você sair, a corrida termina no piloto automático.',
  },
  en: {
    mapa: (pista: string) => `Map of ${pista} with the cars on track`,
    posicoes: 'Positions',
    construtores: 'Constructors in this race',
    pontos: (pontos: number) => `${pontos} pts`,
    momentos: 'Race moments',
    seuCarro: 'Your car',
    posicao: (posicao: number, total: number) => `P${posicao} of ${total}`,
    pneu: 'Tyre',
    desgaste: (valor: number) => `${valor}% worn`,
    bateria: 'Battery',
    boost: 'Overtaking boost',
    usarBoost: (cargas: number) => `Use boost (${cargas})`,
    boostMarcado: 'Boost on the next lap',
    boostLonge: `Get within ${JANELA_DO_BOOST} s of the car ahead to use it.`,
    boostAcabou: 'No charges left.',
    box: 'Pit',
    boxMarcado: (volta: number, composto: string) =>
      `Pits at the end of lap ${volta} for ${composto}.`,
    boxPara: (composto: string) => `Pit: ${composto}`,
    cancelar: 'Cancel',
    motor: 'Engine',
    lider: 'Leader',
    box2: 'PIT',
    fora: 'Out',
    pausar: 'Pause',
    continuar: 'Resume',
    pular: 'Skip to the end',
    pulando: 'Finishing…',
    deNovo: 'Watch again',
    esperando: 'Waiting for the next lap…',
    tentar: 'Try again',
    chuva: 'Rain',
    chuvaForte: 'Heavy rain',
    velocidade: 'Speed',
    pilotoAutomatico: 'If you leave, the race finishes on autopilot.',
  },
};

interface Quadro {
  posicoes: PosicaoNaTela[];
  ordem: number[];
  voltaDoLider: number;
  esperando: boolean;
}

interface Props {
  corrida: CorridaAoVivoDTO;
  /** Sem fonte, é replay: todas as voltas já vieram. */
  fonte?: FonteDaCorrida | null;
  nomeDaPista: string;
  /** Chamado uma vez, quando a corrida acaba na tela (com o resultado, se houver). */
  aoTerminar?: (fim: FimDaCorridaDTO | null, abandonou: boolean) => void;
}

/** A corrida na tela: pista com os carros andando, posições, momentos e as suas decisões. */
export function CorridaAoVivoTela({ corrida, fonte = null, nomeDaPista, aoTerminar }: Props) {
  const t = useTextos(TEXTOS);
  const tc = useTextos(TEXTOS_DA_CORRIDA);
  const locale = useLocale();
  const mensagem = useMensagemDaConta();
  const pista = pistaDoCircuito(corrida.circuito);
  const { voce, rival } = corrida;
  const total = corrida.voltas;

  const voltas = useRef<VoltaDaCorrida[]>([...corrida.voltasDaCorrida]);
  const relogio = useRef(0);
  const pedindo = useRef(false);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const caixa = useRef<HTMLDivElement | null>(null);
  const [conhecidas, setConhecidas] = useState<VoltaDaCorrida[]>(corrida.voltasDaCorrida);
  const [velocidade, setVelocidade] = useState<(typeof VELOCIDADES)[number]>(1);
  const [pausado, setPausado] = useState(false);
  const [erro, setErro] = useState<unknown>(null);
  const [fim, setFim] = useState<FimDaCorridaDTO | null>(null);
  const [terminou, setTerminou] = useState(false);
  const [pulando, setPulando] = useState(false);
  const [decisao, setDecisao] = useState<DecisaoDaVolta>(() => ({
    box: null,
    motor: corrida.voltasDaCorrida[0]?.carros[voce ?? 0]?.motor ?? 'normal',
    boost: false,
  }));
  const [boxAgendado, setBoxAgendado] = useState<{ volta: number; composto: Composto } | null>(
    null,
  );
  const [quadro, setQuadro] = useState<Quadro>(() => ({
    posicoes:
      corrida.voltasDaCorrida[0]?.carros.map(() => ({
        progresso: 0,
        noBox: false,
        ativo: true,
      })) ?? [],
    ordem: corrida.voltasDaCorrida[0]?.ordem ?? [],
    voltaDoLider: 0,
    esperando: false,
  }));
  const decisaoAtual = useRef(decisao);
  useEffect(() => {
    decisaoAtual.current = decisao;
  }, [decisao]);
  const avisado = useRef(false);

  const cores = useMemo(
    () => coresDosCarros(corrida.carros.map((carro) => carro.equipe)),
    [corrida],
  );
  const nome = useCallback(
    (indice?: number) => {
      const carro = corrida.carros[indice ?? -1];
      if (!carro) return '';
      if (indice === voce && fonte) return tc.voce;
      if (carro.dono) return `@${carro.dono}`;
      // Os pilotos de verdade pelo sobrenome; as corridas antigas, pela equipe.
      if (carro.piloto) return carro.piloto.nome.split(' ').at(-1) ?? carro.piloto.sigla;
      return carro.id.startsWith('oficial:')
        ? (equipePorId(carro.equipe)?.nome ?? carro.equipe)
        : carro.nome;
    },
    [corrida, voce, fonte, tc.voce],
  );

  const pedirVolta = useCallback(async () => {
    if (!fonte || pedindo.current || voltas.current.length - 1 >= total) return;
    pedindo.current = true;
    const enviada = decisaoAtual.current;
    const proxima = voltas.current.length;
    if (enviada.box) setBoxAgendado({ volta: proxima - 1, composto: enviada.box });
    setDecisao((atual) => ({ ...atual, box: null, boost: false }));

    try {
      const resposta = await fonte.proximaVolta(enviada);
      voltas.current = [...voltas.current, resposta.volta];
      if (resposta.fim) setFim(resposta.fim);
      setErro(null);
      setConhecidas(voltas.current);
    } catch (falha) {
      // Volta a decisão que não foi, para tentar de novo.
      setDecisao((atual) => ({ ...atual, box: enviada.box, boost: enviada.boost }));
      setErro(falha);
    } finally {
      pedindo.current = false;
    }
  }, [fonte, total]);

  // O laço da tela: anda o relógio, pede voltas, desenha e, de vez em quando, atualiza as listas.
  useEffect(() => {
    let quadroAnimado = 0;
    let anterior = performance.now();
    let ultimaLista = 0;
    const ritmo = corrida.tempoDaVolta / SEGUNDOS_POR_VOLTA;

    const passo = (agora: number) => {
      const segundos = Math.min(0.25, (agora - anterior) / 1000);
      anterior = agora;
      const todas = voltas.current.length - 1 >= total;
      const limite = todas ? fimDoRelogio(voltas.current) : limiteDoRelogio(voltas.current);

      if (!pausado && !erro) {
        relogio.current = Math.min(limite, relogio.current + segundos * ritmo * velocidade);
      }

      if (!todas && !erro && limite - relogio.current < corrida.tempoDaVolta * 0.6) {
        void pedirVolta();
      }

      const posicoes = corrida.carros.map((_, indice) =>
        posicaoNoRelogio(voltas.current, indice, relogio.current, corrida.tempoDaVolta),
      );

      const elemento = canvas.current;
      const contexto = elemento?.getContext?.('2d') ?? null;
      if (elemento && contexto && pista) {
        const voltaDoCarro = (indice: number) =>
          voltas.current[Math.max(1, Math.floor(posicoes[indice]?.progresso ?? 0) + 1)];
        const carrosNoDesenho: CarroNoDesenho[] = corrida.carros.map((carro, indice) => ({
          cor: cores[indice] ?? '#fff',
          rotulo:
            indice === voce
              ? fonte
                ? tc.voce.toUpperCase()
                : nome(indice)
              : indice === rival
                ? nome(indice)
                : null,
          destaque: indice === voce ? 'voce' : indice === rival ? 'rival' : null,
          boost: Boolean(voltaDoCarro(indice)?.carros[indice]?.boost),
        }));
        const lider = Math.floor(Math.max(...posicoes.map((posicao) => posicao.progresso))) + 1;
        desenharCorrida(
          contexto,
          elemento.width,
          elemento.height,
          pista,
          carrosNoDesenho,
          posicoes,
          Boolean(voltas.current[Math.min(lider, voltas.current.length - 1)]?.chuva),
        );
      }

      const acabou = todas && relogio.current >= limite;
      if (agora - ultimaLista > 200 || acabou) {
        ultimaLista = agora;
        const ordem = acabou ? (voltas.current.at(-1)?.ordem ?? []) : ordemNaTela(posicoes);
        setQuadro({
          posicoes,
          ordem,
          voltaDoLider: Math.min(
            total,
            Math.max(0, Math.floor(posicoes[ordem[0] ?? 0]?.progresso ?? 0) + 1),
          ),
          esperando: !todas && limite - relogio.current < 0.01 && !pausado,
        });
      }
      if (acabou) setTerminou(true);

      quadroAnimado = requestAnimationFrame(passo);
    };

    quadroAnimado = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(quadroAnimado);
  }, [
    corrida,
    cores,
    pista,
    total,
    pausado,
    erro,
    velocidade,
    pedirVolta,
    voce,
    rival,
    nome,
    fonte,
    tc.voce,
  ]);

  // O canvas acompanha o tamanho da caixa (e a densidade da tela).
  useEffect(() => {
    const elemento = canvas.current;
    const recipiente = caixa.current;
    if (!elemento || !recipiente || typeof ResizeObserver === 'undefined') return;
    const ajustar = () => {
      const densidade = Math.min(2, window.devicePixelRatio || 1);
      elemento.width = Math.round(recipiente.clientWidth * densidade);
      elemento.height = Math.round(recipiente.clientHeight * densidade);
    };
    ajustar();
    const observador = new ResizeObserver(ajustar);
    observador.observe(recipiente);
    return () => observador.disconnect();
  }, []);

  useEffect(() => {
    if (terminou && !avisado.current && (fim || !fonte)) {
      avisado.current = true;
      const chegada = voltas.current.at(-1)?.carros[voce ?? -1];
      aoTerminar?.(fim, chegada?.tempo === null);
    }
  }, [terminou, fim, fonte, aoTerminar, voce]);

  async function pularParaOFim() {
    if (!fonte) {
      relogio.current = fimDoRelogio(voltas.current);
      return;
    }
    setPulando(true);
    try {
      const resposta = await fonte.terminar();
      voltas.current = [...voltas.current, ...resposta.voltas];
      relogio.current = fimDoRelogio(voltas.current);
      if (resposta.fim) setFim(resposta.fim);
      setErro(null);
      setConhecidas(voltas.current);
    } catch (falha) {
      setErro(falha);
    } finally {
      setPulando(false);
    }
  }

  function assistirDeNovo() {
    relogio.current = 0;
    setTerminou(false);
    setPausado(false);
  }

  const ultima = conhecidas.at(-1);
  const lider = quadro.ordem[0] ?? 0;
  const meu = voce !== null ? ultima?.carros[voce] : undefined;
  const pneu = voce !== null ? pneuNaTela(conhecidas, voce, quadro.posicoes[voce]) : null;
  const minhaPosicao = voce !== null ? quadro.ordem.indexOf(voce) + 1 : 0;
  const distancia = voce !== null ? distanciaAteAFrente(conhecidas, voce) : null;
  const cargas = meu?.boosts ?? CARGAS_DE_BOOST;
  const boostNaJanela = distancia !== null && distancia <= JANELA_DO_BOOST;
  const podeBoost = Boolean(
    meu && meu.tempo !== null && cargas > 0 && meu.bateria >= 5 && boostNaJanela,
  );
  const ativoNaPista = Boolean(meu && meu.tempo !== null);
  const jogando = Boolean(fonte) && !terminou && conhecidas.length - 1 < total && ativoNaPista;
  const momentos = conhecidas
    .slice(0, quadro.voltaDoLider + 1)
    .flatMap((volta) => volta.eventos)
    .filter((evento) => terminou || evento.tipo !== 'volta-mais-rapida')
    .slice(-6)
    .reverse();
  const final = conhecidas.at(-1);
  const construtores =
    terminou && final
      ? construtoresDaCorrida(
          corrida.carros,
          final.ordem,
          new Set(final.carros.flatMap((carro, indice) => (carro.tempo === null ? [indice] : []))),
        )
      : [];
  const voltaNaTela = conhecidas[Math.min(quadro.voltaDoLider, conhecidas.length - 1)];
  const chovendo = Boolean(voltaNaTela?.chuva);
  const climaNaTela = voltaNaTela?.clima === 'forte' ? t.chuvaForte : t.chuva;

  return (
    <div className={styles.aoVivo}>
      <div className={styles.palco}>
        <div ref={caixa} className={styles.mapa}>
          <canvas
            ref={canvas}
            className={styles.tela}
            role="img"
            aria-label={t.mapa(nomeDaPista)}
          />
          <p className={styles.volta}>
            {quadro.voltaDoLider === 0 ? tc.largada : tc.volta(quadro.voltaDoLider, total)}
            {chovendo && <span className={styles.chuva}> · {climaNaTela}</span>}
          </p>
          {quadro.esperando && !erro && (
            <p className={styles.esperando} role="status">
              {t.esperando}
            </p>
          )}
        </div>

        <div className={styles.controlesDoReplay}>
          {!terminou ? (
            <>
              <button
                type="button"
                className={botao.secundario}
                onClick={() => setPausado((valor) => !valor)}
              >
                {pausado ? t.continuar : t.pausar}
              </button>
              <button
                type="button"
                className={botao.secundario}
                disabled={pulando}
                onClick={() => void pularParaOFim()}
              >
                {pulando ? t.pulando : t.pular}
              </button>
            </>
          ) : (
            !fonte && (
              <button type="button" className={botao.secundario} onClick={assistirDeNovo}>
                {t.deNovo}
              </button>
            )
          )}
          <div className={styles.velocidades} role="group" aria-label={t.velocidade}>
            {VELOCIDADES.map((item) => (
              <button
                key={item}
                type="button"
                aria-pressed={velocidade === item}
                className={velocidade === item ? styles.velocidadeAtiva : styles.velocidade}
                onClick={() => setVelocidade(item)}
              >
                {item}×
              </button>
            ))}
          </div>
        </div>
        {erro !== null && (
          <p className={styles.erro} role="alert">
            {mensagem(erro)}{' '}
            <button type="button" className={botao.secundario} onClick={() => setErro(null)}>
              {t.tentar}
            </button>
          </p>
        )}
      </div>

      <div className={styles.painelDoReplay}>
        {fonte && voce !== null && meu && pneu && (
          <section className={styles.cockpit} aria-label={t.seuCarro}>
            <div className={styles.cockpitTopo}>
              <strong>{t.seuCarro}</strong>
              <span>
                {meu.tempo === null ? t.fora : t.posicao(minhaPosicao, corrida.carros.length)}
              </span>
            </div>
            <div className={styles.medidores}>
              <div>
                <span className={styles.legenda}>{t.pneu}</span>
                <span className={styles.pneuAtual}>
                  <span
                    className={styles.bolinhaDoPneu}
                    style={{ borderColor: COR_DO_PNEU[pneu.composto] }}
                    aria-hidden="true"
                  />
                  {tc.pneus[pneu.composto].nome} · {t.desgaste(Math.min(100, pneu.desgaste))}
                </span>
                <span className={styles.barra}>
                  <span
                    style={{
                      width: `${Math.min(100, pneu.desgaste)}%`,
                      background:
                        pneu.desgaste > 75 ? 'var(--cor-corrida)' : COR_DO_PNEU[pneu.composto],
                    }}
                  />
                </span>
              </div>
              <div>
                <span className={styles.legenda}>
                  {t.bateria} · {meu.bateria}%
                </span>
                <span className={styles.barra}>
                  <span style={{ width: `${meu.bateria}%`, background: 'var(--cor-sucesso)' }} />
                </span>
              </div>
            </div>

            {jogando && (
              <>
                <div className={styles.decisao}>
                  <span className={styles.legenda}>{t.box}</span>
                  <div className={styles.botoesDaDecisao}>
                    {COMPOSTOS_DA_CORRIDA.map((composto) => (
                      <button
                        key={composto}
                        type="button"
                        aria-pressed={decisao.box === composto}
                        className={decisao.box === composto ? styles.escolhaAtiva : styles.escolha}
                        onClick={() =>
                          setDecisao((atual) => ({
                            ...atual,
                            box: atual.box === composto ? null : composto,
                          }))
                        }
                      >
                        <span
                          className={styles.bolinhaDoPneu}
                          style={{ borderColor: COR_DO_PNEU[composto] }}
                          aria-hidden="true"
                        />
                        {t.boxPara(tc.composto[composto])}
                      </button>
                    ))}
                  </div>
                  {decisao.box ? (
                    <p className={styles.detalhe}>
                      {t.boxMarcado(conhecidas.length - 1, tc.composto[decisao.box])}
                    </p>
                  ) : (
                    boxAgendado &&
                    boxAgendado.volta >= quadro.voltaDoLider - 1 && (
                      <p className={styles.detalhe}>
                        {t.boxMarcado(boxAgendado.volta, tc.composto[boxAgendado.composto])}
                      </p>
                    )
                  )}
                </div>

                <div className={styles.decisao}>
                  <span className={styles.legenda}>{t.motor}</span>
                  <div className={styles.botoesDaDecisao}>
                    {MODOS_DO_MOTOR.map((modo) => (
                      <button
                        key={modo}
                        type="button"
                        aria-pressed={decisao.motor === modo}
                        className={decisao.motor === modo ? styles.escolhaAtiva : styles.escolha}
                        onClick={() => setDecisao((atual) => ({ ...atual, motor: modo }))}
                      >
                        {tc.motor[modo].nome}
                      </button>
                    ))}
                  </div>
                </div>

                <div className={styles.decisao}>
                  <span className={styles.legenda}>
                    {t.boost} ·{' '}
                    <span aria-hidden="true">
                      {'●'.repeat(cargas)}
                      {'○'.repeat(Math.max(0, CARGAS_DE_BOOST - cargas))}
                    </span>
                  </span>
                  <button
                    type="button"
                    aria-pressed={decisao.boost}
                    className={decisao.boost ? styles.boostAtivo : styles.boost}
                    disabled={!podeBoost && !decisao.boost}
                    onClick={() => setDecisao((atual) => ({ ...atual, boost: !atual.boost }))}
                  >
                    {decisao.boost ? t.boostMarcado : t.usarBoost(cargas)}
                  </button>
                  {!podeBoost && (
                    <p className={styles.detalhe}>{cargas === 0 ? t.boostAcabou : t.boostLonge}</p>
                  )}
                </div>
                <p className={styles.detalhe}>{t.pilotoAutomatico}</p>
              </>
            )}
          </section>
        )}

        <h3 className={styles.legenda}>{t.posicoes}</h3>
        <ol className={styles.posicoes} aria-label={t.posicoes}>
          {quadro.ordem.map((indice, posicao) => {
            const estado = pneuNaTela(conhecidas, indice, quadro.posicoes[indice]);
            const diferenca =
              posicao === 0
                ? null
                : diferencaParaOLider(
                    conhecidas,
                    quadro.posicoes,
                    indice,
                    lider,
                    corrida.tempoDaVolta,
                    total,
                  );
            const naTela = quadro.posicoes[indice];
            return (
              <li
                key={indice}
                className={
                  indice === voce
                    ? styles.posicaoSua
                    : indice === rival
                      ? styles.posicaoRival
                      : styles.posicao
                }
              >
                <span className={styles.numeroDaPosicao}>{posicao + 1}</span>
                <span
                  className={styles.amostra}
                  style={{ background: cores[indice] }}
                  aria-hidden="true"
                />
                <span
                  className={styles.nomeNaPosicao}
                  title={
                    corrida.carros[indice]?.piloto
                      ? `${corrida.carros[indice]?.piloto?.nome} · ${equipePorId(corrida.carros[indice]?.equipe ?? null)?.nome ?? ''}`
                      : undefined
                  }
                >
                  {corrida.carros[indice]?.piloto && (
                    <span className={styles.numeroDoPiloto}>
                      {corrida.carros[indice]?.piloto?.numero}
                    </span>
                  )}
                  {nome(indice)}
                </span>
                {estado && (
                  <span
                    className={styles.bolinhaDoPneu}
                    style={{ borderColor: COR_DO_PNEU[estado.composto] }}
                    title={tc.pneus[estado.composto].nome}
                  />
                )}
                <span className={styles.diferenca}>
                  {naTela && !naTela.ativo
                    ? t.fora
                    : naTela?.noBox
                      ? t.box2
                      : posicao === 0
                        ? t.lider
                        : diferenca === null
                          ? ''
                          : `+${diferenca.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} s`}
                </span>
              </li>
            );
          })}
        </ol>

        {terminou && construtores.length > 0 && (
          <>
            <h3 className={styles.legenda}>{t.construtores}</h3>
            <ol className={styles.posicoes} aria-label={t.construtores}>
              {construtores.map((linha, posicao) => (
                <li
                  key={linha.chave}
                  className={
                    linha.carros.includes(voce ?? -1)
                      ? styles.posicaoSua
                      : linha.carros.includes(rival ?? -1)
                        ? styles.posicaoRival
                        : styles.posicao
                  }
                >
                  <span className={styles.numeroDaPosicao}>{posicao + 1}</span>
                  <span
                    className={styles.amostra}
                    style={{ background: cores[linha.carros[0] ?? 0] }}
                    aria-hidden="true"
                  />
                  <span className={styles.nomeNaPosicao}>
                    {linha.chave.startsWith('equipe:')
                      ? (equipePorId(linha.equipe)?.nome ?? linha.equipe)
                      : nome(linha.carros[0])}
                  </span>
                  <span className={styles.diferenca}>{t.pontos(linha.pontos)}</span>
                </li>
              ))}
            </ol>
          </>
        )}

        <h3 className={styles.legenda}>{t.momentos}</h3>
        <ul className={styles.momentos}>
          {momentos.map((evento, indice) => (
            <li key={`${evento.volta}-${evento.tipo}-${indice}`}>
              <span className={styles.voltaDoMomento}>
                {evento.volta === 0 ? tc.largada : `V${evento.volta}`}
              </span>
              {tc.evento(evento, nome)}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
