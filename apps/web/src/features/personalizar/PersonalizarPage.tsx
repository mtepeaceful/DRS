import {
  capaceteDoCarro,
  COSMETICO_DO_SENNA,
  cosmeticoPorId,
  PECAS_DO_TRAJE,
  type PecaDoTraje,
  cosmeticosQueFaltam,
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
import type { EquipeDaGaragem } from '../montagem/catalogo';
import { useCarteira } from '../montagem/loja';
import { parametrosDoCarro, useMeusCarros } from '../montagem/meus-carros';
import { pinturaDe } from '../montagem/pintura-do-carro';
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
import { PainelDasPecas } from './PainelDasPecas';
import { PainelDosAdesivos } from './PainelDosAdesivos';
import { PalcoDosAdesivos } from './PalcoDosAdesivos';
import styles from './Personalizar.module.css';
import { PremioMaximo } from './PremioMaximo';
import { TEXTOS } from './textos';
import { OLHAR_DA_PECA, OLHAR_DO_CAPACETE, TEXTOS_DO_KIT } from './textos-do-kit';

const ABAS = ['pintura', 'adesivos', 'capacete', 'colecao'] as const;
/** As peças só aparecem no carro que tem o que trocar. */
type Aba = (typeof ABAS)[number] | 'pecas';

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

/** Pintura e adesivos: o carro no meio, e cada toque muda ele na hora. */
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
  const { equipe, montagem, volante } = lido;
  const usar = (local.state as EstadoDaTela | null)?.usar;
  const veiculo = veiculoDoCarro(carro);
  const pecas = kitDoVeiculo(veiculo);
  const spec = veiculoDoModelo(modeloDoCarro({ equipe: equipe.id, veiculo }));

  // Voltou com um rascunho ou com um item do baú: já há o que salvar.
  const [comecouMexido] = useState(() => Boolean(usar) || lerRascunho(carro) !== null);
  const [edicao, despachar] = useReducer(editarVisual, null, () => {
    const comeco = comecarEdicao(
      lerRascunho(carro) ?? {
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
  const [aba, setAba] = useState<Aba>(() => (!usar && pecas.length ? 'pecas' : abaDoItem(usar)));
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
  const pintura = useMemo(
    () => ({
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
    }),
    [equipe, montagem, agora, volante, carro.carro, noPiloto],
  );
  const nomeDe = (arte: string) => cosmeticoNaTela(`decalque:${arte}`, idioma).nome;

  const novo = comOVisual(carro, agora, godMode);
  const salvo = vaga !== null && igualAoGuardado(novo, meus.vagas[vaga]);
  /** Carro novo em que ninguém mexeu ainda: não há mudança para perder. */
  const intocado = vaga === null && !comecouMexido && edicao.passado.length === 0;
  const noPerfil = vaga !== null && meus.exposto === vaga;
  const faltam = godMode || carro.godMode ? [] : cosmeticosQueFaltam(agora, colecao);
  const livre = meus.vagas.indexOf(null);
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
    const expor = vaga === null || meus.exposto === null;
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
        descricao={t.descricao(carro.nome)}
        camadas={camadas}
        escolhida={escolhida}
        editando={aba === 'adesivos'}
        olhar={
          aba === 'pecas'
            ? OLHAR_DA_PECA[pecaDaVez]
            : aba === 'capacete'
              ? OLHAR_DO_CAPACETE
              : undefined
        }
        nomeDe={nomeDe}
        despachar={despachar}
      />
      {festa && (
        <p key={festa.id} className={oficina.festa} role="status">
          {festa.texto}
        </p>
      )}

      <header className={styles.topo}>
        <h1 className={oficina.escondido}>{t.titulo}</h1>
        {meus.vagas.filter(Boolean).length > 1 && vaga !== null ? (
          <select
            aria-label={t.qualCarro}
            value={vaga}
            onChange={(evento) =>
              void navegar(`/personalizar?vaga=${Number(evento.target.value) + 1}`, {
                preventScrollReset: true,
              })
            }
          >
            {meus.vagas.map(
              (item, indice) =>
                item && (
                  <option key={indice} value={indice}>
                    {item.nome}
                  </option>
                ),
            )}
          </select>
        ) : (
          <h2>{carro.nome}</h2>
        )}
        <p data-salvo={salvo || intocado || undefined}>
          {intocado ? t.novo : !salvo ? t.naoSalvo : noPerfil ? t.noPerfil : t.naVaga(vaga + 1)}
        </p>
        {salvo && !noPerfil && (
          <button type="button" className={styles.chip} onClick={() => meus.expor(vaga)}>
            {t.porNoPerfil}
          </button>
        )}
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
          {(pecas.length ? (['pecas', ...ABAS] as const) : ABAS).map((id) => (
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
              {id === 'pecas' ? nomesDoKit.pecas : t[id]}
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
        {aba === 'pecas' && (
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
        ) : semVaga ? (
          <>
            <small>{t.vagasCheias}</small>
            <Link to={`/garagem?${parametrosDoCarro(novo).toString()}`} className={styles.salvar}>
              {t.irParaGaragem}
            </Link>
          </>
        ) : (
          <>
            <small data-dica>{noPerfil || vaga === null ? t.naHora : t.vaiPara(vaga + 1)}</small>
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
