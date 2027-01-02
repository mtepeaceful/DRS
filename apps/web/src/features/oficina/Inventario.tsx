import {
  type AutovendaDTO,
  autovendaDe,
  cartasDaPeca,
  type CarteiraDTO,
  type CategoriaDasPecas,
  classeDaCategoria,
  type ClasseDasPecas,
  CLASSES_DAS_PECAS,
  espacoDoInventario,
  indiceDaRaridade,
  type ItemDaVendaDTO,
  oficinaDe,
  valorDoItem,
} from '@drs/contracts';
import { FrenteDaCarta } from '../../shared/ui/carta/Carta';
import { moldura } from '../../shared/ui/carta/moldura';
import { useState } from 'react';
import { useIdioma, useLocale, useTextos } from '../../shared/i18n/idioma';
import { useConfirmar } from '../../shared/ui/Confirmar';
import type { ModeloDaEquipe } from '../garagem/modelos';
import { formatarCreditos } from '../montagem/loja';
import type { PecaNaTela } from './carro-da-garagem';
import {
  arteDaPeca,
  atributosDaCarta,
  CORES_DAS_RARIDADES,
  ESTRELAS_DAS_RARIDADES,
  nomeDaCategoria,
  nomeDaPeca,
  NOMES_DAS_CLASSES,
  NOMES_DAS_RARIDADES,
} from './cartas';
import styles from './Inventario.module.css';
import oficina from './Oficina.module.css';
import { VendaAutomatica } from './VendaAutomatica';

const TEXTOS = {
  pt: {
    titulo: 'Inventário',
    espaco: (usado: number, limite: number) => `${usado} de ${limite} lugares ocupados`,
    cheio: 'Cheio! Venda peças para abrir baús e ganhar mais.',
    semLimite: 'No god mode não há limite.',
    conta: 'Peças nos seus carros não ocupam lugar.',
    tudo: 'Tudo',
    filtro: 'Mostrar',
    ordem: 'Ordenar',
    raras: 'Mais raras',
    piores: 'Mais fracas',
    repetidas: 'Mais repetidas',
    vazio: 'Nada aqui. Abra um baú para ganhar peças!',
    nivel: (n: number) => `Nível ${n}`,
    vezes: (n: number) => (n === 1 ? '1 repetida' : `${n} repetidas`),
    noCarro: 'No carro',
    toque: 'Toque nas peças que quer vender.',
    escolher: (n: number) => `Escolher repetidas (${n})`,
    limpar: 'Limpar',
    escolhidas: (n: number) => (n === 1 ? '1 escolhida' : `${n} escolhidas`),
    quantas: (n: number) => `Vender ${n}`,
    venderRepetidas: (n: number) => (n === 1 ? 'Vender 1 repetida' : `Vender ${n} repetidas`),
    venderPecas: (n: number) => (n === 1 ? 'Vender a peça' : `Vender ${n} peças`),
    emUso: 'Peça que está num carro não se vende.',
    pergunta: (n: number) => (n === 1 ? 'Vender esta peça?' : `Vender ${n} peças?`),
    perde: (valor: string) => `Você recebe ${valor}. O nível e as repetidas vão junto.`,
    sim: (valor: string) => `Vender por ${valor}`,
  },
  en: {
    titulo: 'Inventory',
    espaco: (usado: number, limite: number) => `${usado} of ${limite} slots used`,
    cheio: 'Full! Sell parts to open crates and win more.',
    semLimite: 'God mode has no limit.',
    conta: 'Parts on your cars take no slot.',
    tudo: 'All',
    filtro: 'Show',
    ordem: 'Sort',
    raras: 'Rarest',
    piores: 'Weakest',
    repetidas: 'Most spares',
    vazio: 'Nothing here. Open a crate to win parts!',
    nivel: (n: number) => `Level ${n}`,
    vezes: (n: number) => (n === 1 ? '1 spare' : `${n} spares`),
    noCarro: 'On a car',
    toque: 'Tap the parts you want to sell.',
    escolher: (n: number) => `Pick spares (${n})`,
    limpar: 'Clear',
    escolhidas: (n: number) => `${n} picked`,
    quantas: (n: number) => `Sell ${n}`,
    venderRepetidas: (n: number) => (n === 1 ? 'Sell 1 spare' : `Sell ${n} spares`),
    venderPecas: (n: number) => (n === 1 ? 'Sell the part' : `Sell ${n} parts`),
    emUso: 'A part that is on a car cannot be sold.',
    pergunta: (n: number) => (n === 1 ? 'Sell this part?' : `Sell ${n} parts?`),
    perde: (valor: string) => `You get ${valor}. Its level and spares go too.`,
    sim: (valor: string) => `Sell for ${valor}`,
  },
};

const ORDENS = ['raras', 'piores', 'repetidas'] as const;
type Ordem = (typeof ORDENS)[number];

