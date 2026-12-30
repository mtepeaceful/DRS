import {
  type AberturaDTO,
  ATRIBUTOS_DA_PROGRESSAO,
  type Bau as TipoDoBau,
  type CarteiraDTO,
  espacoDoInventario,
  COMPONENTES,
  type GiroDTO,
  type IdDoComponente,
  type ItemDaVendaDTO,
  oficinaDe,
  nivelQueLibera,
  pecasNosCarros,
  pilotoDe,
  pontosLivres,
  precoDaPeca,
} from '@drs/contracts';
import { useQueryClient } from '@tanstack/react-query';
import {
  type CSSProperties,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { Link, useSearchParams } from 'react-router';
import { useIdioma, useLocale, useTextos } from '../../shared/i18n/idioma';
import { setasNasAbas } from '../../shared/lib/setasNasAbas';
import { useConfirmar } from '../../shared/ui/Confirmar';
import { useUsuario } from '../conta/api';
import { useProgresso } from '../corrida/progresso';
import { useMensagemDaConta } from '../conta/mensagens';
import type { Angulo, Garagem } from '../garagem/cena';
import { FotoDoCarro } from '../garagem/FotoDoCarro';
import { carroDaEquipe } from '../garagem/modelos';
import { temWebgl } from '../garagem/suporte';
import {
  CHAVE_DA_CARTEIRA,
  CHAVE_DO_DIARIO,
  formatarCreditos,
  useCarteira,
  useLoja,
} from '../montagem/loja';
import { useMeusCarros } from '../montagem/meus-carros';
import { Montagem3D } from '../montagem/Montagem3D';
import { pinturaDe } from '../montagem/pintura-do-carro';
import { AberturaDoBau } from './AberturaDoBau';
import { type AcaoDiaria, useAcaoDiaria, useDiario, useOficina, useTrocas } from './api';
import { Bau } from './Bau';
import { BonusDeEquipe } from './BonusDeEquipe';
import {
  carroDaGaragem,
  comAPeca,
  comparar,
  mudancas,
  type NumerosDoCarro,
  type PecaNaTela,
  pecasDoComponente,
} from './carro-da-garagem';
import { FUNDO_DA_GARAGEM, nomeDoAtributo, NOMES_DOS_COMPONENTES } from './cartas';
import { Colecao } from './Colecao';
import { Inventario } from './Inventario';
import { LojaDoDia } from './LojaDoDia';
import styles from './Oficina.module.css';
import { AcaoDaPeca, FilaDePecas } from './PecasDoComponente';
import { GiroDaRoleta, Pilotos } from './Pilotos';
import { PremiosDoDia } from './PremiosDoDia';
import { Trocas } from './Trocas';
import { VagasDeBau } from './VagasDeBau';

const TEXTOS = {
  pt: {
    titulo: 'Peças e baús',
    seuCarro: 'Seu carro',
    exemplo: 'Carro de teste',
    nota: 'Nota do carro',
    creditos: 'Créditos',
    fragmentos: 'Fragmentos: completam as cartas que faltam',
    descricao: (carro: string) => `${carro} em 3D na garagem.`,
    partes: 'Partes do carro',
    pilotos: 'Pilotos',
    inventario: 'Inventário',
    trocas: 'Trocas',
    pronto: 'tem algo para você',
    trofeus: (n: number) => (n === 1 ? '+1 troféu!' : `+${n} troféus!`),
    loja: 'Loja do dia',
    dica: 'dá para melhorar',
    convite: 'Ganhe 3 baús agora',
    conviteTexto: 'E mais um baú grátis todo dia.',
    entrar: 'Entrar',
    carta: '+1 carta!',
    peca: 'Peça nova!',
    melhorou: 'Melhorou!',
    noCarro: 'No carro!',
    gastar: (preco: string) => `Gastar ${preco}?`,
    sobram: (saldo: string) => `Você fica com ${saldo}.`,
    confirmar: (preco: string) => `Gastar ${preco}`,
  },
  en: {
    titulo: 'Parts and crates',
    seuCarro: 'Your car',
    exemplo: 'Test car',
    nota: 'Car rating',
    creditos: 'Credits',
    fragmentos: 'Shards: they fill in for missing cards',
    descricao: (carro: string) => `${carro} in 3D in the garage.`,
    partes: 'Car parts',
    pilotos: 'Drivers',
    inventario: 'Inventory',
    trocas: 'Trades',
    pronto: 'something for you',
    trofeus: (n: number) => (n === 1 ? '+1 trophy!' : `+${n} trophies!`),
    loja: 'Daily shop',
    dica: 'ready to upgrade',
    convite: 'Get 3 crates now',
    conviteTexto: 'Plus a free crate every day.',
    entrar: 'Sign in',
    carta: '+1 card!',
    peca: 'New part!',
    melhorou: 'Upgraded!',
    noCarro: 'On the car!',
    gastar: (preco: string) => `Spend ${preco}?`,
    sobram: (saldo: string) => `You will have ${saldo} left.`,
    confirmar: (preco: string) => `Spend ${preco}`,
  },
};

/** De onde a câmera olha para mostrar cada parte. */
const VISTAS: Record<IdDoComponente, { angulo: Angulo; distancia: number }> = {
  'asa-dianteira': { angulo: 'tres-quartos', distancia: 6.9 },
  motor: { angulo: 'lado', distancia: 6.8 },
  cambio: { angulo: 'traseira', distancia: 6.6 },
  suspensao: { angulo: 'frente', distancia: 5.8 },
  freios: { angulo: 'tres-quartos', distancia: 6.4 },
  pneus: { angulo: 'lado', distancia: 6.4 },
};
/** Onde sobra pouco espaço livre (celular, tela média) a câmera se afasta para o carro caber. */
const PROPORCAO_LARGA = 1.45;
const TELA_LARGA = 1000;
/** Os números à esquerda e os prêmios à direita cobrem esta parte do palco. */
const LARGURA_DOS_PAINEIS = 560;

/** A partir deste preço, a tela pergunta antes de gastar. */
const GASTO_ALTO = 500;

/** As abas que não são de peças (só com conta). */
const ABAS_DO_JOGO = ['inventario', 'pilotos', 'trocas', 'loja'] as const;

type AbaDoJogo = (typeof ABAS_DO_JOGO)[number];
type Aba = IdDoComponente | AbaDoJogo;

function ehDoJogo(aba: Aba): aba is AbaDoJogo {
  return (ABAS_DO_JOGO as readonly string[]).includes(aba);
}

/** Peças e baús: o carro no meio, os prêmios do dia, as peças e as vagas de baú. */
export function OficinaPage() {
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();
  const mensagem = useMensagemDaConta();
  const usuario = useUsuario();
  const carteira = useCarteira();
  const diario = useDiario();
  const meus = useMeusCarros();
  const { peca: loja } = useLoja();
  const { usar, vender, autovenda } = useOficina();
  const acaoDiaria = useAcaoDiaria();

  // ?aba=pilotos vem da corrida (trocar o token, usar os pontos).
  const [parametros] = useSearchParams();
  const [aba, setAba] = useState<Aba>(
    () => ABAS_DO_JOGO.find((id) => id === parametros.get('aba')) ?? 'asa-dianteira',
  );
  const nivel = useProgresso(Boolean(usuario.data)).data?.nivel ?? 1;
  const temDiario = diario !== null;
  useEffect(() => {
    // Quem veio direto para uma aba já chega nela, sem procurar embaixo do carro.
    if (temDiario && parametros.has('aba'))
      document.getElementById('painel-das-pecas')?.scrollIntoView?.({ block: 'end' });
  }, [temDiario, parametros]);
  const [chave, setChave] = useState<string | null>(null);
  /** O que deu errado e onde a pessoa tocou: o aviso aparece ali. */
  const [erro, setErro] = useState<{ falha: unknown; onde: string } | null>(null);
  const [janela, confirmar] = useConfirmar();
  const locale = useLocale();
  const queryClient = useQueryClient();
  const [festa, setFesta] = useState<{ id: number; texto: string } | null>(null);
  const [baus, setBaus] = useState<{
    id: number;
    tipo: TipoDoBau;
    abertura: AberturaDTO | null;
  } | null>(null);
  /** O giro da roleta na tela (null dentro dele: o servidor ainda sorteia). */
  const [roleta, setRoleta] = useState<{ id: number; giro: GiroDTO | null } | null>(null);
  const { trocas } = useTrocas();
  const contador = useRef(0);
  const painel = useRef<HTMLDivElement>(null);

  const garagem = carroDaGaragem(meus);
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
  // As peças são sempre do carro da equipe.
  const modeloDasPecas = carroDaEquipe(equipe.id);
  const componentes = COMPONENTES.map(({ id }) => ({
    id,
    pecas: pecasDoComponente(id, garagem, carteira, idioma),
  }));
  const pecas = componentes.find(({ id }) => id === aba)?.pecas ?? [];
  const escolhida =
    pecas.find((item) => item.chave === chave) ??
    pecas.find((item) => item.podeMelhorar) ??
    pecas.find((item) => item.noCarro) ??
    pecas[0];
  const { atuais, depois } = comparar(garagem, escolhida, carteira?.inventario ?? null);
  const ocupado =
    acaoDiaria.isPending ||
    loja.isPending ||
    usar.isPending ||
    vender.isPending ||
    autovenda.isPending ||
    meus.carregando ||
    baus !== null;
  const guardados = oficinaDe(carteira?.inventario).baus.length;
  const { trofeus, pontos } = pilotoDe(carteira?.inventario);
  const nosCarros = pecasNosCarros(meus.vagas);
  const espaco = carteira && espacoDoInventario(carteira.inventario, nosCarros);
  const cheio = espaco?.cheio === true && carteira?.godMode !== true;
  /** A bolinha verde de cada aba do jogo. */
  const chamam: Record<AbaDoJogo, boolean> = {
    inventario: false,
    pilotos: trofeus > 0 || pontosLivres(nivelQueLibera(carteira?.godMode, nivel), pontos) > 0,
    trocas: trocas?.abertas.some(({ minha }) => !minha) === true,
    loja: false,
  };

  /** Um viva rápido em cima do carro ("+2 Velocidade"). */
  function comemorar(texto: string) {
    contador.current += 1;
    setFesta({ id: contador.current, texto });
  }

  /** Cheio, nada novo entra: em vez do erro, a pessoa cai na venda. */
  function abrirInventario() {
    setBaus(null);
    setErro(null);
    setAba('inventario');
    requestAnimationFrame(() => painel.current?.scrollIntoView?.({ block: 'nearest' }));
  }

  /** Gasto alto pergunta antes: não tem como desfazer. */
  async function podeGastar(preco: number) {
    if (preco < GASTO_ALTO || carteira?.godMode) return true;
    const valor = formatarCreditos(preco, locale);
    return confirmar({
      titulo: t.gastar(valor),
      texto: <p>{t.sobram(formatarCreditos((carteira?.creditos ?? 0) - preco, locale))}</p>,
      confirmar: t.confirmar(valor),
    });
  }

  async function agir(acao: AcaoDiaria, preco = 0) {
    const tipo = bauDaAcao(acao);
    if (cheio && (tipo || acao.acao === 'oferta')) return abrirInventario();
    if (!(await podeGastar(preco))) return;
    contador.current += 1;
    const id = contador.current;
    setErro(null);
    if (tipo) setBaus({ id, tipo, abertura: null });
    if (acao.acao === 'girar') setRoleta({ id, giro: null });

    try {
      const { abertura, premio, giro } = await acaoDiaria.mutateAsync(acao);
      if (abertura) {
        // A resposta pode chegar depois de a pessoa fechar a espera: não passa por cima de outro baú.
        setBaus((atual) =>
          atual && atual.id !== id ? atual : { id, tipo: abertura.bau, abertura },
        );
      } else if (giro) setRoleta({ id, giro });
      else if (premio?.tipo === 'trofeus') comemorar(t.trofeus(premio.quantos));
      else if (premio && premio.tipo !== 'bau') {
        comemorar(`+${premio.quantos} ${premio.tipo === 'creditos' ? 'CR' : '◆'}`);
      } else if (acao.acao === 'oferta') {
        const oferta = diario?.ofertas.find((item) => item.id === acao.id);
        comemorar(oferta?.tipo === 'peca' ? t.peca : t.carta);
      }
    } catch (falha) {
      setBaus((atual) => (atual?.id === id ? null : atual));
      setRoleta(null);
      setErro({ falha, onde: lugarDaAcao(acao) });
    }
  }

  /** O baú demorou: lê a conta de novo, sem repetir o pedido (ele pode já ter aberto). */
  function conferirAConta() {
    setBaus(null);
    acaoDiaria.reset();
    void queryClient.invalidateQueries({ queryKey: CHAVE_DA_CARTEIRA });
    void queryClient.invalidateQueries({ queryKey: CHAVE_DO_DIARIO });
  }

  function verCarro(id: string) {
    setBaus(null);
    requestAnimationFrame(() => {
      const cartao = document.getElementById(id);
      cartao?.scrollIntoView?.({ block: 'center' });
      cartao?.querySelector<HTMLElement>('button')?.focus({ preventScroll: true });
    });
  }

  /** A peça que saiu do baú vai para o carro; se ela não couber, a tela mostra o motivo. */
  function equipar(carta: { categoria: string; peca: string }) {
    const achada = pecaDaCarta(carta);
    if (!achada) return;
    setBaus(null);
    setAba(achada.componente);
    setChave(achada.item.chave);
    if (!achada.item.motivo) porNoCarro(achada.item, true);
    requestAnimationFrame(() => painel.current?.scrollIntoView?.({ block: 'nearest' }));
  }

  function pecaDaCarta({ categoria, peca }: { categoria: string; peca: string }) {
    for (const { id, pecas: doComponente } of componentes) {
      const item = doComponente.find((uma) => uma.categoria === categoria && uma.peca.id === peca);
      if (item) return { componente: id, item };
    }
    return null;
  }

  /** O baú que esta ação abre (o check-in também abre um, nos dias 3, 6 e 7). */
  function bauDaAcao(acao: AcaoDiaria): TipoDoBau | null {
    if (acao.acao === 'bau') {
      const { tipo, id } = acao.pedido;
      return tipo === 'vaga'
        ? (diario?.vagas.find((vaga) => vaga?.id === id)?.tipo ?? 'comum')
        : tipo;
    }
    if (acao.acao === 'evento') {
      const premio = diario?.evento.premios[diario.evento.pegos];
      return premio?.tipo === 'bau' ? premio.bau : null;
    }
    if (acao.acao !== 'check-in' || !diario) return null;
    const premio = diario.checkIn.premios[diario.checkIn.dia - 1];
    return premio?.tipo === 'bau' ? premio.bau : null;
  }

  async function tentar(fazer: () => Promise<unknown>, viva: string) {
    setErro(null);
    try {
      await fazer();
      comemorar(viva);
    } catch (falha) {
      setErro({ falha, onde: 'painel' });
    }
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

  function porNoCarro(item: PecaNaTela, por: boolean) {
    setChave(item.chave);
    const comEla = comAPeca(garagem.carro, item.categoria, por ? item.peca.id : null);
    // No god mode a peça entra sem olhar teto nem nível: o carro fica marcado.
    const novo = carteira?.godMode ? { ...comEla, godMode: true as const } : comEla;
    void tentar(() => meus.guardar(garagem.vaga, novo), por ? t.noCarro : 'OK');
  }

  function venderItens(itens: ItemDaVendaDTO[], valor: number) {
    void tentar(() => vender.mutateAsync({ itens }), `+${valor} CR`);
  }

  function trocarRaridade(item: PecaNaTela, raridade: PecaNaTela['raridade']) {
    setErro(null);
    usar.mutate(
      { ...pedidoDe(item), raridade },
      { onError: (falha) => setErro({ falha, onde: 'painel' }) },
    );
  }

  const aviso = erro && { onde: erro.onde, texto: mensagem(erro.falha) };

  return (
    <div
      className={styles.pagina}
      style={{ '--fundo-da-garagem': `url(${FUNDO_DA_GARAGEM})` } as CSSProperties}
    >
      <title>{`${t.titulo} · DRS`}</title>
      {janela}
      <div className={styles.tela}>
        <Palco
          pintura={pintura}
          descricao={t.descricao(garagem.carro.nome)}
          vista={VISTAS[ehDoJogo(aba) ? 'asa-dianteira' : aba]}
        />
        {festa && (
          <p key={festa.id} className={styles.festa} role="status">
            {festa.texto}
          </p>
        )}

        <div className={styles.carro}>
          <h1 className={styles.escondido}>{t.titulo}</h1>
          <h2>{garagem.carro.nome}</h2>
          <p>{garagem.guardado ? t.seuCarro : t.exemplo}</p>
          {carteira && (
            <Saldo carteira={carteira}>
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
            </Saldo>
          )}
        </div>
        <Numeros atuais={atuais} depois={ehDoJogo(aba) ? atuais : depois} />

        {diario ? (
          <PremiosDoDia
            diario={diario}
            guardados={guardados}
            erro={aviso}
            ocupado={ocupado}
            aoAgir={(acao) => void agir(acao)}
          />
        ) : (
          !usuario.data &&
          !usuario.isPending && (
            <section className={styles.premios}>
              <article className={styles.premio} data-pronto="">
                <Bau tipo="diario" />
                <div>
                  <h3>{t.convite}</h3>
                  <p>{t.conviteTexto}</p>
                </div>
                <Link to="/entrar?voltar=/oficina" className={styles.vermelho}>
                  {t.entrar}
                </Link>
              </article>
            </section>
          )
        )}

        <div className={styles.abas} role="tablist" aria-label={t.partes} onKeyDown={setasNasAbas}>
          {componentes.map(({ id, pecas: doComponente }) => (
            <button
              key={id}
              type="button"
              role="tab"
              id={`aba-${id}`}
              aria-selected={aba === id}
              aria-controls="painel-das-pecas"
              tabIndex={aba === id ? 0 : -1}
              onClick={() => setAba(id)}
            >
              {NOMES_DOS_COMPONENTES[idioma][id]}
              {doComponente.some((item) => item.podeMelhorar) && (
                <i role="img" aria-label={t.dica} />
              )}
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

        <div
          ref={painel}
          className={styles.painel}
          id="painel-das-pecas"
          role="tabpanel"
          aria-labelledby={`aba-${aba}`}
        >
          {aviso?.onde === 'painel' && (
            <p className={styles.erro} role="alert">
              {aviso.texto}
            </p>
          )}
          {aba === 'loja' && diario ? (
            <LojaDoDia
              diario={diario}
              modelo={modeloDasPecas}
              creditos={carteira?.creditos ?? 0}
              gratis={carteira?.godMode === true}
              ocupado={ocupado}
              aoAgir={(acao, preco) => void agir(acao, preco)}
            />
          ) : aba === 'inventario' && carteira ? (
            <Inventario
              carteira={carteira}
              componentes={componentes}
              nosCarros={nosCarros}
              modelo={modeloDasPecas}
              ocupado={ocupado}
              aoVender={venderItens}
              aoMudarAutovenda={(escolha) => {
                setErro(null);
                autovenda.mutate(escolha, {
                  onError: (falha) => setErro({ falha, onde: 'painel' }),
                });
              }}
            />
          ) : aba === 'pilotos' && carteira ? (
            <Pilotos carteira={carteira} ocupado={ocupado} aoAgir={(acao) => void agir(acao)} />
          ) : aba === 'trocas' && carteira ? (
            <Trocas carteira={carteira} modelo={modeloDasPecas} aoComemorar={comemorar} />
          ) : (
            <>
              <FilaDePecas
                pecas={pecas}
                escolhida={escolhida}
                modelo={modeloDasPecas}
                aoEscolher={setChave}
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
                  aoUsar={(por) => porNoCarro(escolhida, por)}
                  aoTrocarRaridade={(raridade) => trocarRaridade(escolhida, raridade)}
                />
              )}
            </>
          )}
        </div>

        {diario && (
          <VagasDeBau
            diario={diario}
            creditos={carteira?.creditos ?? 0}
            gratis={carteira?.godMode === true}
            erro={aviso}
            ocupado={ocupado}
            aoAgir={(acao, preco) => void agir(acao, preco)}
          />
        )}
      </div>

      {carteira && <Colecao carteira={carteira} meus={meus} />}

      {roleta && (
        <GiroDaRoleta
          key={roleta.id}
          giro={roleta.giro}
          trofeus={trofeus}
          aoGirar={() => void agir({ acao: 'girar' })}
          aoFechar={() => setRoleta(null)}
        />
      )}

      {baus && (
        <AberturaDoBau
          key={baus.id}
          bau={baus.tipo}
          abertura={baus.abertura}
          modelo={modeloDasPecas}
          restantes={baus.tipo === 'guardado' ? guardados : 0}
          aoAbrirOutro={() => void agir({ acao: 'bau', pedido: { tipo: 'guardado' } })}
          aoFechar={() => setBaus(null)}
          aoConferir={conferirAConta}
          aoVerCarro={verCarro}
          podeEquipar={(carta) => pecaDaCarta(carta)?.item.noCarro === false}
          aoEquipar={equipar}
        />
      )}
    </div>
  );
}

/** Em que cartão a pessoa tocou: é ali que o erro aparece. */
function lugarDaAcao(acao: AcaoDiaria) {
  if (acao.acao === 'check-in' || acao.acao === 'evento') return acao.acao;
  if (acao.acao === 'iniciar') return `vaga-${acao.id}`;
  if (acao.acao !== 'bau') return 'painel';
  const { tipo, id } = acao.pedido;
  if (tipo === 'vaga') return `vaga-${id}`;
  return tipo === 'diamante' ? 'painel' : tipo;
}

/** O carro da pessoa em 3D, ocupando a tela, com a câmera na parte escolhida. */
function Palco({
  pintura,
  descricao,
  vista,
}: {
  pintura: ReturnType<typeof pinturaDe>;
  descricao: string;
  vista: (typeof VISTAS)[IdDoComponente];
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

function Saldo({ carteira, children }: { carteira: CarteiraDTO; children: ReactNode }) {
  const t = useTextos(TEXTOS);
  const locale = useLocale();

  return (
    <ul className={styles.saldo}>
      <li title={t.creditos}>
        <i className={styles.moeda} />
        {carteira.creditos.toLocaleString(locale)} CR
      </li>
      <li title={t.fragmentos}>
        <i className={styles.cristal} />
        {oficinaDe(carteira.inventario).fragmentos.toLocaleString(locale)}
        <span className={styles.escondido}>{t.fragmentos}</span>
      </li>
      {children}
    </ul>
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
