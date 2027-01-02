import {
  ATRIBUTOS_DA_PROGRESSAO,
  type CategoriaDasPecas,
  classeDaCategoria,
  CLASSES_DAS_PECAS,
  espacoDoInventario,
  type ItemDaVendaDTO,
  pecasNosCarros,
  precoDaPeca,
  organizarGaragem,
} from '@drs/contracts';
import { type CSSProperties, useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, useLocation, useSearchParams } from 'react-router';
import { useIdioma, useTextos } from '../../shared/i18n/idioma';
import { setasNasAbas } from '../../shared/lib/setasNasAbas';
import { useMensagemDaConta } from '../conta/mensagens';
import type { Angulo, Garagem } from '../garagem/cena';
import { FotoDoCarro } from '../garagem/FotoDoCarro';
import { temWebgl } from '../garagem/suporte';
import { useLoja } from '../montagem/loja';
import { Montagem3D } from '../montagem/Montagem3D';
import { pinturaDe } from '../montagem/pintura-do-carro';
import { AlbumDePecas } from './AlbumDePecas';
import { useAcaoDiaria, useDiario, useOficina, useTrocas } from './api';
import { AreasDoJogo } from './AreasDoJogo';
import { AtalhoDosBaus } from './AtalhoDosBaus';
import { BonusDeEquipe } from './BonusDeEquipe';
import { comparar, mudancas, type NumerosDoCarro, type PecaNaTela } from './carro-da-garagem';
import {
  CORES_DAS_RARIDADES,
  FUNDO_DA_GARAGEM,
  nomeDaCategoria,
  nomeDaPeca,
  nomeDoAtributo,
  NOMES_DAS_CLASSES,
} from './cartas';
import { Inventario } from './Inventario';
import { LojaDoDia } from './LojaDoDia';
import styles from './Oficina.module.css';
import { AcaoDaPeca, FilaDePecas } from './PecasDoComponente';
import { Trocas } from './Trocas';
import { useConfirmarGasto, useFesta } from './useFesta';
import { useGaragemDePecas } from './useGaragemDePecas';

const TEXTOS = {
  pt: {
    titulo: 'Peças',
    seuCarro: 'Seu carro',
    exemplo: 'Carro de teste',
    qualCarro: 'Escolher o carro',
    nota: 'Nota do carro',
    descricao: (carro: string) => `${carro} em 3D na garagem.`,
    partes: 'Classes de peça',
    subpartes: 'Subclasses',
    serie: 'De série',
    inventario: 'Inventário',
    trocas: 'Trocas',
    pronto: 'tem algo para você',
    loja: 'Loja do dia',
    dica: 'dá para melhorar',
    carta: '+1 carta!',
    peca: 'Peça nova!',
    melhorou: 'Melhorou!',
    noCarro: 'No carro!',
  },
  en: {
    titulo: 'Parts',
    seuCarro: 'Your car',
    exemplo: 'Test car',
    qualCarro: 'Choose the car',
    nota: 'Car rating',
    descricao: (carro: string) => `${carro} in 3D in the garage.`,
    partes: 'Part classes',
    subpartes: 'Subclasses',
    serie: 'Stock',
    inventario: 'Inventory',
    trocas: 'Trades',
    pronto: 'something for you',
    loja: 'Daily shop',
    dica: 'ready to upgrade',
    carta: '+1 card!',
    peca: 'New part!',
    melhorou: 'Upgraded!',
    noCarro: 'On the car!',
  },
};

