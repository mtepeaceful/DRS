import {
  type AberturaDTO,
  type Bau as TipoDoBau,
  carroPorId,
  type CartaAbertaDTO,
  type CartaDePecaDTO,
  COSMETICO_DO_SENNA,
  type IdDaCategoria,
  indiceDaRaridade,
  nomeDoCarro,
} from '@drs/contracts';
import { type CSSProperties, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router';
import { useIdioma, useTextos } from '../../shared/i18n/idioma';
import { useDemorou } from '../../shared/lib/useDemorou';
import { enderecoDoLado } from '../garagem/arquivos';
import { modeloDoCarro, type ModeloDaEquipe } from '../garagem/modelos';
import { preferePoucoMovimento } from '../garagem/suporte';
import styles from './AberturaDoBau.module.css';
import { Bau } from './Bau';
import {
  CORES_DAS_RARIDADES,
  CORES_DOS_BAUS,
  fotoDaPeca,
  nomeDaCategoria,
  nomeDaPeca,
  NOMES_DAS_RARIDADES,
  NOMES_DOS_BAUS,
} from './cartas';
import { ArteDoItem } from '../personalizar/ArteDoItem';
import { cosmeticoNaTela } from './cosmeticos';
import { RevelacaoDoSenna } from './RevelacaoDoSenna';

const TEXTOS = {
  pt: {
    nova: 'PEÇA NOVA!',
    subiu: 'FICOU MAIS FORTE!',
    cartas: (n: number) => (n === 1 ? '+1 carta' : `+${n} cartas`),
    vendida: (n: number) => `Vendida · +${n} CR`,
    fragmentos: (n: number) => `+${n} ◆`,
    naColecao: 'NOVO ITEM!',
    carro: 'CARRO NOVO!',
    naGaragem: 'Já está na sua coleção',
    usar: 'Usar agora',
    garantida: 'Garantida',
    guardada: (carro: string) =>
      `Não coube no teto do carro "${carro}". Ela está guardada: troque quando quiser.`,
    continuar: 'Continuar',
    outro: (n: number) => `Abrir outro (${n})`,
    mostrar: 'Mostrar tudo',
    verCarro: 'Ver meu carro',
    equipar: 'Equipar',
    demorou: 'Está demorando mais que o normal.',
    demorouDica: 'Se o baú sair da lista, ele abriu: os prêmios já são seus.',
    fechar: 'Fechar',
    conferir: 'Ver de novo',
  },
  en: {
    nova: 'NEW PART!',
    subiu: 'IT GOT STRONGER!',
    cartas: (n: number) => (n === 1 ? '+1 card' : `+${n} cards`),
    vendida: (n: number) => `Sold · +${n} CR`,
    fragmentos: (n: number) => `+${n} ◆`,
    naColecao: 'NEW ITEM!',
    carro: 'NEW CAR!',
    naGaragem: 'Already in your collection',
    usar: 'Use it now',
    garantida: 'Guaranteed',
    guardada: (carro: string) =>
      `It did not fit the cost cap of "${carro}". It is stored: swap it whenever you like.`,
    continuar: 'Continue',
    outro: (n: number) => `Open another (${n})`,
    mostrar: 'Show all',
    verCarro: 'See my car',
    equipar: 'Equip',
    demorou: 'This is taking longer than usual.',
    demorouDica: 'If the crate leaves the list, it opened: the prizes are already yours.',
    fechar: 'Close',
    conferir: 'Check again',
  },
};

/** O baú treme por este tempo e as cartas saem com este intervalo (ms). */
const TEMPO_DO_TREMOR = 900;
const ENTRE_AS_CARTAS = 380;

interface Props {
  bau: TipoDoBau;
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
  podeEquipar?: (carta: CartaDePecaDTO) => boolean;
  aoEquipar?: (carta: CartaDePecaDTO) => void;
}

/** O momento do baú: ele treme, abre e solta as cartas uma a uma, a melhor por último. */
export function AberturaDoBau({
  bau,
  abertura,
  modelo,
  restantes,
  aoAbrirOutro,
  aoFechar,
  aoConferir,
  aoVerCarro,
  podeEquipar,
  aoEquipar,
}: Props) {
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();
  const janela = useRef<HTMLDialogElement>(null);
  const [calmo] = useState(preferePoucoMovimento);
  const [tremeu, setTremeu] = useState(calmo);
  const [viradas, setViradas] = useState(0);
  const [sennaVisto, setSennaVisto] = useState(false);
  const cartas = useMemo(
    () =>
      [...(abertura?.cartas ?? [])].sort(
        (a, b) => indiceDaRaridade(a.raridade) - indiceDaRaridade(b.raridade),
      ),
    [abertura],
  );
  const demorou = useDemorou(abertura === null);
  const aberto = tremeu && abertura !== null;
  const visiveis = !aberto ? 0 : calmo ? cartas.length : viradas;
  const acabou = aberto && visiveis >= cartas.length;
  const saiuOSenna = cartas.some(
    (carta) => carta.tipo === 'cosmetico' && carta.id === COSMETICO_DO_SENNA && !carta.repetida,
  );
  const melhor = cartas.at(-1)?.raridade ?? 'comum';

  useEffect(() => {
    const elemento = janela.current;
    if (!elemento || elemento.open) return;
    // showModal deixa o resto da página fora do teclado e do leitor de tela.
    if (typeof elemento.showModal === 'function') elemento.showModal();
    else elemento.setAttribute('open', '');
  }, []);

  useEffect(() => {
    if (tremeu) return;
    const relogio = window.setTimeout(() => setTremeu(true), TEMPO_DO_TREMOR);
    return () => window.clearTimeout(relogio);
  }, [tremeu]);

  useEffect(() => {
    if (!aberto || visiveis >= cartas.length) return;
    const relogio = window.setTimeout(() => setViradas((quantas) => quantas + 1), ENTRE_AS_CARTAS);
    return () => window.clearTimeout(relogio);
  }, [aberto, visiveis, cartas.length]);

  useEffect(() => {
    if (acabou) janela.current?.querySelector<HTMLElement>('[data-seguir]')?.focus();
  }, [acabou, sennaVisto]);

  return createPortal(
    <dialog
      ref={janela}
      className={styles.janela}
      aria-label={NOMES_DOS_BAUS[idioma][bau]}
      style={
        { '--cor': acabou ? CORES_DAS_RARIDADES[melhor] : CORES_DOS_BAUS[bau] } as CSSProperties
      }
      onCancel={(evento) => {
        evento.preventDefault();
        if (acabou || demorou) aoFechar();
      }}
      onClick={() => {
        // Tocar em qualquer lugar mostra o resto das cartas na hora.
        if (aberto && !acabou) setViradas(cartas.length);
      }}
    >
      <div className={styles.raios} data-aceso={aberto || undefined} aria-hidden="true" />
      {acabou && saiuOSenna && !sennaVisto && (
        <RevelacaoDoSenna aoFechar={() => setSennaVisto(true)} />
      )}
      <div className={styles.conteudo}>
        <div className={aberto ? styles.bauPequeno : styles.bauTremendo}>
          <Bau tipo={bau} aberto={aberto} />
        </div>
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
        {aberto && (
          <ul className={styles.cartas} data-quantas={cartas.length > 6 ? 'muitas' : undefined}>
            {cartas.slice(0, visiveis).map((carta, indice) => (
              <CartaQueSaiu
                key={indice}
                carta={carta}
                modelo={modelo}
                aoVerCarro={acabou ? aoVerCarro : undefined}
                aoEquipar={
                  acabou &&
                  carta.tipo === 'peca' &&
                  carta.vendida === undefined &&
                  podeEquipar?.(carta)
                    ? () => aoEquipar?.(carta)
                    : undefined
                }
              />
            ))}
          </ul>
        )}
        {aberto && !acabou && (
          <button type="button" className={styles.pular} onClick={() => setViradas(cartas.length)}>
            {t.mostrar}
          </button>
        )}
        {acabou && (
          <div className={styles.botoes}>
            {restantes > 0 && (
              <button type="button" data-seguir className={styles.outro} onClick={aoAbrirOutro}>
                {t.outro(restantes)}
              </button>
            )}
            <button type="button" data-seguir className={styles.continuar} onClick={aoFechar}>
              {t.continuar}
            </button>
          </div>
        )}
      </div>
    </dialog>,
    document.body,
  );
}

/** Uma carta virada: a peça no carro da pessoa (ou o cosmético) e o que ela rendeu. */
function CartaQueSaiu({
  carta,
  modelo,
  aoVerCarro,
  aoEquipar,
}: {
  carta: CartaAbertaDTO;
  modelo: ModeloDaEquipe;
  /** As ações só aparecem quando todas as cartas saíram. */
  aoVerCarro: ((id: string) => void) | undefined;
  aoEquipar: (() => void) | undefined;
}) {
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();
  const estilo = { '--r': CORES_DAS_RARIDADES[carta.raridade] } as CSSProperties;
  const especial = indiceDaRaridade(carta.raridade) >= indiceDaRaridade('epica');
  const raridade = NOMES_DAS_RARIDADES[idioma][carta.raridade];

  if (carta.tipo === 'cosmetico') {
    const { nome, classe } = cosmeticoNaTela(carta.id, idioma);
    return (
      <li className={styles.carta} data-especial={especial || undefined} style={estilo}>
        <ArteDoItem id={carta.id} classeDoAdesivo={styles.adesivo} />
        <small className={styles.raridade}>{raridade}</small>
        <strong>{nome}</strong>
        <span className={styles.onde}>{classe}</span>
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
      <li className={styles.carta} data-especial={especial || undefined} style={estilo}>
        {carro && (
          <img
            className={styles.carro}
            src={enderecoDoLado(modeloDoCarro({ equipe: carro.regra, veiculo: carro.veiculo }))}
            alt=""
            width={1200}
            height={360}
          />
        )}
        <small className={styles.raridade}>{raridade}</small>
        <strong>{carro && nomeDoCarro(carro, idioma)}</strong>
        <span className={styles.onde}>{t.naGaragem}</span>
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
  return (
    <li className={styles.carta} data-especial={especial || undefined} style={estilo}>
      <img src={fotoDaPeca(modelo, categoria)} alt="" width={420} height={263} />
      <small className={styles.raridade}>{raridade}</small>
      <strong>{nomeDaPeca(categoria, carta.peca, idioma)}</strong>
      <span className={styles.onde}>{nomeDaCategoria(categoria, idioma)}</span>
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
      {carta.guardada && <span className={styles.aviso}>{t.guardada(carta.guardada)}</span>}
      {aoEquipar && (
        <button type="button" className={styles.usar} onClick={aoEquipar}>
          {t.equipar}
        </button>
      )}
    </li>
  );
}
