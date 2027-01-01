import {
  type AberturaDTO,
  autovendaDe,
  cartasDaPeca,
  type CartaDePecaDTO,
  espacoDoInventario,
  type ItemDaVendaDTO,
  oficinaDe,
  type OrigemDaAbertura,
  type PedidoDeGiroDTO,
  pecasNosCarros,
  pilotoDe,
  REGRAS_DOS_GIROS,
  valorDoItem,
} from '@drs/contracts';
import { useQueryClient } from '@tanstack/react-query';
import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { useLocale, useTextos } from '../../shared/i18n/idioma';
import { useUsuario } from '../conta/api';
import { useProgresso } from '../corrida/progresso';
import { useMensagemDaConta } from '../conta/mensagens';
import { CHAVE_DA_CARTEIRA, CHAVE_DO_DIARIO, formatarCreditos } from '../montagem/loja';
import { AberturaDoBau } from './AberturaDoBau';
import { type AcaoDiaria, useAcaoDiaria, useDiario, useOficina } from './api';
import { AreasDoJogo } from './AreasDoJogo';
import { ConviteDosBaus } from './AtalhoDosBaus';
import styles from './Baus.module.css';
import { BausDeTeste } from './BausDeTeste';
import { BausParaAbrir } from './BausParaAbrir';
import { FUNDO_DA_GARAGEM } from './cartas';
import { Garantias } from './Garantias';
import { Giros } from './Giros';
import oficina from './Oficina.module.css';
import { PremiosDoDia } from './PremiosDoDia';
import { useConfirmarGasto, useFesta } from './useFesta';
import { useGaragemDePecas } from './useGaragemDePecas';
import { VendaAutomatica } from './VendaAutomatica';

const TEXTOS = {
  pt: {
    titulo: 'Baús',
    subtitulo: 'Abriu, ganhou: tudo sai na hora.',
    premios: 'Prêmios de hoje',
    espaco: 'Espaço para peças',
    lugares: (usado: number, limite: number) => `${usado} de ${limite}`,
    semLimite: 'Sem limite no god mode',
    cheio: 'Cheio! Venda peças para abrir mais.',
    vender: (n: number, valor: string) => `Vender ${n} repetidas · +${valor}`,
    verPecas: 'Ver minhas peças',
    girar: (n: number, preco: string) => `Girar ${n}x · ${preco}`,
    gratis: 'grátis',
    vivaDosTrofeus: (n: number) => (n === 1 ? '+1 troféu!' : `+${n} troféus!`),
    semCreditos: 'Seus créditos acabaram.',
    correr: 'Corra e ganhe mais',
    depois: 'Corra a primeira vez para liberar os giros, as missões e os outros prêmios.',
    primeira: 'Correr agora',
    trofeus: (n: number) =>
      n === 1 ? '+1 troféu para a roleta do piloto' : `+${n} troféus para a roleta do piloto`,
  },
  en: {
    titulo: 'Crates',
    subtitulo: 'Open it, get it: everything drops right away.',
    premios: 'Today’s prizes',
    espaco: 'Room for parts',
    lugares: (usado: number, limite: number) => `${usado} of ${limite}`,
    semLimite: 'No limit in god mode',
    cheio: 'Full! Sell parts to open more.',
    vender: (n: number, valor: string) => `Sell ${n} spares · +${valor}`,
    verPecas: 'See my parts',
    girar: (n: number, preco: string) => `Spin ${n}x · ${preco}`,
    gratis: 'free',
    vivaDosTrofeus: (n: number) => (n === 1 ? '+1 trophy!' : `+${n} trophies!`),
    semCreditos: 'You are out of credits.',
    correr: 'Race and earn more',
    depois: 'Run your first race to unlock spins, missions and the other prizes.',
    primeira: 'Race now',
    trofeus: (n: number) =>
      n === 1 ? '+1 trophy for the driver wheel' : `+${n} trophies for the driver wheel`,
  },
};

interface NaTela {
  id: number;
  origem: OrigemDaAbertura;
  /** null enquanto o servidor sorteia. */
  abertura: AberturaDTO | null;
  /** O giro que abriu, para repetir. */
  giro: PedidoDeGiroDTO | null;
  trofeus: number;
}