/** De onde a câmera olha para mostrar cada categoria. */
const VISTAS: Record<CategoriaDasPecas, { angulo: Angulo; distancia: number }> = {
  'asa-dianteira': { angulo: 'tres-quartos', distancia: 6.9 },
  'asa-traseira': { angulo: 'traseira', distancia: 6.6 },
  assoalho: { angulo: 'lado', distancia: 6.4 },
  laterais: { angulo: 'lado', distancia: 6.4 },
  'suspensao-dianteira': { angulo: 'frente', distancia: 5.8 },
  'suspensao-traseira': { angulo: 'traseira', distancia: 6 },
  motor: { angulo: 'lado', distancia: 6.8 },
  bateria: { angulo: 'lado', distancia: 6.8 },
  ecu: { angulo: 'lado', distancia: 6.8 },
  cambio: { angulo: 'traseira', distancia: 6.6 },
  freios: { angulo: 'tres-quartos', distancia: 6.4 },
  rodas: { angulo: 'lado', distancia: 6.4 },
};
/** Onde sobra pouco espaço livre (celular, tela média) a câmera se afasta para o carro caber. */
const PROPORCAO_LARGA = 1.45;
const TELA_LARGA = 1000;
/** Os números à esquerda e os prêmios à direita cobrem esta parte do palco. */
const LARGURA_DOS_PAINEIS = 560;

/** As abas que não são de peças (só com conta). */
const ABAS_DO_JOGO = ['inventario', 'trocas', 'loja'] as const;

type AbaDoJogo = (typeof ABAS_DO_JOGO)[number];
type Aba = CategoriaDasPecas | AbaDoJogo;

function ehDoJogo(aba: Aba): aba is AbaDoJogo {
  return (ABAS_DO_JOGO as readonly string[]).includes(aba);
}

/** As áreas que saíram daqui: os endereços antigos continuam abrindo. */
function areaDoEndereco(aba: string | null, ancora: string) {
  if (aba === 'pilotos') return '/meu-piloto';
  if (ancora === '#baus') return '/baus#da-corrida';
  if (ancora === '#carros-da-colecao') return '/garagem';
  return null;
}

/** Peças: o carro no meio, as peças de cada categoria, o inventário, as trocas e a loja do dia. */
export function OficinaPage() {
  const [parametros] = useSearchParams();
  const { hash } = useLocation();
  const outra = areaDoEndereco(parametros.get('aba'), hash);

  return outra ? <Navigate to={outra} replace /> : <Pecas />;
}

