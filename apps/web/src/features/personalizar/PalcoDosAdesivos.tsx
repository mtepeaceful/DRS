import type { DecalqueDTO } from '@drs/contracts';
import {
  type Dispatch,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { useTextos } from '../../shared/i18n/idioma';
import { arteDoDecalque } from '../garagem/arte-dos-decalques';
import type { Angulo, Garagem, Pintura } from '../garagem/cena';
import { FotoDoCarro } from '../garagem/FotoDoCarro';
import { temWebgl } from '../garagem/suporte';
import { Montagem3D } from '../montagem/Montagem3D';
import oficina from '../oficina/Oficina.module.css';
import { type AcaoNoVisual, MEIO_DO_CARRO } from './edicao';
import {
  adesivoEm,
  copiaNaTela,
  girarEAumentar,
  limitarGiro,
  limitarTamanho,
  type NaTela,
} from './gestos';
import styles from './Personalizar.module.css';
import { TEXTOS } from './textos';

/** Onde sobra pouco espaço livre, a câmera se afasta para o carro caber. */
const PROPORCAO_LARGA = 1.8;
const TELA_LARGA = 1000;
const LARGURA_DOS_PAINEIS = 560;
const DISTANCIA = 6.7;
/** Menos que isto (em px) é um toque, e não um arrasto. */
const TOQUE = 6;
/** Quanto a moldura fica para fora do adesivo, em px. */
const RESPIRO = 7;
/** O passo das setas do teclado, em px. */
const PASSO = 6;

interface Gesto {
  id: string;
  tipo: 'arrastar' | 'canto';
  dedos: Map<number, NaTela>;
  /** Como o adesivo estava quando estes dedos o pegaram, do lado que a pessoa vê. */
  inicio: DecalqueDTO;
  agora: DecalqueDTO;
  /** Do centro do adesivo até o dedo: ele não pula para baixo do dedo. */
  folga: NaTela;
  pegou: NaTela[];
  quadro: number;
}

export interface Olhar {
  angulo: Angulo;
  distancia: number;
}

interface Props {
  pintura: Pintura;
  descricao: string;
  camadas: readonly DecalqueDTO[];
  escolhida: number | null;
  /** Só na aba dos adesivos o toque pega neles; fora dela, gira o carro. */
  editando: boolean;
  /** De onde olhar a peça que está sendo trocada (sem: a vista do carro inteiro). */
  olhar?: Olhar | undefined;
  nomeDe: (arte: string) => string;
  despachar: Dispatch<AcaoNoVisual>;
  /** Entrega o palco 3D para as ferramentas (foto, peças soltas, comparar). */
  aoPalco?: (garagem: Garagem | null) => void;
  pertoDoVolante?: boolean;
  telaCheia?: 'estudio' | 'claro' | 'transparente' | null;
  children?: ReactNode;
}

/** A proporção (largura ÷ altura) de cada desenho em uso, conforme chegam. */
function useProporcoes(camadas: readonly DecalqueDTO[]) {
  const [proporcoes, setProporcoes] = useState<ReadonlyMap<string, number>>(new Map());
  const artes = [...new Set(camadas.map(({ arte }) => arte))].sort().join(' ');

  useEffect(() => {
    let saiu = false;
    for (const arte of artes.split(' ').filter(Boolean)) {
      arteDoDecalque(arte)
        .then(({ width, height }) => {
          if (!saiu) setProporcoes((antes) => new Map(antes).set(arte, width / height));
        })
        .catch(() => undefined);
    }
    return () => {
      saiu = true;
    };
  }, [artes]);

  return useCallback((arte: string) => proporcoes.get(arte) ?? 2, [proporcoes]);
}

/** O carro em 3D: pega, arrasta, gira e aumenta o adesivo direto nele. */
export function PalcoDosAdesivos({
  pintura,
  descricao,
  camadas,
  escolhida,
  editando,
  olhar,
  nomeDe,
  despachar,
  aoPalco,
  pertoDoVolante = false,
  telaCheia = null,
  children,
}: Props) {
  const t = useTextos(TEXTOS);
  const [em3d] = useState(temWebgl);
  const palco = useRef<HTMLDivElement>(null);
  const moldura = useRef<HTMLDivElement>(null);
  const linha = useRef<SVGPolygonElement>(null);
  const tirar = useRef<HTMLButtonElement>(null);
  const canto = useRef<HTMLButtonElement>(null);
  const gesto = useRef<Gesto | null>(null);
  const vazio = useRef<NaTela | null>(null);
  const contador = useRef(0);
  const [garagem, setGaragem] = useState<Garagem | null>(null);
  const proporcaoDe = useProporcoes(camadas);
  const camada = escolhida === null ? undefined : camadas[escolhida];

  const montar = useCallback(
    (pronta: Garagem | null) => {
      pronta?.fundo('transparente');
      setGaragem(pronta);
      aoPalco?.(pronta);
    },
    [aoPalco],
  );

  const enquadrar = useCallback(() => {
    const { clientWidth = 1, clientHeight = 1 } = palco.current ?? {};
    const livre = clientWidth < TELA_LARGA ? clientWidth : clientWidth - LARGURA_DOS_PAINEIS;
    const afastar = Math.max(1, PROPORCAO_LARGA / (livre / Math.max(1, clientHeight)));
    const { angulo, distancia } = olhar ?? { angulo: 'vitrine' as const, distancia: DISTANCIA };
    garagem?.vista(angulo, distancia * afastar);
  }, [garagem, olhar]);

  useEffect(enquadrar, [enquadrar]);

  // Adesivo que chega num lado que a câmera não vê: ela volta para a vista do começo.
  const quantos = useRef(camadas.length);
  useEffect(() => {
    const chegou = camadas.length > quantos.current;
    quantos.current = camadas.length;
    const nova = camadas.at(-1);
    if (chegou && nova && garagem && !copiaNaTela(nova, 1, garagem.projetar)) enquadrar();
  }, [camadas, garagem, enquadrar]);

  // A moldura segue o adesivo a cada quadro, sem passar pelo React.
  useEffect(() => {
    if (!editando || !camada || !garagem) return;
    const caixa = moldura.current;
    const proporcao = proporcaoDe(camada.arte);
    let quadro = 0;
    const seguir = () => {
      quadro = requestAnimationFrame(seguir);
      const visivel = garagem.carregando()
        ? null
        : copiaNaTela(camada, proporcao, garagem.projetar);
      if (caixa) caixa.style.visibility = visivel ? 'visible' : 'hidden';
      if (!visivel) return;
      const centro = garagem.projetar(visivel.camada.ponto);
      const cantos = visivel.cantos.map(({ x, y }) => {
        const longe = Math.max(1, Math.hypot(x - centro.x, y - centro.y));
        const fora = 1 + RESPIRO / longe;
        return { x: centro.x + (x - centro.x) * fora, y: centro.y + (y - centro.y) * fora };
      });
      linha.current?.setAttribute('points', cantos.map(({ x, y }) => `${x},${y}`).join(' '));
      const por = (botao: HTMLElement | null, onde: NaTela | undefined) => {
        if (botao && onde) botao.style.transform = `translate(${onde.x}px, ${onde.y}px)`;
      };
      por(tirar.current, cantos[0]);
      por(canto.current, cantos[2]);
    };
    seguir();
    return () => cancelAnimationFrame(quadro);
  }, [editando, camada, garagem, proporcaoDe]);

  /** O centro do adesivo nas medidas da janela, como as dos dedos. */
  function centroDe(adesivo: DecalqueDTO): NaTela {
    const caixa = palco.current?.getBoundingClientRect();
    const { x = 0, y = 0 } = garagem?.projetar(adesivo.ponto) ?? {};
    return { x: x + (caixa?.left ?? 0), y: y + (caixa?.top ?? 0) };
  }

  /** Os dedos mudaram (entrou ou saiu um): a conta recomeça de onde está. */
  function recomecar(atual: Gesto) {
    atual.inicio = atual.agora;
    atual.pegou = [...atual.dedos.values()];
    const [dedo] = atual.pegou;
    const centro = centroDe(atual.agora);
    if (dedo) atual.folga = { x: dedo.x - centro.x, y: dedo.y - centro.y };
  }

  function comecar(evento: PointerEvent, tipo: Gesto['tipo'], inicio: DecalqueDTO) {
    contador.current += 1;
    const dedo = { x: evento.clientX, y: evento.clientY };
    const novo: Gesto = {
      id: `gesto-${contador.current}`,
      tipo,
      dedos: new Map([[evento.pointerId, dedo]]),
      inicio,
      agora: inicio,
      folga: { x: 0, y: 0 },
      pegou: [],
      quadro: 0,
    };
    recomecar(novo);
    gesto.current = novo;
    garagem?.prenderCamera(true);
    palco.current?.setPointerCapture(evento.pointerId);
    evento.stopPropagation();
  }

  function aplicar(atual: Gesto) {
    atual.quadro = 0;
    const [dedo, segundo] = [...atual.dedos.values()];
    const [pegou, pegouOSegundo] = atual.pegou;
    if (!garagem || !dedo || !pegou) return;

    let mudanca: Partial<DecalqueDTO>;
    if (atual.tipo === 'canto') {
      const centro = centroDe(atual.inicio);
      mudanca = girarEAumentar(
        atual.inicio,
        { antes: centro, agora: centro },
        { antes: pegou, agora: dedo },
      );
    } else if (segundo && pegouOSegundo) {
      mudanca = girarEAumentar(
        atual.inicio,
        { antes: pegou, agora: dedo },
        { antes: pegouOSegundo, agora: segundo },
      );
    } else {
      // Fora do carro (ou em cima do pneu), o adesivo espera onde estava.
      mudanca = garagem.tocar(emTela(dedo, atual.folga)) ?? {};
    }
    mexer(atual, mudanca);
  }

  function mexer(atual: Pick<Gesto, 'id' | 'inicio' | 'agora'>, mudanca: Partial<DecalqueDTO>) {
    const agora = { ...atual.agora, ...mudanca };
    atual.agora = agora;
    const { ponto, normal, tamanho, giro } = agora;
    // Em cima do bico os dois lados se encontram: ali fica um só.
    const espelhado = atual.inicio.espelhado && Math.abs(ponto[2]) > MEIO_DO_CARRO;
    despachar({
      tipo: 'mexer',
      mudanca: { ponto, normal, tamanho, giro, espelhado },
      gesto: atual.id,
    });
  }

  function aoPegar(evento: PointerEvent<HTMLDivElement>) {
    if (!editando || !garagem || evento.button > 0) return;
    if ((evento.target as Element).closest('button, label')) return;
    const atual = gesto.current;

    if (atual) {
      // O segundo dedo gira e aumenta; os outros não contam.
      evento.stopPropagation();
      if (atual.tipo === 'arrastar' && atual.dedos.size < 2) {
        atual.dedos.set(evento.pointerId, { x: evento.clientX, y: evento.clientY });
        palco.current?.setPointerCapture(evento.pointerId);
        recomecar(atual);
      }
      return;
    }
    const toque = garagem.tocar(evento);
    const achado = toque && adesivoEm(camadas, proporcaoDe, toque);
    if (!achado) {
      vazio.current = { x: evento.clientX, y: evento.clientY };
      return;
    }
    if (achado.indice !== escolhida) despachar({ tipo: 'escolher', camada: achado.indice });
    comecar(evento, 'arrastar', achado.camada);
  }

  function aoPuxarOCanto(evento: PointerEvent) {
    const visivel =
      camada && garagem && copiaNaTela(camada, proporcaoDe(camada.arte), garagem.projetar);
    if (visivel && evento.button === 0) comecar(evento, 'canto', visivel.camada);
  }

  function aoMover(evento: PointerEvent) {
    const atual = gesto.current;
    if (!atual?.dedos.has(evento.pointerId)) return;
    atual.dedos.set(evento.pointerId, { x: evento.clientX, y: evento.clientY });
    if (!atual.quadro) atual.quadro = requestAnimationFrame(() => aplicar(atual));
  }

  function aoSoltar(evento: PointerEvent) {
    const atual = gesto.current;
    if (atual?.dedos.has(evento.pointerId)) {
      if (atual.quadro) {
        cancelAnimationFrame(atual.quadro);
        aplicar(atual);
      }
      atual.dedos.delete(evento.pointerId);
      if (atual.dedos.size > 0) {
        recomecar(atual);
        return;
      }
      gesto.current = null;
      garagem?.prenderCamera(false);
      return;
    }
    const comeco = vazio.current;
    vazio.current = null;
    if (
      comeco &&
      escolhida !== null &&
      Math.hypot(evento.clientX - comeco.x, evento.clientY - comeco.y) < TOQUE
    ) {
      despachar({ tipo: 'escolher', camada: null });
    }
  }

  function aoTeclar(evento: KeyboardEvent) {
    const visivel =
      camada && garagem && copiaNaTela(camada, proporcaoDe(camada.arte), garagem.projetar);
    if (!visivel || evento.ctrlKey || evento.metaKey || evento.altKey) return;
    const atual = visivel.camada;
    const andar = (x: number, y: number) =>
      garagem.tocar(emTela(centroDe(atual), { x: -x * PASSO, y: -y * PASSO })) ?? {};
    const teclas: Record<string, () => Partial<DecalqueDTO>> = {
      ArrowLeft: () => andar(-1, 0),
      ArrowRight: () => andar(1, 0),
      ArrowUp: () => andar(0, -1),
      ArrowDown: () => andar(0, 1),
      '+': () => ({ tamanho: limitarTamanho(atual.tamanho * 1.06) }),
      '=': () => ({ tamanho: limitarTamanho(atual.tamanho * 1.06) }),
      '-': () => ({ tamanho: limitarTamanho(atual.tamanho / 1.06) }),
      // Passo maior que o ímã dos ângulos retos, para sair deles.
      '<': () => ({ giro: limitarGiro(atual.giro + 6) }),
      ',': () => ({ giro: limitarGiro(atual.giro + 6) }),
      '>': () => ({ giro: limitarGiro(atual.giro - 6) }),
      '.': () => ({ giro: limitarGiro(atual.giro - 6) }),
    };
    if (evento.key === 'Delete' || evento.key === 'Backspace') {
      evento.preventDefault();
      despachar({ tipo: 'apagar' });
      return;
    }
    const mudanca = teclas[evento.key]?.();
    if (!mudanca) return;
    evento.preventDefault();
    mexer({ id: `teclado-${escolhida}`, inicio: atual, agora: atual }, mudanca);
  }

  /** Perto de um adesivo escolhido, a câmera mira nele. */
  const aproximar = (fator: number) =>
    garagem?.aproximar(fator, fator < 1 && editando ? camada?.ponto : undefined);

  return (
    <div
      ref={palco}
      className={`${oficina.palco} ${styles.palco}`}
      data-editando={editando || undefined}
      // A roda do mouse rola a página, em vez de aproximar o carro.
      onWheelCapture={(evento) => evento.stopPropagation()}
      onPointerDownCapture={aoPegar}
      onPointerMove={aoMover}
      onPointerUp={aoSoltar}
      onPointerCancel={aoSoltar}
    >
      {em3d ? (
        <Montagem3D
          pintura={pintura}
          girando={false}
          descricao={descricao}
          className={styles.cena}
          aoMontar={montar}
          pertoDoVolante={pertoDoVolante}
          telaCheia={telaCheia}
        >
          {children}
        </Montagem3D>
      ) : (
        <FotoDoCarro modelo={pintura.modelo} />
      )}
      {garagem && (
        <div className={styles.zoom}>
          <button type="button" aria-label={t.aproximar} onClick={() => aproximar(0.65)}>
            +
          </button>
          <button type="button" aria-label={t.afastar} onClick={() => aproximar(1 / 0.65)}>
            −
          </button>
        </div>
      )}
      {editando && camada && garagem && (
        <>
          <div ref={moldura} className={styles.moldura} style={{ visibility: 'hidden' }}>
            <svg aria-hidden="true">
              <polygon ref={linha} />
            </svg>
            <button
              ref={tirar}
              type="button"
              className={styles.tirarDaqui}
              aria-label={t.tirar(nomeDe(camada.arte))}
              onClick={() => despachar({ tipo: 'apagar' })}
            >
              ×
            </button>
            <button
              ref={canto}
              type="button"
              className={styles.canto}
              aria-label={t.ajustar(nomeDe(camada.arte))}
              onPointerDown={aoPuxarOCanto}
              onKeyDown={aoTeclar}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 6l12 12M6 11V6h5M18 13v5h-5" />
              </svg>
            </button>
          </div>
          <p className={styles.dica}>
            <span>{t.dica}</span>
            <span>{t.dicaNoToque}</span>
          </p>
        </>
      )}
    </div>
  );
}

function emTela({ x, y }: NaTela, folga: NaTela) {
  return { clientX: x - folga.x, clientY: y - folga.y };
}
