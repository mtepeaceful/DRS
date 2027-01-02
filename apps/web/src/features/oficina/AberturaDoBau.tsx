import {
  type AberturaDTO,
  type Atributo,
  carroPorId,
  type CartaAbertaDTO,
  type CartaDePecaDTO,
  COSMETICO_DO_SENNA,
  type IdDaCategoria,
  indiceDaRaridade,
  regraDaCategoria,
  nomeDoCarro,
  type OrigemDaAbertura,
  RARIDADES,
} from '@drs/contracts';
import { FrenteDaCarta } from '../../shared/ui/carta/Carta';
import { moldura } from '../../shared/ui/carta/moldura';
import { type CSSProperties, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router';
import { useIdioma, useLocale, useTextos } from '../../shared/i18n/idioma';
import { tocarRevelacao, tocarTremor, vibrar } from '../../shared/lib/som';
import { useDemorou } from '../../shared/lib/useDemorou';
import { enderecoDoLado } from '../garagem/arquivos';
import { modeloDoCarro, type ModeloDaEquipe } from '../garagem/modelos';
import { preferePoucoMovimento } from '../garagem/suporte';
import { ArteDoItem } from '../personalizar/ArteDoItem';
import { BotaoDoSom } from '../premios/BotaoDoSom';
import styles from './AberturaDoBau.module.css';
import { Bau } from './Bau';
import { enderecoDoBau } from './endereco-do-bau';
import {
  CORES_DAS_RARIDADES,
  CORES_DOS_BAUS,
  desenhoDaOrigem,
  arteDaPeca,
  atributosDaCarta,
  ESTRELAS_DAS_RARIDADES,
  seloDe,
  nomeDoAtributo,
  nomeDaCategoria,
  nomeDaPeca,
  NOMES_DAS_RARIDADES,
  NOMES_DOS_BAUS,
} from './cartas';
import { cosmeticoNaTela } from './cosmeticos';
import { RevelacaoDoSenna } from './RevelacaoDoSenna';

const TEXTOS = {
  pt: {
    nova: 'PEÇA NOVA!',
    nota: 'Nota',
    subiu: 'FICOU MAIS FORTE!',
    cartas: (n: number) => (n === 1 ? '+1 carta' : `+${n} cartas`),
    vendida: (n: number) => `Vendida · +${n} CR`,
    vendidas: (valor: string) => `Venda automática: +${valor} CR`,
    fragmentos: (n: number) => `+${n} ◆`,
    naColecao: 'NOVO ITEM!',
    carro: 'CARRO NOVO!',
    naGaragem: 'Já está na sua coleção',
    usar: 'Usar agora',
    continuar: 'Continuar',
    outro: (n: number) => `Abrir outro (${n})`,
    mostrar: 'Mostrar tudo',
    toque: 'Toque para o próximo',
    verCarro: 'Ver meu carro',
    equipar: 'Equipar',
    equipada: '✓ No carro',
    auto: 'Automático',
    parar: 'Parar',
    especial: 'Saiu algo especial! O automático parou para você ver.',
    demorou: 'Está demorando mais que o normal.',
    demorouDica: 'Se o baú sair da lista, ele abriu: os prêmios já são seus.',
    fechar: 'Fechar',
    conferir: 'Ver de novo',
  },
  en: {
    nova: 'NEW PART!',
    nota: 'Rating',
    subiu: 'IT GOT STRONGER!',
    cartas: (n: number) => (n === 1 ? '+1 card' : `+${n} cards`),
    vendida: (n: number) => `Sold · +${n} CR`,
    vendidas: (valor: string) => `Auto-sell: +${valor} CR`,
    fragmentos: (n: number) => `+${n} ◆`,
    naColecao: 'NEW ITEM!',
    carro: 'NEW CAR!',
    naGaragem: 'Already in your collection',
    usar: 'Use it now',
    continuar: 'Continue',
    outro: (n: number) => `Open another (${n})`,
    mostrar: 'Show all',
    toque: 'Tap for the next one',
    verCarro: 'See my car',
    equipar: 'Equip',
    equipada: '✓ On the car',
    auto: 'Auto',
    parar: 'Stop',
    especial: 'Something special dropped! Auto stopped so you can see it.',
    demorou: 'This is taking longer than usual.',
    demorouDica: 'If the crate leaves the list, it opened: the prizes are already yours.',
    fechar: 'Close',
    conferir: 'Check again',
  },
};

/** O baú treme por este tempo (ms); no automático, a leva seguinte já vem embalada. */
const TEMPO_DO_TREMOR = 850;
const TREMOR_DO_AUTOMATICO = 300;
/** Quanto cada item fica na tela, do comum ao mítico (ms). */
const TEMPO_NA_TELA = [520, 720, 1300, 2000, 2400] as const;
/** Onde sobe cada faísca (% da largura), quando começa e quanto leva (s). */
const FAISCAS = [
  [8, 0.2, 3.4],
  [17, 1.6, 2.8],
  [26, 0.8, 3.9],
  [35, 2.3, 3.1],
  [44, 1.1, 2.6],
  [56, 0.4, 3.6],
  [65, 1.9, 2.9],
  [74, 0.9, 3.3],
  [83, 2.6, 2.7],
  [92, 1.4, 3.8],
] as const;

/** De épica para cima, o baú carrega na cor da raridade antes de mostrar (ms). */
const TEMPO_DA_CARGA = 600;
const RARO = indiceDaRaridade('epica');
const PARA_O_AUTOMATICO = indiceDaRaridade('lendaria');
/** O resumo fica este tempo antes de o automático girar de novo (ms). */
const ENTRE_AS_LEVAS = 1800;

function ehOSenna(carta: CartaAbertaDTO | undefined) {
  return carta?.tipo === 'cosmetico' && carta.id === COSMETICO_DO_SENNA && !carta.repetida;
}

function especial(carta: CartaAbertaDTO) {
  return carta.tipo === 'carro' || indiceDaRaridade(carta.raridade) >= PARA_O_AUTOMATICO;
}

/** Os iguais numa carta só, do mais raro ao mais comum. */
function agrupar(cartas: readonly CartaAbertaDTO[]) {
  const grupos = new Map<string, { carta: CartaAbertaDTO; vezes: number }>();

  for (const carta of cartas) {
    const qual = carta.tipo === 'peca' ? `${carta.categoria}:${carta.peca}` : carta.id;
    const chave = `${qual}:${carta.raridade}`;
    const grupo = grupos.get(chave);
    if (!grupo) {
      grupos.set(chave, { carta, vezes: 1 });
      continue;
    }
    grupo.vezes += 1;
    if (grupo.carta.tipo === 'peca' && carta.tipo === 'peca') {
      const vendida = (grupo.carta.vendida ?? 0) + (carta.vendida ?? 0);
      const primeira = { ...grupo.carta };
      delete primeira.vendida;
      grupo.carta = {
        ...primeira,
        cartas: primeira.cartas + (carta.vendida === undefined ? carta.cartas : 0),
        fragmentos: primeira.fragmentos + carta.fragmentos,
        // Só aparece como vendida se nenhuma ficou com a pessoa.
        ...(grupo.carta.vendida !== undefined && carta.vendida !== undefined ? { vendida } : {}),
      };
    } else if (grupo.carta.tipo === 'cosmetico' && carta.tipo === 'cosmetico') {
      const fragmentos = grupo.carta.fragmentos + carta.fragmentos;
      grupo.carta = { ...grupo.carta, fragmentos };
    }
  }

  return [...grupos.values()].sort(
    (a, b) =>
      Number(b.carta.tipo === 'carro') - Number(a.carta.tipo === 'carro') ||
      indiceDaRaridade(b.carta.raridade) - indiceDaRaridade(a.carta.raridade),
  );
}

interface Props {
  bau: OrigemDaAbertura;
  /** null enquanto o servidor sorteia. */
  abertura: AberturaDTO | null;
  modelo: ModeloDaEquipe;
  /** Quantos baús iguais ainda dá para abrir. */
  restantes: number;
  aoAbrirOutro: () => void;
  aoFechar: () => void;
  /** O servidor demorou: lê a conta de novo, sem pedir outra abertura. */
  aoConferir?: () => void;
  /** Mostra o carro que saiu, na coleção (o id do cartão dele). */
  aoVerCarro?: (id: string) => void;
  /** A peça que saiu cabe no carro ('pode'), já está nele ou nada disso. */
  noCarro?: (carta: CartaDePecaDTO) => 'pode' | 'sim' | null;
  aoEquipar?: (carta: CartaDePecaDTO) => void;
  /** O `+X` que a peça dá no carro. */
  ganho?: (carta: CartaDePecaDTO) => { id: Atributo | 'nota'; valor: number } | null;
  /** Os giros: repetir a mesma leva, à mão ou sozinho. */
  giros?: {
    /** O botão de repetir (null: não dá, e o `aviso` diz por quê). */
    repetir: string | null;
    automatico: boolean;
    aoMudarAutomatico: (ligado: boolean) => void;
  };
  /** Um recado no resumo, com o que fazer (inventário cheio, sem créditos). */
  aviso?: ReactNode;
}

/**
 * O momento da abertura: o baú treme, solta um item de cada vez, do tamanho da
 * tela, e termina com o resumo de tudo. Um toque passa para o próximo.
 */
export function AberturaDoBau({
  bau,
  abertura,
  modelo,
  restantes,
  aoAbrirOutro,
  aoFechar,
  aoConferir,
  aoVerCarro,
  noCarro,
  aoEquipar,
  ganho,
  giros,
  aviso,
}: Props) {
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();
  const locale = useLocale();
  const janela = useRef<HTMLDialogElement>(null);
  const [calmo] = useState(preferePoucoMovimento);
  const automatico = giros?.automatico === true;
  const [tremor] = useState(automatico ? TREMOR_DO_AUTOMATICO : TEMPO_DO_TREMOR);
  const [tremeu, setTremeu] = useState(calmo);
  const [vez, setVez] = useState(0);
  /** O item raro que já terminou de carregar. */
  const [carregado, setCarregado] = useState(-1);
  const [sennaVisto, setSennaVisto] = useState(false);
  const deGiro = giros !== undefined;
  const cartas = useMemo(() => {
    const todas = [...(abertura?.cartas ?? [])];
    // No baú, o melhor fica por último; no giro, a ordem é a do sorteio.
    return deGiro
      ? todas
      : todas.sort((a, b) => indiceDaRaridade(a.raridade) - indiceDaRaridade(b.raridade));
  }, [abertura, deGiro]);
  const demorou = useDemorou(abertura === null);
  const aberto = tremeu && abertura !== null;
  const acabou = aberto && (calmo || vez >= cartas.length);
  const atual = aberto && !acabou ? cartas[vez] : undefined;
  const raridade = atual ? indiceDaRaridade(atual.raridade) : 0;
  const carregando = atual !== undefined && raridade >= RARO && carregado !== vez;
  const naTela = atual && !carregando ? atual : undefined;
  const saiuOSenna = cartas.some(ehOSenna);
  // A porta aberta já vem carregada, para não piscar na hora de abrir.
  useEffect(() => {
    new Image().src = enderecoDoBau(desenhoDaOrigem(bau), true);
  }, [bau]);
  const mostraOSenna = saiuOSenna && !sennaVisto && (acabou || ehOSenna(naTela));
  const grupos = useMemo(() => (acabou ? agrupar(cartas) : []), [acabou, cartas]);
  const melhor = grupos[0]?.carta.raridade ?? 'comum';
  const teveEspecial = cartas.some(especial);
  const vendidas = cartas.reduce(
    (soma, carta) => soma + (carta.tipo === 'peca' ? (carta.vendida ?? 0) : 0),
    0,
  );
  const cor = acabou
    ? CORES_DAS_RARIDADES[melhor]
    : atual
      ? CORES_DAS_RARIDADES[atual.raridade]
      : CORES_DOS_BAUS[bau];

  useEffect(() => {
    const elemento = janela.current;
    if (!elemento || elemento.open) return;
    // showModal deixa o resto da página fora do teclado e do leitor de tela.
    if (typeof elemento.showModal === 'function') elemento.showModal();
    else elemento.setAttribute('open', '');
  }, []);

  useEffect(() => {
    if (tremeu) return;
    tocarTremor(tremor / 1000);
    const relogio = window.setTimeout(() => setTremeu(true), tremor);
    return () => window.clearTimeout(relogio);
  }, [tremeu, tremor]);

  useEffect(() => {
    if (!carregando) return;
    tocarTremor(TEMPO_DA_CARGA / 1000);
    const relogio = window.setTimeout(() => setCarregado(vez), TEMPO_DA_CARGA);
    return () => window.clearTimeout(relogio);
  }, [carregando, vez]);

  const mostrando = naTela !== undefined;
  useEffect(() => {
    if (!mostrando) return;
    tocarRevelacao(raridade);
    if (raridade >= RARO) vibrar([30, 40, 60 + raridade * 20]);
  }, [mostrando, vez, raridade]);

  useEffect(() => {
    if (!mostrando || mostraOSenna) return;
    const relogio = window.setTimeout(() => setVez(vez + 1), TEMPO_NA_TELA[raridade]);
    return () => window.clearTimeout(relogio);
  }, [mostrando, mostraOSenna, vez, raridade]);

  // O automático gira de novo sozinho; o que é especial espera a pessoa ver.
  const seguir = acabou && automatico && !teveEspecial && giros.repetir !== null;
  const repetir = useRef(aoAbrirOutro);
  useEffect(() => {
    repetir.current = aoAbrirOutro;
  });
  useEffect(() => {
    if (!seguir) return;
    const relogio = window.setTimeout(() => repetir.current(), ENTRE_AS_LEVAS);
    return () => window.clearTimeout(relogio);
  }, [seguir]);

  useEffect(() => {
    if (acabou) janela.current?.querySelector<HTMLElement>('[data-seguir]')?.focus();
  }, [acabou, sennaVisto]);

  function proximo() {
    if (!atual || mostraOSenna) return;
    if (carregando) setCarregado(vez);
    else setVez(vez + 1);
  }

  return createPortal(
    <dialog
      ref={janela}
      className={styles.janela}
      aria-label={NOMES_DOS_BAUS[idioma][bau]}
      style={{ '--cor': cor } as CSSProperties}
      onCancel={(evento) => {
        evento.preventDefault();
        if (acabou || demorou) aoFechar();
        else if (aberto) setVez(cartas.length);
      }}
      onClick={proximo}
    >
      {/* O palco da abertura: o holofote, os anéis no chão e as faíscas subindo. */}
      <div
        className={styles.palco}
        data-aceso={(aberto && !carregando) || undefined}
        aria-hidden="true"
      >
        <span className={styles.holofote} />
        <span className={styles.anel} />
        <span className={styles.anel} />
        {FAISCAS.map(([esquerda, atraso, duracao]) => (
          <i
            key={esquerda}
            className={styles.faisca}
            style={{
              left: `${esquerda}%`,
              animationDelay: `${atraso}s`,
              animationDuration: `${duracao}s`,
            }}
          />
        ))}
      </div>
      {mostraOSenna && <RevelacaoDoSenna aoFechar={() => setSennaVisto(true)} />}
      <div className={styles.som}>
        <BotaoDoSom />
      </div>
      <div className={styles.conteudo}>
        {!acabou && (
          <div
            className={styles.baseDoBau}
            data-fase={!aberto ? 'tremendo' : carregando ? 'carregando' : 'aberto'}
          >
            <Bau tipo={desenhoDaOrigem(bau)} aberto={aberto && !carregando} />
          </div>
        )}
        {naTela && (
          <ul className={styles.palcoDoItem} key={vez} data-raridade={raridade}>
            <CartaQueSaiu carta={naTela} modelo={modelo} />
          </ul>
        )}
        <h2 className={styles.titulo}>{NOMES_DOS_BAUS[idioma][bau]}</h2>
        {demorou && (
          <div className={styles.espera} role="alert">
            <p>
              <b>{t.demorou}</b> {t.demorouDica}
            </p>
            <div className={styles.botoes}>
              {aoConferir && (
                <button type="button" className={styles.outro} onClick={aoConferir}>
                  {t.conferir}
                </button>
              )}
              <button type="button" className={styles.continuar} onClick={aoFechar}>
                {t.fechar}
              </button>
            </div>
          </div>
        )}
        {atual && (
          <>
            {cartas.length > 1 && (
              <>
                <ol className={styles.trilha} aria-hidden="true">
                  {cartas.map((carta, indice) => (
                    <li
                      key={indice}
                      data-visto={indice < vez || (indice === vez && !carregando) || undefined}
                      style={
                        indice <= vez
                          ? ({ '--r': CORES_DAS_RARIDADES[carta.raridade] } as CSSProperties)
                          : undefined
                      }
                    />
                  ))}
                </ol>
                <p className={styles.conta}>
                  <b>
                    {vez + 1}/{cartas.length}
                  </b>{' '}
                  {t.toque}
                </p>
              </>
            )}
            <button
              type="button"
              className={styles.pular}
              onClick={(evento) => {
                evento.stopPropagation();
                setVez(cartas.length);
              }}
            >
              {t.mostrar}
            </button>
          </>
        )}
        {acabou && (
          <>
            <p className={styles.placar}>
              {RARIDADES.toReversed().map((id) => {
                const quantas = cartas.filter((carta) => carta.raridade === id).length;
                return (
                  quantas > 0 && (
                    <span key={id} style={{ '--r': CORES_DAS_RARIDADES[id] } as CSSProperties}>
                      <b>{quantas}</b> {NOMES_DAS_RARIDADES[idioma][id]}
                    </span>
                  )
                );
              })}
            </p>
            {vendidas > 0 && (
              <p className={styles.vendidas}>{t.vendidas(vendidas.toLocaleString(locale))}</p>
            )}
            <ul className={styles.cartas} data-quantas={grupos.length > 6 ? 'muitas' : undefined}>
              {grupos.map(({ carta, vezes }, indice) => {
                const doCarro =
                  carta.tipo === 'peca' && carta.vendida === undefined ? noCarro?.(carta) : null;
                return (
                  <CartaQueSaiu
                    key={indice}
                    carta={carta}
                    vezes={vezes}
                    modelo={modelo}
                    aoVerCarro={aoVerCarro}
                    equipada={doCarro === 'sim' && carta.tipo === 'peca'}
                    ganho={doCarro === 'pode' && carta.tipo === 'peca' ? ganho?.(carta) : null}
                    aoEquipar={
                      doCarro === 'pode' && carta.tipo === 'peca'
                        ? () => aoEquipar?.(carta)
                        : undefined
                    }
                  />
                );
              })}
            </ul>
            {automatico && teveEspecial && giros.repetir !== null && (
              <p className={styles.aviso} role="status">
                {t.especial}
              </p>
            )}
            {aviso}
            <div className={styles.botoes}>
              {giros ? (
                <>
                  {seguir ? (
                    <button
                      type="button"
                      data-seguir
                      className={styles.outro}
                      onClick={() => giros.aoMudarAutomatico(false)}
                    >
                      {t.parar}
                      <i
                        className={styles.tempoDoAuto}
                        style={{ animationDuration: `${ENTRE_AS_LEVAS}ms` }}
                      />
                    </button>
                  ) : (
                    giros.repetir !== null && (
                      <button
                        type="button"
                        data-seguir
                        className={styles.outro}
                        onClick={aoAbrirOutro}
                      >
                        {giros.repetir}
                      </button>
                    )
                  )}
                  {!seguir && giros.repetir !== null && (
                    <label className={styles.auto}>
                      <input
                        type="checkbox"
                        role="switch"
                        checked={automatico}
                        onChange={(evento) => giros.aoMudarAutomatico(evento.target.checked)}
                      />
                      {t.auto}
                    </label>
                  )}
                </>
              ) : (
                restantes > 0 && (
                  <button type="button" data-seguir className={styles.outro} onClick={aoAbrirOutro}>
                    {t.outro(restantes)}
                  </button>
                )
              )}
              <button type="button" data-seguir className={styles.continuar} onClick={aoFechar}>
                {t.continuar}
              </button>
            </div>
          </>
        )}
      </div>
    </dialog>,
    document.body,
  );
}

/** Uma carta: a peça no carro da pessoa (ou o visual, ou o carro) e o que ela rendeu. */
function CartaQueSaiu({
  carta,
  modelo,
  vezes = 1,
  equipada = false,
  aoVerCarro,
  aoEquipar,
  ganho,
}: {
  carta: CartaAbertaDTO;
  modelo: ModeloDaEquipe;
  /** Quantas iguais saíram. */
  vezes?: number;
  equipada?: boolean;
  /** As ações só aparecem no resumo. */
  aoVerCarro?: ((id: string) => void) | undefined;
  aoEquipar?: (() => void) | undefined;
  ganho?: { id: Atributo | 'nota'; valor: number } | null | undefined;
}) {
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();
  const selo = seloDe(carta.tipo === 'carro' ? carta.id : '', carta.raridade);
  const doSelo = {
    raridade: NOMES_DAS_RARIDADES[idioma][selo],
    estrelas: ESTRELAS_DAS_RARIDADES[selo],
  };
  const daCarta = moldura(selo, CORES_DAS_RARIDADES[selo], styles.carta);
  const rara = indiceDaRaridade(carta.raridade) >= RARO;
  const conta = vezes > 1 && <b className={styles.vezes}>×{vezes}</b>;

  if (carta.tipo === 'cosmetico') {
    const { nome, classe } = cosmeticoNaTela(carta.id, idioma);
    return (
      <li {...daCarta} data-especial={rara || undefined}>
        {conta}
        <FrenteDaCarta {...doSelo} nome={nome} categoria={classe}>
          <ArteDoItem id={carta.id} classeDoAdesivo={styles.adesivo} />
        </FrenteDaCarta>
        <em data-novo={!carta.repetida || undefined}>
          {carta.repetida ? t.fragmentos(carta.fragmentos) : t.naColecao}
        </em>
        {!carta.repetida && (
          <Link to="/personalizar" state={{ usar: carta.id }} className={styles.usar}>
            {t.usar}
          </Link>
        )}
      </li>
    );
  }

  if (carta.tipo === 'carro') {
    const carro = carroPorId(carta.id);
    return (
      <li {...daCarta} data-especial={rara || undefined}>
        <FrenteDaCarta
          {...doSelo}
          nome={carro ? nomeDoCarro(carro, idioma) : ''}
          categoria={t.naGaragem}
        >
          {carro && (
            <img
              className={styles.carro}
              src={enderecoDoLado(modeloDoCarro({ equipe: carro.regra, veiculo: carro.veiculo }))}
              alt=""
              width={1200}
              height={360}
            />
          )}
        </FrenteDaCarta>
        <em data-novo>{t.carro}</em>
        {aoVerCarro && (
          <button type="button" className={styles.usar} onClick={() => aoVerCarro(carta.id)}>
            {t.verCarro}
          </button>
        )}
      </li>
    );
  }

  const categoria = carta.categoria as IdDaCategoria;
  const regra = regraDaCategoria(categoria).pecas.find((peca) => peca.id === carta.peca);
  return (
    <li {...daCarta} data-especial={rara || undefined}>
      {conta}
      <FrenteDaCarta
        {...doSelo}
        nome={nomeDaPeca(categoria, carta.peca, idioma)}
        categoria={nomeDaCategoria(categoria, idioma)}
        atributos={regra ? atributosDaCarta(regra, idioma, carta.raridade) : []}
      >
        <img src={arteDaPeca(modelo, categoria)} alt="" />
      </FrenteDaCarta>
      <em data-novo={(carta.resultado !== 'repetida' && carta.vendida === undefined) || undefined}>
        {carta.vendida !== undefined
          ? t.vendida(carta.vendida)
          : carta.resultado === 'nova'
            ? t.nova
            : carta.resultado === 'subiu'
              ? t.subiu
              : carta.cartas > 0
                ? t.cartas(carta.cartas)
                : t.fragmentos(carta.fragmentos)}
      </em>
      {ganho && (
        <span className={styles.equipada}>
          +{ganho.valor} {ganho.id === 'nota' ? t.nota : nomeDoAtributo(ganho.id, idioma)}
        </span>
      )}
      {equipada && <span className={styles.equipada}>{t.equipada}</span>}
      {aoEquipar && (
        <button type="button" className={styles.usar} onClick={aoEquipar}>
          {t.equipar}
        </button>
      )}
    </li>
  );
}