interface Item extends PecaNaTela {
  repetidas: number;
  emUso: boolean;
}

interface Props {
  carteira: CarteiraDTO;
  categorias: readonly { id: CategoriaDasPecas; pecas: readonly PecaNaTela[] }[];
  nosCarros: ReadonlySet<string>;
  modelo: ModeloDaEquipe;
  ocupado: boolean;
  aoVender: (itens: ItemDaVendaDTO[], valor: number) => void;
  aoMudarAutovenda: (autovenda: AutovendaDTO) => void;
}

/** Quanto mais alto, melhor: a raridade manda e o nível desempata. */
function forca({ raridade, nivel = 0 }: Item) {
  return indiceDaRaridade(raridade) * 10 + nivel;
}

const COMPARAR: Record<Ordem, (a: Item, b: Item) => number> = {
  raras: (a, b) => forca(b) - forca(a) || b.repetidas - a.repetidas,
  piores: (a, b) => forca(a) - forca(b) || b.repetidas - a.repetidas,
  repetidas: (a, b) => b.repetidas - a.repetidas || forca(a) - forca(b),
};

/** Tudo o que a pessoa tem num lugar só: o espaço, as peças, a venda e a venda automática. */
export function Inventario({
  carteira,
  categorias,
  nosCarros,
  modelo,
  ocupado,
  aoVender,
  aoMudarAutovenda,
}: Props) {
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();
  const locale = useLocale();
  const [filtro, setFiltro] = useState<ClasseDasPecas | null>(null);
  const [ordem, setOrdem] = useState<Ordem>('raras');
  const [marcadas, setMarcadas] = useState<ReadonlySet<string>>(new Set());
  /** Quantas repetidas sair, quando só uma peça está escolhida (null: todas). */
  const [quantas, setQuantas] = useState<number | null>(null);
  const [janela, confirmar] = useConfirmar();

  const { inventario } = carteira;
  const { usado, limite, cheio: lotado } = espacoDoInventario(inventario, nosCarros);
  const semLimite = carteira.godMode;
  const cheio = lotado && !semLimite;
  const estado = oficinaDe(inventario);
  const itens: Item[] = categorias.flatMap(({ pecas }) =>
    pecas
      .filter(({ nivel }) => nivel !== undefined)
      .map((peca) => ({
        ...peca,
        repetidas: cartasDaPeca(estado, peca.chave),
        emUso: nosCarros.has(peca.chave),
      })),
  );
  const visiveis = itens
    .filter(({ categoria }) => filtro === null || classeDaCategoria(categoria) === filtro)
    .sort(COMPARAR[ordem]);
  const escolhidas = itens.filter(({ chave }) => marcadas.has(chave));
  const [unica] = escolhidas.length === 1 ? escolhidas : [];
  const quantasDaUnica = unica && Math.min(quantas ?? unica.repetidas, unica.repetidas);

  const asRepetidas = escolhidas
    .map(({ chave, repetidas }) => ({
      chave,
      repetidas: quantasDaUnica ?? repetidas,
      inteira: false,
    }))
    .filter(({ repetidas }) => repetidas > 0);
  const asPecas = escolhidas
    .filter(({ emUso }) => !emUso)
    .map(({ chave }) => ({ chave, repetidas: 0, inteira: true }));
  const total = asRepetidas.reduce((soma, { repetidas }) => soma + repetidas, 0);
  const valorDe = (venda: ItemDaVendaDTO[]) =>
    venda.reduce((soma, item) => soma + valorDoItem(inventario, item), 0);
  const cr = (valor: number) => formatarCreditos(valor, locale);

  // As repetidas do que está nos carros ainda servem para melhorar: ficam de fora.
  const comRepetidas = visiveis.filter(({ repetidas, emUso }) => repetidas > 0 && !emUso);
  const sobrando = comRepetidas.reduce((soma, { repetidas }) => soma + repetidas, 0);

  function marcar(chaves: ReadonlySet<string>) {
    setQuantas(null);
    setMarcadas(chaves);
  }

  function alternar(chave: string) {
    const novas = new Set(marcadas);
    if (!novas.delete(chave)) novas.add(chave);
    marcar(novas);
  }

  function vender(venda: ItemDaVendaDTO[]) {
    aoVender(venda, valorDe(venda));
    marcar(new Set());
  }

  async function venderPecas() {
    const valor = cr(valorDe(asPecas));
    const sim = await confirmar({
      titulo: t.pergunta(asPecas.length),
      texto: (
        <>
          <p>{asPecas.map(({ chave }) => nomeDaChave(chave)).join(', ')}</p>
          <p>{t.perde(valor)}</p>
        </>
      ),
      confirmar: t.sim(valor),
      perigo: true,
    });
    if (sim) vender(asPecas);
  }

  function nomeDaChave(chave: string) {
    const item = itens.find((outro) => outro.chave === chave);
    return item ? nomeDaPeca(item.categoria, item.peca.id, idioma) : chave;
  }

  return (
    <>
      <section className={styles.lista} aria-label={t.titulo}>
        <div className={styles.controles}>
          <div role="group" aria-label={t.filtro}>
            <button type="button" aria-pressed={filtro === null} onClick={() => setFiltro(null)}>
              {t.tudo}
            </button>
            {CLASSES_DAS_PECAS.map(({ id }) => (
              <button
                key={id}
                type="button"
                aria-pressed={filtro === id}
                onClick={() => setFiltro(id)}
              >
                {NOMES_DAS_CLASSES[idioma][id]}
              </button>
            ))}
          </div>
          <label>
            {t.ordem}
            <select value={ordem} onChange={(evento) => setOrdem(evento.target.value as Ordem)}>
              {ORDENS.map((id) => (
                <option key={id} value={id}>
                  {t[id]}
                </option>
              ))}
            </select>
          </label>
        </div>
        {visiveis.length === 0 ? (
          <p className={oficina.vazio}>{t.vazio}</p>
        ) : (
          <ul className={styles.itens}>
            {visiveis.map(({ chave, categoria, peca, nivel, raridade, repetidas, emUso }) => (
              <li key={chave}>
                <button
                  type="button"
                  {...moldura(raridade, CORES_DAS_RARIDADES[raridade], styles.item)}
                  aria-pressed={marcadas.has(chave)}
                  onClick={() => alternar(chave)}
                >
                  <FrenteDaCarta
                    raridade={NOMES_DAS_RARIDADES[idioma][raridade]}
                    estrelas={ESTRELAS_DAS_RARIDADES[raridade]}
                    nome={nomeDaPeca(categoria, peca.id, idioma)}
                    categoria={nomeDaCategoria(categoria, idioma)}
                    atributos={atributosDaCarta(peca, idioma, raridade, nivel)}
                  >
                    <img src={arteDaPeca(modelo, categoria)} alt="" loading="lazy" />
                  </FrenteDaCarta>
                  <span className={styles.nivel}>{t.nivel(nivel ?? 1)}</span>
                  {emUso && <span className={styles.emUso}>{t.noCarro}</span>}
                  {repetidas > 0 && (
                    <b className={styles.vezes} title={t.vezes(repetidas)}>
                      <span aria-hidden="true">+{repetidas}</span>
                      <span className={oficina.escondido}>{t.vezes(repetidas)}</span>
                    </b>
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <aside className={styles.lado}>
        <div className={styles.espaco} data-cheio={cheio || undefined}>
          <p>
            <b>{usado}</b>
            {!semLimite && `/${limite}`}
          </p>
          {!semLimite && (
            <progress max={limite} value={usado} aria-label={t.espaco(usado, limite)} />
          )}
          <small role={cheio ? 'status' : undefined}>
            {semLimite ? t.semLimite : cheio ? t.cheio : t.conta}
          </small>
        </div>

        {escolhidas.length === 0 ? (
          <>
            <p className={oficina.aviso}>{t.toque}</p>
            {sobrando > 0 && (
              <button
                type="button"
                className={oficina.dourado}
                onClick={() => marcar(new Set(comRepetidas.map(({ chave }) => chave)))}
              >
                {t.escolher(sobrando)}
              </button>
            )}
          </>
        ) : (
          <div className={styles.venda}>
            <p>
              <b>{t.escolhidas(escolhidas.length)}</b>
              <button type="button" onClick={() => marcar(new Set())}>
                {t.limpar}
              </button>
            </p>
            {unica && quantasDaUnica !== undefined && unica.repetidas > 1 && (
              <label>
                {t.quantas(quantasDaUnica)}
                <input
                  type="range"
                  min={1}
                  max={unica.repetidas}
                  value={quantasDaUnica}
                  onChange={(evento) => setQuantas(Number(evento.target.value))}
                />
              </label>
            )}
            {total > 0 && (
              <button
                type="button"
                className={oficina.dourado}
                disabled={ocupado}
                onClick={() => vender(asRepetidas)}
              >
                {t.venderRepetidas(total)} · +{cr(valorDe(asRepetidas))}
              </button>
            )}
            {asPecas.length > 0 ? (
              <button
                type="button"
                className={oficina.discreto}
                disabled={ocupado}
                onClick={() => void venderPecas()}
              >
                {t.venderPecas(asPecas.length)} · +{cr(valorDe(asPecas))}
              </button>
            ) : (
              <p className={oficina.aviso}>{t.emUso}</p>
            )}
          </div>
        )}

        <VendaAutomatica
          autovenda={autovendaDe(inventario)}
          ocupado={ocupado}
          aoMudar={aoMudarAutovenda}
        />
      </aside>
      {janela}
    </>
  );
}
