import {
  type AberturaDTO,
  barraDaMaestria,
  CARTAS_DO_ALBUM,
  CARTAS_DO_BAU,
  chaveDaPeca,
  chaveDoAlbum,
  type CarteiraDTO,
  faltaParaAGarantia,
  GARANTIA_DOS_BAUS,
  type IdDaCategoria,
  indiceDaRaridade,
  oficinaDe,
  pedidoDaForja,
  RARIDADES,
  type Raridade,
  raridadeEmUso,
  type TipoDeBau,
} from '@drs/contracts';
import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router';
import { useIdioma, useTextos } from '../../shared/i18n/idioma';
import botao from '../../shared/ui/botao.module.css';
import { useMensagemDaConta } from '../conta/mensagens';
import { useCarteira } from '../montagem/loja';
import { useOficina } from './api';
import { Carta } from './Carta';
import { CORES_DAS_RARIDADES, NOMES_DAS_RARIDADES, nomeDaCategoria, nomeDaPeca } from './cartas';
import styles from './Oficina.module.css';

const TEXTOS = {
  pt: {
    titulo: 'Oficina Lendária',
    resumo:
      'Cada peça é uma carta. Corra para ganhar baús, abra, junte raridades, forje as suas peças favoritas e complete o álbum. Peça rara é mais forte, mas pesa mais no teto de gastos.',
    entrar: 'Entre para ganhar baús e montar a sua coleção.',
    entrarBotao: 'Entrar',
    baus: 'Baús fechados',
    fragmentos: 'Fragmentos',
    album: 'Álbum',
    abertos: 'Baús abertos',
    abrir: 'Abrir baú',
    semBau: 'Sem baú agora. Corra: a 1ª corrida do dia, cada missão e cada objetivo de GP dão um.',
    garantia: 'Garantia',
    faltam: (n: number, raridade: string) =>
      n <= 1 ? `${raridade} garantida no próximo baú!` : `${raridade} garantida em ${n} baús`,
    tipos: {
      'boas-vindas': 'Baú de boas-vindas',
      dia: 'Baú do dia',
      missao: 'Baú de missão',
      gp: 'Baú do GP',
      teste: 'Baú de teste',
    } satisfies Record<TipoDeBau, string>,
    nova: 'NOVA PEÇA!',
    subiu: (de: string, para: string) => `SUBIU! ${de} → ${para}`,
    repetida: (n: number) => `Repetida: +${n} fragmentos`,
    garantida: 'Garantida',
    albumNovo: 'Nova no álbum',
    guardada: (carro: string) =>
      `Não cabe no teto do carro "${carro}": a anterior continua correndo. Troque quando quiser.`,
    abrirOutro: (n: number) => `Abrir outro (${n})`,
    fechar: 'Fechar',
    tocar: 'Toque para abrir',
    suasCartas: 'Suas cartas',
    semCartas: 'Você ainda não tem peças. Abra um baú ou compre na garagem.',
    maestria: (nivel: number) => `Maestria ${nivel}`,
    maestriaFaltam: (voltas: number) => `faltam ${voltas.toLocaleString('pt-BR')} voltas`,
    maestriaMaxima: 'Maestria máxima',
    forjar: (raridade: string, n: number) => `Forjar ${raridade} · ${n} fragmentos`,
    pedeMaestria: (nivel: number) => `pede maestria ${nivel}`,
    mitica: 'Mítica: o topo',
    correndoCom: 'Correndo com',
    nivel: (n: number) => `Nível ${n}/5`,
    evoluir: 'Evoluir na garagem',
    albumTitulo: 'Álbum',
    albumResumo: (n: number, total: number) => `${n} de ${total} cartas`,
    godMode: 'God mode: ganhar 10 baús de teste',
    comoGanhar: 'Como ganhar baús',
    fontes: [
      '1ª corrida do dia: 1 baú',
      'Cada missão do dia cumprida: 1 baú',
      'Objetivo do chefe cumprido no GP da carreira: 1 baú',
    ],
    regras: [
      'Peça nova vai direto para o inventário.',
      'Raridade maior que a sua: a peça sobe e mantém o nível.',
      'Repetida vira fragmentos para a forja.',
      'Maestria sobe correndo com a peça (em dobro na pista que combina).',
    ],
  },
  en: {
    titulo: 'Legendary Workshop',
    resumo:
      'Every part is a card. Race to earn crates, open them, collect rarities, forge your favourite parts and fill the album. Rare parts are stronger but weigh more on the cost cap.',
    entrar: 'Sign in to earn crates and build your collection.',
    entrarBotao: 'Sign in',
    baus: 'Closed crates',
    fragmentos: 'Shards',
    album: 'Album',
    abertos: 'Crates opened',
    abrir: 'Open crate',
    semBau:
      'No crate right now. Race: your first race of the day, each mission and each GP goal give one.',
    garantia: 'Guarantee',
    faltam: (n: number, raridade: string) =>
      n <= 1 ? `${raridade} guaranteed next crate!` : `${raridade} guaranteed in ${n} crates`,
    tipos: {
      'boas-vindas': 'Welcome crate',
      dia: 'Daily crate',
      missao: 'Mission crate',
      gp: 'GP crate',
      teste: 'Test crate',
    } satisfies Record<TipoDeBau, string>,
    nova: 'NEW PART!',
    subiu: (de: string, para: string) => `UPGRADED! ${de} → ${para}`,
    repetida: (n: number) => `Duplicate: +${n} shards`,
    garantida: 'Guaranteed',
    albumNovo: 'New in album',
    guardada: (carro: string) =>
      `It does not fit the cost cap of "${carro}": the previous one keeps racing. Swap when you like.`,
    abrirOutro: (n: number) => `Open another (${n})`,
    fechar: 'Close',
    tocar: 'Tap to open',
    suasCartas: 'Your cards',
    semCartas: 'You have no parts yet. Open a crate or buy in the garage.',
    maestria: (nivel: number) => `Mastery ${nivel}`,
    maestriaFaltam: (voltas: number) => `${voltas.toLocaleString('en')} laps to go`,
    maestriaMaxima: 'Max mastery',
    forjar: (raridade: string, n: number) => `Forge ${raridade} · ${n} shards`,
    pedeMaestria: (nivel: number) => `needs mastery ${nivel}`,
    mitica: 'Mythic: the top',
    correndoCom: 'Racing with',
    nivel: (n: number) => `Level ${n}/5`,
    evoluir: 'Upgrade in the garage',
    albumTitulo: 'Album',
    albumResumo: (n: number, total: number) => `${n} of ${total} cards`,
    godMode: 'God mode: get 10 test crates',
    comoGanhar: 'How to earn crates',
    fontes: [
      'First race of the day: 1 crate',
      'Each daily mission done: 1 crate',
      'Team boss goal met in a career GP: 1 crate',
    ],
    regras: [
      'A new part goes straight to your inventory.',
      'Higher rarity than yours: the part goes up and keeps its level.',
      'Duplicates turn into shards for the forge.',
      'Mastery grows as you race with the part (double on a track that suits it).',
    ],
  },
};