function Pecas() {
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();
  const mensagem = useMensagemDaConta();
  const diario = useDiario();
  const [vagaDoCarro, setVagaDoCarro] = useState<number | null>(null);
  const { carteira, meus, garagem, categorias, modelo, porNoCarro } =
    useGaragemDePecas(vagaDoCarro);
  // Um carro por cartão: os repetidos antigos não entram na escolha.
  const meusCartoes = [...organizarGaragem(meus).doCartao.values()].sort((a, b) => a - b);
  const { peca: loja } = useLoja();
  const { vender, autovenda } = useOficina();
  const acaoDiaria = useAcaoDiaria();

  const [parametros] = useSearchParams();
  const [aba, setAba] = useState<Aba>(
    () => ABAS_DO_JOGO.find((id) => id === parametros.get('aba')) ?? 'asa-dianteira',
  );
  const temDiario = diario !== null;
  useEffect(() => {
    // Quem veio direto para uma aba já chega nela, sem procurar embaixo do carro.
    if (temDiario && parametros.has('aba'))
      document.getElementById('painel-das-pecas')?.scrollIntoView?.({ block: 'end' });
  }, [temDiario, parametros]);
  const [chave, setChave] = useState<string | null>(null);
  const [erro, setErro] = useState<unknown>(null);
  const [janela, podeGastar] = useConfirmarGasto(carteira);
  const [festa, comemorar] = useFesta();
  const { trocas } = useTrocas();
  const painel = useRef<HTMLDivElement>(null);
  const classe = ehDoJogo(aba) ? null : classeDaCategoria(aba);
  const daClasse = CLASSES_DAS_PECAS.find(({ id }) => id === classe)?.categorias ?? [];
  const daCategoria = (id: CategoriaDasPecas) =>
    categorias.find((categoria) => categoria.id === id)?.pecas ?? [];
  const melhora = (id: CategoriaDasPecas) => daCategoria(id).some((item) => item.podeMelhorar);

  const { equipe, montagem, tinta, volante, decalques } = garagem.lido;
  const pintura = pinturaDe(
    equipe,
    montagem,
    tinta,
    volante,
    decalques,
    garagem.carro.carro,
    garagem.carro.kit,
  );
  const pecas = categorias.find(({ id }) => id === aba)?.pecas ?? [];
  const escolhida =
    pecas.find((item) => item.chave === chave) ??
    pecas.find((item) => item.podeMelhorar) ??
    pecas.find((item) => item.noCarro) ??
    pecas[0];
  const { atuais, depois } = comparar(garagem, escolhida, carteira?.inventario ?? null);
  const ocupado =
    acaoDiaria.isPending ||
    loja.isPending ||
    vender.isPending ||
    autovenda.isPending ||
    meus.carregando;
  const nosCarros = pecasNosCarros(meus.vagas);
  const espaco = carteira && espacoDoInventario(carteira.inventario, nosCarros);
  const cheio = espaco?.cheio === true && carteira?.godMode !== true;
  /** A bolinha verde de cada aba do jogo. */
  const chamam: Record<AbaDoJogo, boolean> = {
    inventario: cheio,
    trocas: trocas?.abertas.some(({ minha }) => !minha) === true,
    loja: false,
  };

  /** Cheio, nada novo entra: em vez do erro, a pessoa cai na venda. */
  function abrirInventario() {
    setErro(null);
    setAba('inventario');
    requestAnimationFrame(() => painel.current?.scrollIntoView?.({ block: 'nearest' }));
  }

  async function tentar(fazer: () => Promise<unknown>, viva: string) {
    setErro(null);
    try {
      await fazer();
      comemorar(viva);
    } catch (falha) {
      setErro(falha);
    }
  }

  async function comprarOferta(id: string, preco: number) {
    if (cheio) return abrirInventario();
    if (!(await podeGastar(preco))) return;
    const oferta = diario?.ofertas.find((item) => item.id === id);
    void tentar(
      () => acaoDiaria.mutateAsync({ acao: 'oferta', id }),
      oferta?.tipo === 'peca' ? t.peca : t.carta,
    );
  }

  function pedidoDe({ categoria, peca }: PecaNaTela) {
    return { categoria, peca: peca.id };
  }

  async function melhorar(item: PecaNaTela, comFragmentos: boolean) {
    if (!(await podeGastar(item.pedido?.creditos ?? 0))) return;
    const [ganho] = mudancas(atuais, depois);
    setChave(item.chave);
    void tentar(
      () => loja.mutateAsync({ acao: 'evoluir', ...pedidoDe(item), comFragmentos }),
      ganho && ganho.valor > 0 ? `+${ganho.valor} ${nomeDoAtributo(ganho.id, idioma)}` : t.melhorou,
    );
  }

  async function comprar(item: PecaNaTela) {
    if (cheio) return abrirInventario();
    if (!(await podeGastar(precoDaPeca(item.peca)))) return;
    setChave(item.chave);
    void tentar(() => loja.mutateAsync({ acao: 'comprar', ...pedidoDe(item) }), t.peca);
  }

  function usar(item: PecaNaTela, por: boolean) {
    setChave(item.chave);
    void tentar(() => porNoCarro(item, por), por ? t.noCarro : 'OK');
  }

  function venderItens(itens: ItemDaVendaDTO[], valor: number) {
    void tentar(() => vender.mutateAsync({ itens }), `+${valor} CR`);
  }

  return (
    <div
      className={styles.pagina}
      style={{ '--fundo-da-garagem': `url(${FUNDO_DA_GARAGEM})` } as CSSProperties}
    >
      <title>{`${t.titulo} · DRS`}</title>
      {janela}
      <AreasDoJogo>
        {espaco && !carteira.godMode && (
          <li data-cheio={cheio || undefined}>
            <button type="button" onClick={abrirInventario}>
              {t.inventario}{' '}
              <b>
                {espaco.usado}/{espaco.limite}
              </b>
            </button>
          </li>
        )}
      </AreasDoJogo>
      <div className={styles.tela}>
        <Palco
          pintura={pintura}
          descricao={t.descricao(garagem.carro.nome)}
          vista={VISTAS[ehDoJogo(aba) ? 'asa-dianteira' : aba]}
        />
        {festa}

        <div className={styles.carro}>
          <h1 className={styles.escondido}>{t.titulo}</h1>
          {meusCartoes.length > 1 && garagem.guardado ? (
            <select
              className={styles.qualCarro}
              aria-label={t.qualCarro}
              value={garagem.vaga}
              onChange={(evento) => setVagaDoCarro(Number(evento.target.value))}
            >
              {meusCartoes.map((vaga) => (
                <option key={vaga} value={vaga}>
                  {meus.vagas[vaga]?.nome}
                </option>
              ))}
            </select>
          ) : (
            <h2>{garagem.carro.nome}</h2>
          )}
          <p>{garagem.guardado || garagem.daEscola ? t.seuCarro : t.exemplo}</p>
        </div>
        <Numeros atuais={atuais} depois={ehDoJogo(aba) ? atuais : depois} />
        <div className={styles.premios}>
          <AtalhoDosBaus />
        </div>

        <div className={styles.abas}>
          <div
            className={styles.classes}
            role="tablist"
            aria-label={t.partes}
            onKeyDown={setasNasAbas}
          >
            {CLASSES_DAS_PECAS.map(({ id, categorias: dela }) => (
              <button
                key={id}
                type="button"
                role="tab"
                id={`classe-${id}`}
                aria-selected={classe === id}
                aria-controls="painel-das-pecas"
                tabIndex={classe === id || (classe === null && id === 'aerodinamica') ? 0 : -1}
                onClick={() => classe !== id && setAba(dela.find(melhora) ?? dela[0])}
              >
                {NOMES_DAS_CLASSES[idioma][id]}
                {dela.some(melhora) && <i role="img" aria-label={t.dica} />}
              </button>
            ))}
            {diario &&
              ABAS_DO_JOGO.map((id) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  id={`aba-${id}`}
                  className={styles.abaDoJogo}
                  aria-selected={aba === id}
                  aria-controls="painel-das-pecas"
                  tabIndex={aba === id ? 0 : -1}
                  onClick={() => setAba(id)}
                >
                  {t[id]}
                  {chamam[id] && <i role="img" aria-label={t.pronto} />}
                </button>
              ))}
          </div>
          {classe && (
            <div
              className={styles.vagas}
              role="tablist"
              aria-label={t.subpartes}
              onKeyDown={setasNasAbas}
            >
              {daClasse.map((id) => {
                const equipada = daCategoria(id).find((item) => item.noCarro);
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    id={`aba-${id}`}
                    className={styles.vaga}
                    style={
                      equipada &&
                      ({ '--r': CORES_DAS_RARIDADES[equipada.raridade] } as CSSProperties)
                    }
                    aria-selected={aba === id}
                    aria-controls="painel-das-pecas"
                    tabIndex={aba === id ? 0 : -1}
                    onClick={() => setAba(id)}
                  >
                    <span>{nomeDaCategoria(id, idioma)}</span>{' '}
                    <small data-equipada={equipada ? '' : undefined}>
                      {equipada ? nomeDaPeca(id, equipada.peca.id, idioma) : t.serie}
                    </small>
                    {melhora(id) && <i role="img" aria-label={t.dica} />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div
          ref={painel}
          className={styles.painel}
          id="painel-das-pecas"
          role="tabpanel"
          aria-labelledby={`aba-${aba}`}
        >
          {erro !== null && (
            <p className={styles.erro} role="alert">
              {mensagem(erro)}
            </p>
          )}
          {aba === 'loja' && diario ? (
            <LojaDoDia
              diario={diario}
              modelo={modelo}
              creditos={carteira?.creditos ?? 0}
              gratis={carteira?.godMode === true}
              ocupado={ocupado}
              aoComprar={(id, preco) => void comprarOferta(id, preco)}
            />
          ) : aba === 'inventario' && carteira ? (
            <Inventario
              carteira={carteira}
              categorias={categorias}
              nosCarros={nosCarros}
              modelo={modelo}
              ocupado={ocupado}
              aoVender={venderItens}
              aoMudarAutovenda={(escolha) => {
                setErro(null);
                autovenda.mutate(escolha, {
                  onError: setErro,
                });
              }}
            />
          ) : aba === 'trocas' && carteira ? (
            <Trocas carteira={carteira} modelo={modelo} aoComemorar={comemorar} />
          ) : (
            <>
              <FilaDePecas
                pecas={pecas}
                escolhida={escolhida}
                modelo={modelo}
                aoEscolher={setChave}
                ocupado={ocupado}
                aoEquipar={
                  carteira
                    ? (peca) => {
                        setChave(peca.chave);
                        void usar(peca, true);
                      }
                    : undefined
                }
              />
              {escolhida && (
                <AcaoDaPeca
                  escolhida={escolhida}
                  ganhos={mudancas(atuais, depois)}
                  carteira={carteira}
                  ocupado={ocupado}
                  equipe={<BonusDeEquipe escolhida={escolhida} garagem={garagem} />}
                  aoComprar={() => void comprar(escolhida)}
                  aoMelhorar={(comFragmentos) => void melhorar(escolhida, comFragmentos)}
                  aoUsar={(por) => usar(escolhida, por)}
                />
              )}
            </>
          )}
        </div>
      </div>
      {carteira && <AlbumDePecas carteira={carteira} />}
    </div>
  );
}

/** O carro da pessoa em 3D, ocupando a tela, com a câmera na categoria escolhida. */
function Palco({
  pintura,
  descricao,
  vista,
}: {
  pintura: ReturnType<typeof pinturaDe>;
  descricao: string;
  vista: (typeof VISTAS)[CategoriaDasPecas];
}) {
  const [em3d] = useState(temWebgl);
  const palco = useRef<HTMLDivElement>(null);
  const [garagem, setGaragem] = useState<Garagem | null>(null);
  const montar = useCallback((pronta: Garagem | null) => {
    pronta?.fundo('transparente');
    setGaragem(pronta);
  }, []);

  useEffect(() => {
    const { clientWidth = 1, clientHeight = 1 } = palco.current ?? {};
    const livre = clientWidth < TELA_LARGA ? clientWidth : clientWidth - LARGURA_DOS_PAINEIS;
    const afastar = Math.max(1, PROPORCAO_LARGA / (livre / Math.max(1, clientHeight)));
    garagem?.vista(vista.angulo, vista.distancia * afastar);
  }, [garagem, vista]);

  return (
    <div
      ref={palco}
      className={styles.palco}
      // A roda do mouse rola a página, em vez de aproximar o carro.
      onWheelCapture={(evento) => evento.stopPropagation()}
    >
      {em3d ? (
        <Montagem3D
          pintura={pintura}
          girando={false}
          descricao={descricao}
          className={styles.cena}
          aoMontar={montar}
        />
      ) : (
        <FotoDoCarro modelo={pintura.modelo} />
      )}
    </div>
  );
}

/** A nota e os 4 números do carro, com o que a peça escolhida muda. */
function Numeros({ atuais, depois }: { atuais: NumerosDoCarro; depois: NumerosDoCarro }) {
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();
  const mudou = depois.nota - atuais.nota;

  return (
    <dl className={styles.numeros}>
      <div className={styles.nota}>
        <dt>{t.nota}</dt>
        <dd>
          {atuais.nota}
          <Mudanca valor={mudou} />
        </dd>
      </div>
      {ATRIBUTOS_DA_PROGRESSAO.map((id) => {
        const valor = depois[id] - atuais[id];
        return (
          <div key={id} className={styles.numero}>
            <dt>{nomeDoAtributo(id, idioma)}</dt>
            <dd>
              {atuais[id]}
              <Mudanca valor={valor} />
            </dd>
            <span className={styles.barra} aria-hidden="true">
              <i style={{ width: `${Math.min(atuais[id], depois[id])}%` }} />
              <i
                data-muda={valor > 0 ? 'mais' : 'menos'}
                style={{ width: `${Math.abs(valor)}%` }}
              />
            </span>
          </div>
        );
      })}
    </dl>
  );
}

function Mudanca({ valor }: { valor: number }) {
  if (valor === 0) return null;
  return <em data-perda={valor < 0 || undefined}>{valor > 0 ? `+${valor}` : valor}</em>;
}
