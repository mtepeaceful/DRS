import {
  capaceteDoCarro,
  COSMETICO_DO_SENNA,
  cosmeticoPorId,
  PECAS_DO_TRAJE,
  type PecaDoTraje,
  cosmeticosQueFaltam,
  type IdDaCategoria,
  organizarGaragem,
  problemaNoInventario,
  trajeDeTexto,
  trajeParaTexto,
  kitConferido,
  kitDoVeiculo,
  MAXIMO_DE_DECALQUES,
  type SuaPintura,
  suaPinturaDeTexto,
  suaPinturaParaTexto,
  type VehicleSpec,
} from '@drs/contracts';
import { type CSSProperties, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { useIdioma, useTextos } from '../../shared/i18n/idioma';
import { setasNasAbas } from '../../shared/lib/setasNasAbas';
import { useGodMode, useUsuario } from '../conta/api';
import { useMensagemDaConta } from '../conta/mensagens';
import { modeloDoCarro } from '../garagem/modelos';
import { capaceteNoCarro } from '../garagem/piloto/quem-pilota';
import { suaPinturaInicial } from '../garagem/sua-pintura';
import { veiculoDoModelo } from '../garagem/veiculos-do-site';
import { CompararPinturas } from '../montagem/CompararPinturas';
import type { EquipeDaGaragem } from '../montagem/catalogo';
import { EscolhaDoVolante } from '../montagem/EscolhaDoVolante';
import { AcertoParaCorrida } from '../montagem/AcertoParaCorrida';
import { EQUIPES } from '../montagem/catalogo';
import { ModoFoto } from '../montagem/ModoFoto';
import { RenomearCarro } from '../montagem/RenomearCarro';
import { EtiquetasDasPecas, ListaDasPecas } from '../montagem/VistaExplodida';
import type { Fundo, Garagem } from '../garagem/cena';
import { useCarteira } from '../montagem/loja';
import { montagemDoCarro, useMeusCarros } from '../montagem/meus-carros';
import { nomeDaPintura, pinturaDe } from '../montagem/pintura-do-carro';
import { FUNDO_DA_GARAGEM } from '../oficina/cartas';
import { cosmeticoNaTela } from '../oficina/cosmeticos';
import oficina from '../oficina/Oficina.module.css';
import {
  type CarroDaVez,
  comOVisual,
  type EstadoDaTela,
  guardarRascunho,
  igualAoGuardado,
  lerRascunho,
  useCarroDaVez,
  veiculoDoCarro,
} from './carro-da-vez';
import { FotoDoCapacete } from './ArteDoItem';
import { type AcaoNoVisual, comecarEdicao, editarVisual, type Visual } from './edicao';
import { Carta, CartaDoItem, FilaDeItens } from './FilaDeItens';
import { type ItemNaTela, itensDaTela, lugarLivre } from './itens';
import { NoCarro } from './NoCarro';
import { PainelDaPintura } from './PainelDaPintura';
import { PainelDePecasF1 } from './PainelDePecasF1';
import { PainelMais } from './PainelMais';
import { PainelDasPecas } from './PainelDasPecas';
import { PainelDosAdesivos } from './PainelDosAdesivos';
import { PalcoDosAdesivos } from './PalcoDosAdesivos';
import styles from './Personalizar.module.css';
import { PremioMaximo } from './PremioMaximo';
import { TEXTOS } from './textos';
import { OLHAR_DA_PECA, OLHAR_DO_CAPACETE, TEXTOS_DO_KIT } from './textos-do-kit';

const ABAS = ['pecas', 'pintura', 'adesivos', 'capacete', 'acerto', 'colecao', 'mais'] as const;
type Aba = (typeof ABAS)[number];

/** O que muda no carro ao usar um item: a pintura, o brilho, o capacete ou mais um adesivo. */
function acaoDoItem(
  id: string,
  { pintura, decalques, traje }: Visual,
  equipe: EquipeDaGaragem,
  spec: VehicleSpec,
) {
  const nome = id.slice(id.indexOf(':') + 1);
  switch (cosmeticoPorId(id)?.classe) {
    case 'macacao':
    case 'luva':
    case 'cinto':
      return {
        tipo: 'traje',
        traje: trajeParaTexto({
          ...trajeDeTexto(traje),
          [id.slice(0, id.indexOf(':'))]: nome,
        }),
      } satisfies AcaoNoVisual;
    case 'pintura':
      return { tipo: 'pintar', pintura: nome } satisfies AcaoNoVisual;
    case 'acabamento':
      return {
        tipo: 'pintar',
        pintura: suaPinturaParaTexto({
          ...(suaPinturaDeTexto(pintura) ?? suaPinturaInicial(equipe.cor, equipe.corSecundaria)),
          acabamento: nome as SuaPintura['acabamento'],
        }),
      } satisfies AcaoNoVisual;
    case 'decalque':
      return {
        tipo: 'colar',
        arte: nome,
        onde: lugarLivre(decalques.camadas, spec),
      } satisfies AcaoNoVisual;
    case 'capacete':
      return { tipo: 'capacete', capacete: nome } satisfies AcaoNoVisual;
    default:
      return null;
  }
}

function abaDoItem(id: string | undefined): Aba {
  if (id?.startsWith('decalque:')) return 'adesivos';
  return id?.startsWith('capacete:') ? 'capacete' : 'pintura';
}

/** O editor do carro: ele no meio, e cada toque muda ele na hora. */
export function PersonalizarPage() {
  const t = useTextos(TEXTOS);
  const meus = useMeusCarros();
  const { ligado: godMode } = useGodMode();
  const vez = useCarroDaVez(meus, godMode);

  return (
    <div
      className={oficina.pagina}
      style={{ '--fundo-da-garagem': `url(${FUNDO_DA_GARAGEM})` } as CSSProperties}
    >
      <title>{`${t.titulo} · DRS`}</title>
      {meus.carregando ? (
        <div className={styles.tela} aria-busy="true" />
      ) : (
        <Editor key={vez.chave} vez={vez} meus={meus} godMode={godMode} />
      )}
    </div>
  );
}

function Editor({
  vez: { vaga, carro, lido },
  meus,
  godMode,
}: {
  vez: CarroDaVez;
  meus: ReturnType<typeof useMeusCarros>;
  godMode: boolean;
}) {
  const t = useTextos(TEXTOS);
  const nomesDoKit = useTextos(TEXTOS_DO_KIT);
  const idioma = useIdioma();
  const navegar = useNavigate();
  const local = useLocation();
  const mensagem = useMensagemDaConta();
  const usuario = useUsuario();
  const carteira = useCarteira();
  const { equipe } = lido;
  const usar = (local.state as EstadoDaTela | null)?.usar;
  const veiculo = veiculoDoCarro(carro);
  const pecas = kitDoVeiculo(veiculo);
  const spec = veiculoDoModelo(modeloDoCarro({ equipe: equipe.id, veiculo }));

  // Voltou com um rascunho ou com um item do baú: já há o que salvar.
  const [comecouMexido] = useState(() => Boolean(usar) || lerRascunho(carro) !== null);
  const [edicao, despachar] = useReducer(editarVisual, null, () => {
    const comeco = comecarEdicao(
      lerRascunho(carro) ?? {
        nome: carro.nome,
        pecas: carro.pecas,
        volante: carro.volante,
        acerto: carro.acerto ?? null,
        pintura: lido.tinta,
        nomeDaPintura: carro.nomeDaPintura,
        decalques: lido.decalques,
        kit: kitConferido(veiculo, carro.kit),
        capacete: lido.capacete,
        traje: carro.traje,
      },
    );
    const acao = usar ? acaoDoItem(usar, comeco.agora, equipe, spec) : null;
    return acao ? editarVisual(comeco, acao) : comeco;
  });
  /** Carros de F1 trocam peças de desempenho; o kart troca as dele. */
  const deF1 = spec.categoria === 'F1';
  const abas = ABAS.filter((id) => id !== 'pecas' || deF1 || pecas.length > 0);
  const [aba, setAba] = useState<Aba>(() => {
    if (usar) return abaDoItem(usar);
    const pedida = (local.state as { aba?: unknown } | null)?.aba;
    if (pedida === 'acerto') return 'acerto';
    const pedidos = new URLSearchParams(local.search);
    if (pedidos.has('volante')) return 'acerto';
    if (pedidos.has('pintura')) return 'pintura';
    if (pedidos.has('adesivos')) return 'adesivos';
    return abas.includes('pecas') ? 'pecas' : 'pintura';
  });
  const [categoriaDaVez, setCategoriaDaVez] = useState<IdDaCategoria>('asa-dianteira');
  const [palco, setPalco] = useState<Garagem | null>(null);
  const [foto, setFoto] = useState<Fundo | null>(null);
  const [comparando, setComparando] = useState(false);
  const [explodida, setExplodida] = useState(false);
  const [pertoDoVolante, setPertoDoVolante] = useState(false);
  const [renomeando, setRenomeando] = useState(false);
  useEffect(() => {
    palco?.explodir(explodida);
  }, [palco, explodida]);
  const [pecaDaVez, setPecaDaVez] = useState(pecas[0]?.id ?? '');
  /** O que a aba do piloto está mostrando. */
  const [doTraje, setDoTraje] = useState<'capacete' | PecaDoTraje>(() => {
    const classe = usar?.split(':')[0] as PecaDoTraje;
    return PECAS_DO_TRAJE.includes(classe) ? classe : 'capacete';
  });
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [festa, setFesta] = useState<{ id: number; texto: string } | null>(null);
  const contador = useRef(0);

  const { agora, escolhida } = edicao;
  const novo = comOVisual(carro, agora, godMode);
  // Peças, volante e acerto já conferidos com o que o carro aceita.
  const atual = montagemDoCarro(novo) ?? lido;
  const { montagem, volante, ajustes } = atual;
  const { camadas } = agora.decalques;
  const colecao = carteira?.inventario.colecao ?? null;
  const itens = useMemo(() => itensDaTela(colecao, godMode, idioma), [colecao, godMode, idioma]);
  const noPiloto = capaceteDoCarro(
    { carro: carro.carro, capacete: agora.capacete ?? undefined },
    carteira?.inventario,
  );
  const doPiloto = capaceteNoCarro({
    modelo: modeloDoCarro({ equipe: equipe.id, veiculo }),
    capacete: capaceteDoCarro({ carro: carro.carro }, carteira?.inventario),
  });
  const pintura = {
    ...pinturaDe(
      equipe,
      montagem,
      agora.pintura,
      volante,
      agora.decalques,
      carro.carro,
      agora.kit,
      noPiloto,
    ),
    traje: agora.traje,
  };
  const nomeDe = (arte: string) => cosmeticoNaTela(`decalque:${arte}`, idioma).nome;

  const salvo = vaga !== null && igualAoGuardado(novo, meus.vagas[vaga]);
  /** Carro novo em que ninguém mexeu ainda: não há mudança para perder. */
  const intocado = vaga === null && !comecouMexido && edicao.passado.length === 0;
  const noPerfil = vaga !== null && meus.exposto === vaga;
  const faltam = godMode || carro.godMode ? [] : cosmeticosQueFaltam(agora, colecao);
  const livre = meus.vagas.indexOf(null);
  const problema = carteira && !godMode ? problemaNoInventario(novo, carteira.inventario) : null;
  const meusCartoes = [...organizarGaragem(meus).doCartao.values()].sort((a, b) => a - b);
  const semVaga = vaga === null && livre === -1;

  // O item do baú já entrou no carro: recarregar a página não põe outro.
  useEffect(() => {
    if (usar) {
      void navegar(
        { search: local.search },
        { replace: true, state: { vaga }, preventScrollReset: true },
      );
    }
  }, [usar, navegar, local.search, vaga]);

  useEffect(() => {
    guardarRascunho(carro, salvo || intocado ? null : agora);
  }, [carro, salvo, intocado, agora]);

  useEffect(() => {
    function aoTeclar(evento: KeyboardEvent) {
      if (!(evento.ctrlKey || evento.metaKey) || evento.key.toLowerCase() !== 'z') return;
      if ((evento.target as Element | null)?.closest?.('input:not([type=checkbox])')) return;
      evento.preventDefault();
      despachar({ tipo: evento.shiftKey ? 'refazer' : 'desfazer' });
    }
    window.addEventListener('keydown', aoTeclar);
    return () => window.removeEventListener('keydown', aoTeclar);
  }, []);

  function comemorar(texto: string) {
    contador.current += 1;
    setFesta({ id: contador.current, texto });
  }

  function colar(arte: string) {
    if (camadas.length >= MAXIMO_DE_DECALQUES) {
      setErro(t.cheio(MAXIMO_DE_DECALQUES));
      return;
    }
    setErro(null);
    despachar({ tipo: 'colar', arte, onde: lugarLivre(camadas, spec) });
  }

  function usarItem({ id, chave }: Pick<ItemNaTela, 'id' | 'chave'>) {
    setErro(null);
    if (id.startsWith('decalque:')) {
      const jaEsta = camadas.findIndex(({ arte }) => arte === chave);
      setAba('adesivos');
      if (jaEsta === -1) colar(chave);
      else despachar({ tipo: 'escolher', camada: jaEsta });
      return;
    }
    const classe = id.split(':')[0] as PecaDoTraje | 'capacete';
    if (classe === 'capacete' || PECAS_DO_TRAJE.includes(classe)) {
      setAba('capacete');
      setDoTraje(classe);
    }
    const acao = acaoDoItem(id, agora, equipe, spec);
    if (acao) despachar(acao);
  }

  async function salvar() {
    if (salvando || semVaga) return;
    setErro(null);
    setSalvando(true);
    const destino = vaga ?? livre;
    const expor = meus.exposto === null;
    try {
      await meus.guardar(destino, novo, expor);
      comemorar(expor || noPerfil ? t.salvoNoPerfil : t.salvo);
      if (vaga === null) {
        // Daqui em diante é o carro da vaga: a tela continua como está.
        void navegar(
          { search: local.search },
          { replace: true, state: { vaga: destino }, preventScrollReset: true },
        );
      }
    } catch (falha) {
      setErro(mensagem(falha));
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className={styles.tela} data-aba={aba}>
      <PalcoDosAdesivos
        pintura={pintura}
        descricao={t.descricao(agora.nome)}
        camadas={camadas}
        escolhida={escolhida}
        editando={aba === 'adesivos'}
        olhar={
          aba === 'pecas' && !deF1
            ? OLHAR_DA_PECA[pecaDaVez]
            : aba === 'capacete'
              ? OLHAR_DO_CAPACETE
              : undefined
        }
        nomeDe={nomeDe}
        despachar={despachar}
        aoPalco={setPalco}
        pertoDoVolante={pertoDoVolante}
        telaCheia={foto}
      >
        {explodida && !foto && (
          <EtiquetasDasPecas
            garagem={palco}
            aoEscolher={(grupo) => {
              setAba(grupo === 'pintura' ? 'pintura' : 'pecas');
              setCategoriaDaVez(grupo === 'mecanica' ? 'rodas' : 'asa-dianteira');
            }}
          />
        )}
      </PalcoDosAdesivos>
      {explodida && !foto && (
        <div className={styles.soltas}>
          <ListaDasPecas
            aoEscolher={(grupo) => {
              setAba(grupo === 'pintura' ? 'pintura' : 'pecas');
              setCategoriaDaVez(grupo === 'mecanica' ? 'rodas' : 'asa-dianteira');
            }}
          />
        </div>
      )}
      {comparando && (
        <CompararPinturas
          equipe={equipe}
          tinta={agora.pintura}
          garagem={palco}
          aoFechar={() => setComparando(false)}
        />
      )}
      {foto && (
        <ModoFoto
          garagem={palco}
          legenda={`DRS · ${agora.nome} · ${nomeDaPintura(agora.pintura, idioma, agora.nomeDaPintura) ?? t.oficial}`}
          fundo={foto}
          aoMudarFundo={setFoto}
          aoSair={() => {
            setFoto(null);
            palco?.fundo('transparente');
          }}
        />
      )}
      {renomeando && (
        <RenomearCarro
          nome={agora.nome}
          aoFechar={() => setRenomeando(false)}
          aoRenomear={async (nome) => despachar({ tipo: 'nomear-carro', nome })}
        />
      )}
      {festa && (
        <p key={festa.id} className={oficina.festa} role="status">
          {festa.texto}
        </p>
      )}

      <header className={styles.topo}>
        <h1 className={oficina.escondido}>{t.titulo}</h1>
        {meusCartoes.length > 1 && vaga !== null && meusCartoes.includes(vaga) ? (
          <select
            aria-label={t.qualCarro}
            value={vaga}
            onChange={(evento) =>
              void navegar(`/personalizar?vaga=${Number(evento.target.value) + 1}`, {
                preventScrollReset: true,
              })
            }
          >
            {meusCartoes.map((indice) => (
              <option key={indice} value={indice}>
                {indice === vaga ? agora.nome : meus.vagas[indice]?.nome}
              </option>
            ))}
          </select>
        ) : (
          <h2>{agora.nome}</h2>
        )}
        <p data-salvo={salvo || intocado || undefined}>
          {intocado ? t.novo : !salvo ? t.naoSalvo : noPerfil ? t.noPerfil : t.guardado}
        </p>
        <div className={styles.acoesDoTopo}>
          <Link to="/garagem" className={styles.chip}>
            ← {t.irParaGaragem}
          </Link>
          <button type="button" className={styles.chip} onClick={() => setRenomeando(true)}>
            {t.renomear}
          </button>
          {salvo && !noPerfil && (
            <button type="button" className={styles.chip} onClick={() => meus.expor(vaga)}>
              {t.porNoPerfil}
            </button>
          )}
        </div>
      </header>

      {(aba === 'adesivos' || camadas.length > 0) && (
        <NoCarro
          decalques={agora.decalques}
          escolhida={aba === 'adesivos' ? escolhida : null}
          nomeDe={nomeDe}
          despachar={(acao) => {
            if (acao.tipo === 'escolher') setAba('adesivos');
            despachar(acao);
          }}
        />
      )}

      <PremioMaximo
        carteira={carteira}
        entrou={Boolean(usuario.data)}
        aoUsar={() => {
          setAba('pintura');
          usarItem({ id: COSMETICO_DO_SENNA, chave: 'tributo-senna' });
        }}
      />

      <div className={styles.barra}>
        <div className={oficina.abas} role="tablist" aria-label={t.partes} onKeyDown={setasNasAbas}>
          {abas.map((id) => (
            <button
              key={id}
              type="button"
              role="tab"
              id={`aba-${id}`}
              aria-selected={aba === id}
              aria-controls="painel-do-visual"
              tabIndex={aba === id ? 0 : -1}
              onClick={() => setAba(id)}
            >
              {id === 'pecas' && !deF1 ? nomesDoKit.pecas : t[id]}
              {id === 'colecao' && <small>{t.contagem(itens.ganhos, itens.colecao.length)}</small>}
            </button>
          ))}
        </div>
      </div>

      <div
        className={styles.painel}
        id="painel-do-visual"
        role="tabpanel"
        aria-labelledby={`aba-${aba}`}
      >
        {aba === 'pecas' && deF1 && (
          <PainelDePecasF1
            carro={novo}
            equipe={equipe}
            montagem={montagem}
            godMode={godMode}
            ajustes={ajustes}
            daVez={categoriaDaVez}
            aoEscolher={setCategoriaDaVez}
            despachar={despachar}
          />
        )}
        {aba === 'acerto' && (
          <div className={styles.caixa}>
            {deF1 && (
              <EscolhaDoVolante
                equipe={equipe}
                volante={volante}
                equipes={EQUIPES}
                aoEscolher={(escolha) => {
                  setPertoDoVolante(true);
                  despachar({ tipo: 'volante', volante: escolha });
                }}
              />
            )}
            <AcertoParaCorrida
              acerto={agora.acerto}
              aoMudar={(acerto) => despachar({ tipo: 'acerto', acerto })}
            />
          </div>
        )}
        {aba === 'mais' && (
          <PainelMais
            carro={novo}
            equipe={equipe}
            montagem={montagem}
            ajustes={ajustes}
            vaga={salvo ? vaga : null}
            godMode={godMode}
            palco={palco}
            pertoDoVolante={pertoDoVolante}
            explodida={explodida}
            comparando={comparando}
            aoAlternarVolante={() => setPertoDoVolante((antes) => !antes)}
            aoExplodir={() => {
              setPertoDoVolante(false);
              if (!explodida) palco?.vista('tres-quartos');
              setExplodida((antes) => !antes);
            }}
            aoComparar={() => {
              setPertoDoVolante(false);
              setComparando((antes) => !antes);
            }}
            aoFotografar={() => {
              setPertoDoVolante(false);
              setFoto('estudio');
            }}
            aoVoltarAoPadrao={() => {
              despachar({ tipo: 'equipar', pecas: {} });
              despachar({ tipo: 'volante', volante: null });
              despachar({ tipo: 'pintar', pintura: null });
              despachar({ tipo: 'acerto', acerto: null });
            }}
            despachar={despachar}
          />
        )}
        {aba === 'pecas' && !deF1 && (
          <PainelDasPecas
            veiculo={veiculo}
            kit={agora.kit}
            daVez={pecaDaVez}
            aoEscolher={setPecaDaVez}
            despachar={despachar}
          />
        )}
        {aba === 'pintura' && (
          <PainelDaPintura
            equipe={equipe}
            modelo={pintura.modelo}
            pintura={agora.pintura}
            nome={agora.nomeDaPintura}
            brilhos={itens.brilhos}
            pinturas={itens.pinturas}
            despachar={despachar}
          />
        )}
        {aba === 'adesivos' && (
          <PainelDosAdesivos
            camada={escolhida === null ? undefined : camadas[escolhida]}
            adesivos={itens.adesivos}
            brilhos={itens.brilhos}
            aoColar={colar}
            despachar={despachar}
          />
        )}
        {aba === 'capacete' && (
          <>
            <div className={styles.doPiloto} role="group" aria-label={t.capacete}>
              {(['capacete', ...PECAS_DO_TRAJE] as const).map((parte) => (
                <button
                  key={parte}
                  type="button"
                  className={styles.chip}
                  aria-pressed={doTraje === parte}
                  onClick={() => setDoTraje(parte)}
                >
                  {t.pecasDoPiloto[parte]}
                </button>
              ))}
            </div>
            <FilaDeItens rotulo={t.pecasDoPiloto[doTraje]}>
              {doTraje === 'capacete' ? (
                <Carta
                  nome={t.capaceteDoPiloto}
                  detalhe={t.gratis}
                  ativa={agora.capacete === null}
                  aoTocar={() => despachar({ tipo: 'capacete', capacete: null })}
                >
                  <FotoDoCapacete chave={doPiloto.chave} className={styles.desenho} />
                </Carta>
              ) : (
                <Carta
                  nome={t.deSempre}
                  detalhe={t.gratis}
                  ativa={!trajeDeTexto(agora.traje)[doTraje]}
                  aoTocar={() =>
                    despachar({
                      tipo: 'traje',
                      traje: trajeParaTexto({ ...trajeDeTexto(agora.traje), [doTraje]: '' }),
                    })
                  }
                >
                  <span className={`${styles.desenho} ${styles.deSempre}`} aria-hidden="true">
                    ↺
                  </span>
                </Carta>
              )}
              {(doTraje === 'capacete' ? itens.capacetes : itens.traje[doTraje]).map((item) => (
                <CartaDoItem
                  key={item.id}
                  item={item}
                  ativa={
                    (doTraje === 'capacete'
                      ? agora.capacete
                      : trajeDeTexto(agora.traje)[doTraje]) === item.chave
                  }
                  aoTocar={() => usarItem(item)}
                />
              ))}
            </FilaDeItens>
          </>
        )}
        {aba === 'colecao' && (
          <FilaDeItens rotulo={t.colecao}>
            {itens.colecao.map((item) => (
              <CartaDoItem
                key={item.id}
                item={item}
                ativa={
                  item.id === `pintura:${agora.pintura}` ||
                  item.id === `capacete:${agora.capacete}` ||
                  Object.entries(trajeDeTexto(agora.traje)).some(
                    ([parte, nome]) => item.id === `${parte}:${nome}`,
                  ) ||
                  camadas.some(({ arte }) => `decalque:${arte}` === item.id) ||
                  `acabamento:${suaPinturaDeTexto(agora.pintura)?.acabamento}` === item.id
                }
                aoTocar={() => usarItem(item)}
              />
            ))}
          </FilaDeItens>
        )}
      </div>

      <div className={styles.historico}>
        <button
          type="button"
          className={styles.voltar}
          disabled={edicao.passado.length === 0}
          aria-label={t.desfazer}
          title={t.desfazer}
          onClick={() => despachar({ tipo: 'desfazer' })}
        >
          ↶
        </button>
        <button
          type="button"
          className={styles.voltar}
          disabled={edicao.futuro.length === 0}
          aria-label={t.refazer}
          title={t.refazer}
          onClick={() => despachar({ tipo: 'refazer' })}
        >
          ↷
        </button>
      </div>

      <div className={styles.acao}>
        {erro && (
          <p className={oficina.erro} role="alert">
            {erro}
          </p>
        )}
        {faltam.length > 0 ? (
          <>
            <small>
              {t.faltaGanhar(cosmeticoNaTela(faltam[0] as string, idioma).nome)}
              {faltam.length > 1 && t.maisItens(faltam.length - 1)}
            </small>
            {faltam.every((id) => cosmeticoPorId(id)?.vip) ? (
              <Link to="/meu-piloto" className={styles.soEmBau}>
                🔒 {t.trancadoVip}
              </Link>
            ) : (
              <Link to={usuario.data ? '/baus' : '/entrar?voltar=/baus'} className={styles.soEmBau}>
                🔒 {t.soEmBau}
                <span>{t.abrirBau}</span>
              </Link>
            )}
          </>
        ) : problema?.tipo === 'base' ? (
          <>
            <small>{t.naoESeu}</small>
            <Link
              to={`/garagem#${carro.carro ?? `carro:f1-2026-${equipe.id}`}`}
              className={styles.soEmBau}
            >
              {t.verComoPegar}
            </Link>
          </>
        ) : problema?.tipo === 'peca' ? (
          <>
            <small>{t.faltamPecas}</small>
            <Link to="/oficina" className={styles.soEmBau}>
              {t.irParaPecas}
            </Link>
          </>
        ) : semVaga ? (
          <>
            <small>{t.vagasCheias}</small>
            <Link to="/garagem" className={styles.salvar}>
              {t.irParaGaragem}
            </Link>
          </>
        ) : (
          <>
            <small data-dica>{noPerfil || meus.exposto === null ? t.naHora : t.vaiPara}</small>
            <button
              type="button"
              className={styles.salvar}
              disabled={salvando || salvo}
              onClick={() => void salvar()}
            >
              {salvando ? t.salvando : t.salvar}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