/** Quanto tempo o baú treme antes de abrir (ms). */
const TEMPO_DO_BAU = 1400;

function corDa(raridade: Raridade) {
  return { '--cor-da-raridade': CORES_DAS_RARIDADES[raridade] } as CSSProperties;
}

/** A página da Oficina Lendária. */
export function OficinaPage() {
  const t = useTextos(TEXTOS);
  const carteira = useCarteira();

  return (
    <>
      <title>{`${t.titulo} · DRS`}</title>
      <header className={styles.topo}>
        <p className={styles.sobretitulo}>DRS · {t.album}</p>
        <h1 className={styles.titulo}>{t.titulo}</h1>
        <p className={styles.resumo}>{t.resumo}</p>
      </header>
      {carteira ? (
        <Oficina carteira={carteira} />
      ) : (
        <p className={styles.entrar}>
          {t.entrar}{' '}
          <Link to="/entrar?voltar=/oficina" className={botao.primario}>
            {t.entrarBotao}
          </Link>
        </p>
      )}
    </>
  );
}

function Oficina({ carteira }: { carteira: CarteiraDTO }) {
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();
  const mensagem = useMensagemDaConta();
  const { abrir, bausDeTeste } = useOficina();
  const oficina = oficinaDe(carteira.inventario);
  const falta = faltaParaAGarantia(oficina);
  const [palco, setPalco] = useState<{
    fase: 'bau' | 'carta';
    abertura: AberturaDTO | null;
    tipo: TipoDeBau;
  } | null>(null);
  const relogio = useRef<number | null>(null);

  useEffect(() => () => void (relogio.current && clearTimeout(relogio.current)), []);

  function abrirUm() {
    const proximo = oficina.baus[0];
    if (!proximo || abrir.isPending) return;
    setPalco({ fase: 'bau', abertura: null, tipo: proximo.tipo });
    const comeco = performance.now();
    abrir.mutate(undefined, {
      onSuccess: ({ abertura }) => {
        setPalco({ fase: 'bau', abertura, tipo: abertura.tipo });
        const resto = Math.max(0, TEMPO_DO_BAU - (performance.now() - comeco));
        relogio.current = window.setTimeout(
          () => setPalco({ fase: 'carta', abertura, tipo: abertura.tipo }),
          resto,
        );
      },
      onError: () => setPalco(null),
    });
  }

  const totalNoAlbum = oficina.album.length;

  return (
    <div className={styles.oficina}>
      <section className={styles.placar} aria-label={t.titulo}>
        <p>
          <span>{t.baus}</span>
          <strong>{oficina.baus.length}</strong>
        </p>
        <p>
          <span>{t.fragmentos}</span>
          <strong>{oficina.fragmentos.toLocaleString(idioma)}</strong>
        </p>
        <p>
          <span>{t.album}</span>
          <strong>
            {totalNoAlbum}/{CARTAS_DO_ALBUM}
          </strong>
        </p>
        <p>
          <span>{t.abertos}</span>
          <strong>{oficina.abertos}</strong>
        </p>
      </section>

      <section className={styles.bancada}>
        <div className={styles.pilha}>
          <button
            type="button"
            className={styles.bauGrande}
            onClick={abrirUm}
            disabled={oficina.baus.length === 0 || abrir.isPending}
            aria-label={t.abrir}
          >
            <Bau />
            {oficina.baus.length > 0 && (
              <span className={styles.contador}>{oficina.baus.length}</span>
            )}
          </button>
          <button
            type="button"
            className={botao.primario}
            onClick={abrirUm}
            disabled={oficina.baus.length === 0 || abrir.isPending}
          >
            {t.abrir}
          </button>
          {oficina.baus.length === 0 && <p className={styles.dica}>{t.semBau}</p>}
          {oficina.baus[0] && <p className={styles.dica}>{t.tipos[oficina.baus[0].tipo]}</p>}
          {abrir.isError && (
            <p className={styles.erro} role="alert">
              {mensagem(abrir.error)}
            </p>
          )}
        </div>

        <div className={styles.garantias}>
          <h2 className={styles.subtitulo}>{t.garantia}</h2>
          {(['epica', 'lendaria', 'mitica'] as const).map((raridade) => {
            const total = GARANTIA_DOS_BAUS[raridade];
            const feito = total - falta[raridade];
            return (
              <div key={raridade} className={styles.garantia} style={corDa(raridade)}>
                <p>{t.faltam(falta[raridade], NOMES_DAS_RARIDADES[idioma][raridade])}</p>
                <div
                  className={styles.barra}
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={total}
                  aria-valuenow={feito}
                >
                  <span style={{ width: `${(feito / total) * 100}%` }} />
                </div>
              </div>
            );
          })}
          <details className={styles.comoGanhar}>
            <summary>{t.comoGanhar}</summary>
            <ul>
              {[...t.fontes, ...t.regras].map((linha) => (
                <li key={linha}>{linha}</li>
              ))}
            </ul>
          </details>
          {carteira.godMode && (
            <button
              type="button"
              className={botao.secundario}
              onClick={() => bausDeTeste.mutate()}
              disabled={bausDeTeste.isPending}
            >
              {t.godMode}
            </button>
          )}
        </div>
      </section>

      <SuasCartas carteira={carteira} />
      <Album album={oficina.album} />

      {palco && (
        <Palco
          fase={palco.fase}
          abertura={palco.abertura}
          tipo={palco.tipo}
          restantes={oficina.baus.length}
          aoAbrirOutro={abrirUm}
          aoFechar={() => setPalco(null)}
          nivel={
            palco.abertura
              ? carteira.inventario.pecas[
                  chaveDaPeca(palco.abertura.categoria as IdDaCategoria, palco.abertura.peca)
                ]
              : undefined
          }
        />
      )}
    </div>
  );
}