/** Em que cartão a pessoa tocou: é ali que o erro aparece. */
function lugarDaAcao(acao: AcaoDiaria) {
  if (acao.acao === 'giro') return 'giros';
  if (acao.acao !== 'bau') return acao.acao;
  const { tipo } = acao.pedido;
  return tipo === 'vaga' || tipo === 'guardado' || tipo === 'todos' ? 'para-abrir' : tipo;
}

/** Os baús num lugar só: os giros, os baús para abrir e os prêmios do dia. */
export function BausPage() {
  const t = useTextos(TEXTOS);
  const locale = useLocale();
  const mensagem = useMensagemDaConta();
  const navegar = useNavigate();
  const usuario = useUsuario();
  const queryClient = useQueryClient();
  const diario = useDiario();
  const progresso = useProgresso(Boolean(usuario.data)).data;
  const { carteira, meus, categorias, modelo, pecaDaCarta, porNoCarro } = useGaragemDePecas();
  const { vender, autovenda } = useOficina();
  const acaoDiaria = useAcaoDiaria();
  const [janela, podeGastar] = useConfirmarGasto(carteira);
  const [festa, comemorar] = useFesta();
  /** O que deu errado e onde a pessoa tocou: o aviso aparece ali. */
  const [erro, setErro] = useState<{ falha: unknown; onde: string } | null>(null);
  const [naTela, setNaTela] = useState<NaTela | null>(null);
  const [automatico, setAutomatico] = useState(false);
  const contador = useRef(0);

  // Quem vem do resultado da corrida já para nos baús que ganhou.
  const { hash } = useLocation();
  const temDiario = diario !== null;
  useEffect(() => {
    if (temDiario && hash) {
      document.getElementById(hash.slice(1))?.scrollIntoView?.({ block: 'center' });
    }
  }, [temDiario, hash]);

  const gratis = carteira?.godMode === true;
  // Conta que ainda não correu vê só o que abrir; o resto chega depois da primeira corrida.
  const novato = !gratis && progresso?.nivel === 1 && progresso.noNivel === 0;
  const semConta = !usuario.data && !usuario.isPending;
  const creditos = carteira?.creditos ?? 0;
  const guardados = oficinaDe(carteira?.inventario).baus.length;
  const daCorrida = diario?.vagas ?? [];
  const nosCarros = pecasNosCarros(meus.vagas);
  const espaco = carteira && espacoDoInventario(carteira.inventario, nosCarros);
  const cheio = espaco?.cheio === true && !gratis;
  const ocupado =
    acaoDiaria.isPending ||
    vender.isPending ||
    autovenda.isPending ||
    meus.carregando ||
    naTela !== null;
  const aviso = erro && { onde: erro.onde, texto: mensagem(erro.falha) };
  const repetidas = carteira
    ? categorias.flatMap(({ pecas }) =>
        pecas
          .filter(({ nivel, chave }) => nivel !== undefined && !nosCarros.has(chave))
          .map(({ chave }): ItemDaVendaDTO => {
            const quantas = cartasDaPeca(oficinaDe(carteira.inventario), chave);
            return { chave, repetidas: quantas, inteira: false };
          })
          .filter((item) => item.repetidas > 0),
      )
    : [];
  const quantasRepetidas = repetidas.reduce((soma, item) => soma + item.repetidas, 0);
  const valorDasRepetidas = carteira
    ? repetidas.reduce((soma, item) => soma + valorDoItem(carteira.inventario, item), 0)
    : 0;

  const precoDo = ({ nivel, quantos }: PedidoDeGiroDTO) =>
    gratis ? 0 : REGRAS_DOS_GIROS[nivel].levas[quantos];

  /** O baú que esta ação abre (o check-in e o evento também dão baú, em alguns dias). */
  function bauDaAcao(acao: AcaoDiaria): OrigemDaAbertura | null {
    if (acao.acao === 'giro') return `giro-${acao.pedido.nivel}`;
    if (acao.acao === 'bau') {
      const { tipo, id } = acao.pedido;
      if (tipo === 'vaga') return daCorrida.find((bau) => bau.id === id)?.tipo ?? 'comum';
      return tipo === 'todos' ? (daCorrida[0]?.tipo ?? 'guardado') : tipo;
    }
    const premio =
      acao.acao === 'evento'
        ? diario?.evento.premios[diario.evento.pegos]
        : acao.acao === 'check-in'
          ? diario?.checkIn.premios[diario.checkIn.dia - 1]
          : undefined;
    return premio?.tipo === 'bau' ? premio.bau : null;
  }

  async function agir(acao: AcaoDiaria) {
    const origem = bauDaAcao(acao);
    if (cheio && origem) {
      setNaTela(null);
      document.getElementById('espaco')?.scrollIntoView?.({ block: 'center' });
      return;
    }
    contador.current += 1;
    const id = contador.current;
    const giro = acao.acao === 'giro' ? acao.pedido : null;
    const antes = pilotoDe(carteira?.inventario).trofeus;
    setErro(null);
    if (origem) setNaTela({ id, origem, abertura: null, giro, trofeus: 0 });

    try {
      const { abertura, premio, carteira: nova } = await acaoDiaria.mutateAsync(acao);
      if (abertura) {
        const trofeus = Math.max(0, pilotoDe(nova.inventario).trofeus - antes);
        // A resposta pode chegar depois de a pessoa fechar a espera: não passa por cima de outro baú.
        setNaTela((atual) =>
          atual && atual.id !== id ? atual : { id, origem: abertura.bau, abertura, giro, trofeus },
        );
      } else if (premio?.tipo === 'trofeus') comemorar(t.vivaDosTrofeus(premio.quantos));
      else if (premio && premio.tipo !== 'bau') {
        comemorar(`+${premio.quantos} ${premio.tipo === 'creditos' ? 'CR' : '◆'}`);
      }
    } catch (falha) {
      setNaTela((atual) => (atual?.id === id ? null : atual));
      setErro({ falha, onde: lugarDaAcao(acao) });
    }
  }

  async function girar(pedido: PedidoDeGiroDTO) {
    if (!(await podeGastar(precoDo(pedido)))) return;
    void agir({ acao: 'giro', pedido });
  }

  /** O próximo baú fechado, ou o mesmo giro de novo. */
  function abrirOutro() {
    const [proximo] = daCorrida;
    if (naTela?.giro) void agir({ acao: 'giro', pedido: naTela.giro });
    else if (proximo) void agir({ acao: 'bau', pedido: { tipo: 'vaga', id: proximo.id } });
    else void agir({ acao: 'bau', pedido: { tipo: 'guardado' } });
  }

  /** O baú demorou: lê a conta de novo, sem repetir o pedido (ele pode já ter aberto). */
  function conferirAConta() {
    setNaTela(null);
    acaoDiaria.reset();
    void queryClient.invalidateQueries({ queryKey: CHAVE_DA_CARTEIRA });
    void queryClient.invalidateQueries({ queryKey: CHAVE_DO_DIARIO });
  }

  async function venderRepetidas() {
    setErro(null);
    try {
      await vender.mutateAsync({ itens: repetidas });
      comemorar(`+${valorDasRepetidas} CR`);
    } catch (falha) {
      setErro({ falha, onde: 'espaco' });
    }
  }

  function noCarro(carta: CartaDePecaDTO) {
    const item = pecaDaCarta(carta);
    if (!item) return null;
    if (item.noCarro) return 'sim';
    return item.motivo ? null : 'pode';
  }

  function equipar(carta: CartaDePecaDTO) {
    const item = pecaDaCarta(carta);
    if (item) porNoCarro(item, true).catch((falha: unknown) => setErro({ falha, onde: 'espaco' }));
  }

  const venda = quantasRepetidas > 0 && (
    <button
      type="button"
      className={oficina.dourado}
      disabled={vender.isPending}
      onClick={() => void venderRepetidas()}
    >
      {t.vender(quantasRepetidas, formatarCreditos(valorDasRepetidas, locale))}
    </button>
  );
  const giroNaTela = naTela?.giro;
  const semCreditos = giroNaTela ? creditos < precoDo(giroNaTela) : false;

  return (
    <div
      className={`${oficina.pagina} ${styles.pagina}`}
      style={{ '--fundo-da-garagem': `url(${FUNDO_DA_GARAGEM})` } as CSSProperties}
    >
      <title>{`${t.titulo} · DRS`}</title>
      {janela}
      <AreasDoJogo />
      <div className={styles.tela}>
        <header className={styles.cabecalho}>
          <h1>{t.titulo}</h1>
          <p>{t.subtitulo}</p>
        </header>
        {festa}

        <div className={styles.principal}>
          {semConta && <ConviteDosBaus voltar="/baus" />}
          <BausDeTeste ocupado={ocupado} />
          {!semConta && (
            <BausParaAbrir
              daCorrida={daCorrida}
              guardados={guardados}
              erro={aviso}
              ocupado={ocupado || !carteira}
              aoAbrir={(pedido) => void agir({ acao: 'bau', pedido })}
            />
          )}
          {novato && (
            <p className={styles.primeiroPasso}>
              {t.depois}{' '}
              <Link to="/corrida" className={oficina.vermelho}>
                {t.primeira}
              </Link>
            </p>
          )}
          {!novato && (
            <Giros
              carteira={carteira}
              erro={aviso}
              ocupado={ocupado}
              automatico={automatico}
              aoMudarAutomatico={setAutomatico}
              aoGirar={(pedido) => void girar(pedido)}
            />
          )}
          {!novato && carteira && espaco && (
            <section
              id="espaco"
              className={styles.espaco}
              data-cheio={cheio || undefined}
              aria-label={t.espaco}
            >
              <div>
                <h2>
                  {t.espaco}{' '}
                  <em>{gratis ? t.semLimite : t.lugares(espaco.usado, espaco.limite)}</em>
                </h2>
                {!gratis && (
                  <progress max={espaco.limite} value={espaco.usado} aria-label={t.espaco} />
                )}
                {cheio && <p>{t.cheio}</p>}
                {aviso?.onde === 'espaco' && (
                  <p className={oficina.erro} role="alert">
                    {aviso.texto}
                  </p>
                )}
                <div className={styles.botoes}>
                  {venda}
                  <Link to="/oficina?aba=inventario" className={oficina.discreto}>
                    {t.verPecas}
                  </Link>
                </div>
              </div>
              <VendaAutomatica
                autovenda={autovendaDe(carteira.inventario)}
                ocupado={ocupado}
                aoMudar={(escolha) => {
                  setErro(null);
                  autovenda.mutate(escolha, {
                    onError: (falha) => setErro({ falha, onde: 'espaco' }),
                  });
                }}
              />
            </section>
          )}
        </div>

        {diario && (
          <PremiosDoDia
            diario={diario}
            soGratis={novato}
            erro={aviso}
            ocupado={ocupado}
            aoAgir={(acao) => void agir(acao)}
          />
        )}
      </div>

      {!novato && carteira && <Garantias carteira={carteira} />}

      {naTela && (
        <AberturaDoBau
          key={naTela.id}
          bau={naTela.origem}
          abertura={naTela.abertura}
          modelo={modelo}
          restantes={cheio ? 0 : daCorrida.length + guardados}
          aoAbrirOutro={abrirOutro}
          aoFechar={() => setNaTela(null)}
          aoConferir={conferirAConta}
          aoVerCarro={(id) => void navegar(`/colecao?aba=historicos#${id}`)}
          noCarro={noCarro}
          aoEquipar={equipar}
          {...(giroNaTela && {
            giros: {
              repetir:
                cheio || semCreditos
                  ? null
                  : t.girar(
                      giroNaTela.quantos,
                      gratis ? t.gratis : formatarCreditos(precoDo(giroNaTela), locale),
                    ),
              automatico,
              aoMudarAutomatico: setAutomatico,
            },
          })}
          aviso={
            naTela.abertura && (
              <div className={styles.avisos}>
                {naTela.trofeus > 0 && <p>{t.trofeus(naTela.trofeus)}</p>}
                {aviso?.onde === 'espaco' && <p role="alert">{aviso.texto}</p>}
                {cheio ? (
                  <>
                    <p role="status">{t.cheio}</p>
                    {venda || (
                      <Link to="/oficina?aba=inventario" className={oficina.dourado}>
                        {t.verPecas}
                      </Link>
                    )}
                  </>
                ) : (
                  semCreditos && (
                    <p role="status">
                      {t.semCreditos} <Link to="/corrida">{t.correr}</Link>
                    </p>
                  )
                )}
              </div>
            )
          }
        />
      )}
    </div>
  );
}