/** O baú desenhado (SVG), com a tampa que abre. */
function Bau({ aberto = false }: { aberto?: boolean }) {
  return (
    <svg
      viewBox="0 0 120 100"
      className={`${styles.bau} ${aberto ? styles.bauAberto : ''}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="corpoDoBau" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#2b3442" />
          <stop offset="1" stopColor="#141a22" />
        </linearGradient>
        <linearGradient id="fitaDoBau" x1="0" x2="1">
          <stop offset="0" stopColor="#ffd36b" />
          <stop offset="0.5" stopColor="#fff2c4" />
          <stop offset="1" stopColor="#d99a1e" />
        </linearGradient>
      </defs>
      <rect
        x="12"
        y="44"
        width="96"
        height="48"
        rx="6"
        fill="url(#corpoDoBau)"
        stroke="#4a5668"
        strokeWidth="2"
      />
      <rect x="12" y="62" width="96" height="6" fill="url(#fitaDoBau)" />
      <rect x="52" y="44" width="16" height="48" fill="url(#fitaDoBau)" />
      <g className={styles.tampa}>
        <path
          d="M12 46 V30 a14 14 0 0 1 14 -14 H94 a14 14 0 0 1 14 14 V46 Z"
          fill="url(#corpoDoBau)"
          stroke="#4a5668"
          strokeWidth="2"
        />
        <rect x="52" y="16" width="16" height="30" fill="url(#fitaDoBau)" />
        <path d="M30 26 h16 M74 26 h16" stroke="#e10600" strokeWidth="3" strokeLinecap="round" />
      </g>
      <rect
        x="54"
        y="52"
        width="12"
        height="12"
        rx="2"
        fill="#141a22"
        stroke="#ffd36b"
        strokeWidth="2"
      />
    </svg>
  );
}

interface PropsDoPalco {
  fase: 'bau' | 'carta';
  abertura: AberturaDTO | null;
  tipo: TipoDeBau;
  restantes: number;
  nivel: number | undefined;
  aoAbrirOutro: () => void;
  aoFechar: () => void;
}

/** A tela cheia da abertura: o baú treme, a luz da raridade escapa e a carta vira. */
function Palco({ fase, abertura, tipo, restantes, nivel, aoAbrirOutro, aoFechar }: PropsDoPalco) {
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();
  const raridade = abertura?.raridade ?? 'comum';
  const nomes = NOMES_DAS_RARIDADES[idioma];
  const rara = indiceDaRaridade(raridade) >= indiceDaRaridade('epica');

  useEffect(() => {
    function tecla(evento: KeyboardEvent) {
      if (evento.key === 'Escape') aoFechar();
      if ((evento.key === ' ' || evento.key === 'Enter') && fase === 'carta') {
        evento.preventDefault();
        if (restantes > 0) aoAbrirOutro();
        else aoFechar();
      }
    }
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [fase, restantes, aoAbrirOutro, aoFechar]);

  return createPortal(
    <div
      className={`${styles.palco} ${abertura ? styles[`palco-${raridade}`] : ''}`}
      style={abertura ? corDa(raridade) : undefined}
      role="dialog"
      aria-modal="true"
      aria-label={t.tipos[tipo]}
    >
      <div className={styles.raios} aria-hidden="true" />
      {fase === 'bau' ? (
        <div className={`${styles.bauNoPalco} ${abertura ? styles.bauVaiAbrir : ''}`}>
          <Bau />
          <p className={styles.tipoDoBau}>{t.tipos[tipo]}</p>
        </div>
      ) : (
        abertura && (
          <div className={styles.revelacao}>
            {rara && (
              <div className={styles.faiscas} aria-hidden="true">
                {Array.from({ length: 18 }, (_, indice) => (
                  <span key={indice} style={{ '--i': indice } as CSSProperties} />
                ))}
              </div>
            )}
            <p className={styles.nomeDaRaridade}>{nomes[raridade]}</p>
            <div className={styles.cartaVirando}>
              <Carta
                categoria={abertura.categoria as IdDaCategoria}
                peca={abertura.peca}
                raridade={raridade}
                nivel={nivel}
                tamanho="grande"
              />
            </div>
            <p className={`${styles.resultado} ${styles[`resultado-${abertura.resultado}`] ?? ''}`}>
              {abertura.resultado === 'nova'
                ? t.nova
                : abertura.resultado === 'subiu'
                  ? t.subiu(nomes[abertura.antes ?? 'comum'], nomes[raridade])
                  : t.repetida(abertura.fragmentos)}
            </p>
            <p className={styles.selos}>
              {abertura.garantida && <span>{t.garantida}</span>}
              {abertura.albumNovo && <span>{t.albumNovo}</span>}
            </p>
            {abertura.guardada && <p className={styles.dica}>{t.guardada(abertura.guardada)}</p>}
            <div className={styles.acoesDoPalco}>
              {restantes > 0 && (
                <button type="button" className={botao.primario} onClick={aoAbrirOutro} autoFocus>
                  {t.abrirOutro(restantes)}
                </button>
              )}
              <button
                type="button"
                className={botao.secundario}
                onClick={aoFechar}
                autoFocus={restantes === 0}
              >
                {t.fechar}
              </button>
            </div>
          </div>
        )
      )}
    </div>,
    document.body,
  );
}

/** As peças da pessoa como cartas: raridade, nível, maestria, forja e a raridade que corre. */
function SuasCartas({ carteira }: { carteira: CarteiraDTO }) {
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();
  const mensagem = useMensagemDaConta();
  const { forjar, usar } = useOficina();
  const oficina = oficinaDe(carteira.inventario);
  const nomes = NOMES_DAS_RARIDADES[idioma];

  const cartas = CARTAS_DO_BAU.map(({ categoria, peca }) => {
    const chave = chaveDaPeca(categoria, peca.id);
    const nivel = carteira.inventario.pecas[chave];
    return nivel === undefined
      ? null
      : {
          categoria,
          peca: peca.id,
          chave,
          nivel,
          maior: oficina.raridades[chave] ?? ('comum' as Raridade),
          emUso: raridadeEmUso(oficina, chave),
          voltas: oficina.maestria[chave] ?? 0,
        };
  })
    .filter((carta) => carta !== null)
    .sort(
      (a, b) =>
        indiceDaRaridade(b.maior) - indiceDaRaridade(a.maior) ||
        b.voltas - a.voltas ||
        b.nivel - a.nivel,
    );

  return (
    <section className={styles.secao}>
      <h2 className={styles.subtitulo}>{t.suasCartas}</h2>
      {cartas.length === 0 && <p className={styles.dica}>{t.semCartas}</p>}
      {(forjar.isError || usar.isError) && (
        <p className={styles.erro} role="alert">
          {mensagem(forjar.error ?? usar.error)}
        </p>
      )}
      <ul className={styles.colecao}>
        {cartas.map((carta) => {
          const barra = barraDaMaestria(carta.voltas);
          const forja = pedidoDaForja(carteira.inventario, carta.categoria, carta.peca);
          const gratis = carteira.godMode;
          const pedido = { categoria: carta.categoria, peca: carta.peca };
          return (
            <li key={carta.chave} className={styles.itemDaColecao}>
              <Carta
                categoria={carta.categoria}
                peca={carta.peca}
                raridade={carta.emUso}
                nivel={carta.nivel}
              />
              <div className={styles.detalhes}>
                <p className={styles.linhaDoNivel}>
                  <strong>{t.nivel(carta.nivel)}</strong>
                  <span>{t.maestria(barra.nivel)}</span>
                </p>
                <div
                  className={`${styles.barra} ${styles.barraDaMaestria}`}
                  role="progressbar"
                  aria-label={t.maestria(barra.nivel)}
                  aria-valuemin={0}
                  aria-valuemax={barra.doNivel ?? 1}
                  aria-valuenow={barra.doNivel ? barra.noNivel : 1}
                >
                  <span
                    style={{
                      width: `${barra.doNivel ? (barra.noNivel / barra.doNivel) * 100 : 100}%`,
                    }}
                  />
                </div>
                <p className={styles.pequeno}>
                  {barra.faltam === null ? t.maestriaMaxima : t.maestriaFaltam(barra.faltam)}
                </p>
                {forja ? (
                  <button
                    type="button"
                    className={styles.botaoDaForja}
                    style={corDa(forja.para)}
                    disabled={
                      forjar.isPending || (!gratis && (!forja.temMaestria || !forja.temFragmentos))
                    }
                    onClick={() => forjar.mutate(pedido)}
                  >
                    {t.forjar(nomes[forja.para], gratis ? 0 : forja.fragmentos)}
                    {!forja.temMaestria && !gratis && (
                      <small> · {t.pedeMaestria(forja.maestria)}</small>
                    )}
                  </button>
                ) : (
                  <p className={styles.pequeno}>{t.mitica}</p>
                )}
                {carta.maior !== 'comum' && (
                  <div className={styles.emUso} role="group" aria-label={t.correndoCom}>
                    <span>{t.correndoCom}</span>
                    {RARIDADES.slice(0, indiceDaRaridade(carta.maior) + 1).map((raridade) => (
                      <button
                        key={raridade}
                        type="button"
                        className={styles.chipDaRaridade}
                        style={corDa(raridade)}
                        aria-pressed={carta.emUso === raridade}
                        disabled={usar.isPending}
                        onClick={() => usar.mutate({ ...pedido, raridade })}
                      >
                        {nomes[raridade]}
                      </button>
                    ))}
                  </div>
                )}
                {carta.nivel < 5 && (
                  <Link to="/garagem" className={styles.pequeno}>
                    {t.evoluir}
                  </Link>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** O álbum: cada peça paga com as 5 raridades; as que já passaram pela mão acendem. */
function Album({ album }: { album: readonly string[] }) {
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();
  const tem = new Set(album);
  const porCategoria = new Map<IdDaCategoria, string[]>();
  for (const { categoria, peca } of CARTAS_DO_BAU) {
    porCategoria.set(categoria, [...(porCategoria.get(categoria) ?? []), peca.id]);
  }

  return (
    <section className={styles.secao}>
      <h2 className={styles.subtitulo}>
        {t.albumTitulo} <small>{t.albumResumo(album.length, CARTAS_DO_ALBUM)}</small>
      </h2>
      <div className={styles.album}>
        {[...porCategoria.entries()].map(([categoria, pecas]) => (
          <div key={categoria} className={styles.paginaDoAlbum}>
            <h3>{nomeDaCategoria(categoria, idioma)}</h3>
            <ul>
              {pecas.map((peca) => (
                <li key={peca}>
                  <span>{nomeDaPeca(categoria, peca, idioma)}</span>
                  <span className={styles.gemas}>
                    {RARIDADES.map((raridade) => {
                      const acesa = tem.has(chaveDoAlbum(categoria, peca, raridade));
                      return (
                        <i
                          key={raridade}
                          className={acesa ? styles.gemaAcesa : styles.gema}
                          style={corDa(raridade)}
                          title={NOMES_DAS_RARIDADES[idioma][raridade]}
                        />
                      );
                    })}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
