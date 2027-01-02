import {
  avisoDoCarro,
  bausComSorteExtra,
  baseLiberada,
  CARRO_DO_SENNA,
  CARROS,
  carrosQueFaltam,
  type CarroDoJogo,
  type CarroMontadoDTO,
  type Categoria,
  carroEscalado,
  CHANCES_DOS_CARROS,
  COSMETICO_DO_SENNA,
  decalquesParaTexto,
  faltaParaAGarantia,
  fichaComInventario,
  GARANTIA_DOS_BAUS,
  inventarioVazio,
  montarDaColecao,
  nomeDaCategoria,
  nomeDoCarro,
  oficinaDe,
  organizarGaragem,
  PRECO_DE_OUTRA_BASE,
  rankDosPontos,
  situacaoDoCarro,
  situacaoNaPista,
  SORTE_EXTRA,
  temCarro,
  temCosmetico,
  veiculoPronto,
} from '@drs/contracts';
import { useEffect, useId, useState, type CSSProperties } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { useIdioma, useLocale, useTextos } from '../../shared/i18n/idioma';
import { useRolarAteAncora } from '../../shared/lib/useRolarAteAncora';
import { useConfirmar } from '../../shared/ui/Confirmar';
import botao from '../../shared/ui/botao.module.css';
import { AvisoDeConfirmar } from '../conta/AvisoDeConfirmar';
import { useMensagemDaConta } from '../conta/mensagens';
import { enderecoDoLado } from '../garagem/arquivos';
import { FotoDeEstudio } from '../garagem/FotoDeEstudio';
import { modeloDoCarro } from '../garagem/modelos';
import { temVitrine } from '../garagem/useFotoDeVitrine';
import { useFotoDoLado } from '../garagem/useFotoDoLado';
import { CORES_DAS_RARIDADES, NOMES_DAS_RARIDADES, seloDe } from '../oficina/cartas';
import { equipePorId } from './catalogo';
import { formatarCreditos, useCarteira, useLoja } from './loja';
import { montagemDoCarro, type useMeusCarros } from './meus-carros';
import { pinturaDe } from './pintura-do-carro';
import { RenomearCarro } from './RenomearCarro';
import styles from './MontagemPage.module.css';

/** Quanto tempo o "Desfazer" fica na tela depois de apagar ou voltar ao de fábrica. */
const TEMPO_PARA_DESFAZER = 8000;

const TEXTOS = {
  pt: {
    titulo: 'Seus carros',
    resumo: 'Cada carro é seu do jeito que você deixar. Toque em Editar para mudar tudo.',
    naConta: 'Eles ficam salvos na sua conta.',
    noNavegador: 'Por enquanto eles ficam só neste navegador.',
    entrar: 'Entre para guardar na conta',
    carregando: 'Carregando seus carros…',
    corre: (liga: string) => `Corre por você · ${liga}`,
    escalar: 'Correr com este',
    escalado: (nome: string, liga: string) => `${nome} agora corre por você (${liga}).`,
    editar: 'Editar',
    mais: 'Mais',
    renomear: 'Renomear',
    renomeado: (nome: string) => `Agora o carro se chama ${nome}.`,
    nota: (nota: number) => `nota ${nota}`,
    mostrar: 'Mostrar',
    todos: 'Todos',
    ordem: 'Ordem',
    ordens: { padrao: 'Padrão', nota: 'Maior nota', nome: 'Nome' },
    exposto: 'No perfil',
    expor: 'Mostrar no perfil',
    perguntaExpor: (nome: string) => `Mostrar ${nome} no seu perfil?`,
    textoExpor: (novo: string, antigo: string) =>
      `O seu perfil e a vitrine de garagens passam a mostrar ${novo} no lugar de ${antigo}.`,
    simExpor: 'Mostrar no perfil',
    fabrica: 'Voltar ao de fábrica',
    perguntaFabrica: (nome: string) => `Voltar ${nome} ao de fábrica?`,
    textoFabrica: 'Pintura, adesivos, peças e nome voltam ao original. O carro continua seu.',
    voltouAoDeFabrica: (nome: string) => `${nome} voltou ao de fábrica.`,
    antigos: 'Carros antigos',
    sobreAntigos:
      'Você tinha mais de um destes guardado. Agora cada carro é um só: escolha qual vale ou apague.',
    usar: 'Usar este',
    usado: (nome: string) => `${nome} agora é o do cartão.`,
    excluir: 'Apagar',
    perguntaExcluir: (nome: string) => `Apagar ${nome}?`,
    textoExcluir: 'Este carro antigo sai da garagem.',
    textoExcluirExposto: 'Ele também sai do seu perfil e da vitrine de garagens.',
    simExcluir: 'Apagar carro',
    excluido: (nome: string) => `${nome} foi apagado.`,
    desfazer: 'Desfazer',
    voltou: (nome: string) => `${nome} voltou.`,
    exposicao: (nome: string) => `${nome} agora aparece no seu perfil.`,
    correr: 'Levar para a pista',
    paraGanhar: 'Para ganhar',
    tentativa: 'Cada baú é uma tentativa. Acertou, o carro é seu!',
    giros: 'Os giros também: quanto mais caro o giro, maior a chance.',
    chances: 'Chance de carro por tentativa',
    sorte: (n: number, vezes: number) =>
      n === 1
        ? `Seu projeto virou sorte: ${vezes}× mais chance de carro lendário no próximo baú!`
        : `Seus projetos viraram sorte: ${vezes}× mais chance de carro lendário nos próximos ${n} baús!`,
    garantido: (n: number) => (n <= 1 ? 'Garantido no próximo baú!' : `Garantido em até ${n} baús`),
    daLiga: (liga: string) => `Alcance o Rank ${liga} e ele é seu!`,
    gratis: 'Pegar grátis',
    liberar: (preco: string) => `Liberar · ${preco}`,
    perguntaBase: (nome: string) => `Liberar o carro da ${nome}?`,
    textoBase: (preco: string, depois: string) =>
      `Você gasta ${preco} e fica com ${depois}. Créditos gastos não voltam.`,
  },
  en: {
    titulo: 'Your cars',
    resumo: 'Every car is yours the way you leave it. Tap Edit to change anything.',
    naConta: 'They are saved in your account.',
    noNavegador: 'For now they are only saved in this browser.',
    entrar: 'Sign in to keep them in your account',
    carregando: 'Loading your cars…',
    corre: (liga: string) => `Races for you · ${liga}`,
    escalar: 'Race this one',
    escalado: (nome: string, liga: string) => `${nome} now races for you (${liga}).`,
    editar: 'Edit',
    mais: 'More',
    renomear: 'Rename',
    renomeado: (nome: string) => `The car is now called ${nome}.`,
    nota: (nota: number) => `rating ${nota}`,
    mostrar: 'Show',
    todos: 'All',
    ordem: 'Order',
    ordens: { padrao: 'Default', nota: 'Highest rating', nome: 'Name' },
    exposto: 'On profile',
    expor: 'Show on profile',
    perguntaExpor: (nome: string) => `Show ${nome} on your profile?`,
    textoExpor: (novo: string, antigo: string) =>
      `Your profile and the garages showcase will show ${novo} instead of ${antigo}.`,
    simExpor: 'Show on profile',
    fabrica: 'Back to stock',
    perguntaFabrica: (nome: string) => `Take ${nome} back to stock?`,
    textoFabrica: 'Livery, stickers, parts and name go back to the original. The car stays yours.',
    voltouAoDeFabrica: (nome: string) => `${nome} is back to stock.`,
    antigos: 'Old cars',
    sobreAntigos:
      'You had more than one of these saved. Each car is now a single one: pick which counts or delete.',
    usar: 'Use this one',
    usado: (nome: string) => `${nome} is now the one on the card.`,
    excluir: 'Delete',
    perguntaExcluir: (nome: string) => `Delete ${nome}?`,
    textoExcluir: 'This old car leaves the garage.',
    textoExcluirExposto: 'It also leaves your profile and the garages showcase.',
    simExcluir: 'Delete car',
    excluido: (nome: string) => `${nome} was deleted.`,
    desfazer: 'Undo',
    voltou: (nome: string) => `${nome} is back.`,
    exposicao: (nome: string) => `${nome} now shows on your profile.`,
    correr: 'Take it to the track',
    paraGanhar: 'To win',
    tentativa: 'Every crate is a try. Hit it and the car is yours!',
    giros: 'So are spins: the pricier the spin, the better the odds.',
    chances: 'Car chance per try',
    sorte: (n: number, vezes: number) =>
      n === 1
        ? `Your blueprint became luck: ${vezes}× the chance of a legendary car in your next crate!`
        : `Your blueprints became luck: ${vezes}× the chance of a legendary car in your next ${n} crates!`,
    garantido: (n: number) =>
      n <= 1 ? 'Guaranteed in the next crate!' : `Guaranteed within ${n} crates`,
    daLiga: (liga: string) => `Reach ${liga} Rank and it is yours!`,
    gratis: 'Get it free',
    liberar: (preco: string) => `Unlock · ${preco}`,
    perguntaBase: (nome: string) => `Unlock the ${nome} car?`,
    textoBase: (preco: string, depois: string) =>
      `You spend ${preco} and keep ${depois}. Spent credits don’t come back.`,
  },
};

type Ordem = 'padrao' | 'nota' | 'nome';

interface Props {
  meus: ReturnType<typeof useMeusCarros>;
}

/** O carro com a pintura e os adesivos dele, como no palco 3D quando o aparelho aguenta. */
function FotoDaVaga({ carro }: { carro: CarroMontadoDTO }) {
  const lido = montagemDoCarro(carro);
  const [noEstudio] = useState(temVitrine);
  if (!lido) return null;
  if (!noEstudio) return <FotoDeLado carro={carro} lido={lido} />;
  return (
    <FotoDeEstudio
      modelo={modeloDaFoto({ carro, lido })}
      tinta={lido.tinta}
      adesivos={decalquesParaTexto(lido.decalques)}
      kit={carro.kit ?? null}
      cor={lido.equipe.cor}
    />
  );
}

interface PropsDaFoto {
  carro: CarroMontadoDTO;
  lido: NonNullable<ReturnType<typeof montagemDoCarro>>;
}

function modeloDaFoto({ carro, lido }: PropsDaFoto) {
  return pinturaDe(
    lido.equipe,
    lido.montagem,
    lido.tinta,
    lido.volante,
    lido.decalques,
    carro.carro,
  ).modelo;
}

// O nome do carro está logo abaixo: a foto é decorativa.
function FotoDeLado({ carro, lido }: PropsDaFoto) {
  const foto = useFotoDoLado(
    modeloDaFoto({ carro, lido }),
    lido.tinta,
    decalquesParaTexto(lido.decalques),
    carro.kit ?? null,
  );
  return <img src={foto} alt="" width={1200} height={360} loading="lazy" decoding="async" />;
}

interface Cartao {
  doJogo: CarroDoJogo;
  /** O nome do carro de fábrica. */
  original: string;
  /** A vaga com a personalização (null: ainda de fábrica). */
  vaga: number | null;
  /** O que está guardado, ou o de fábrica. */
  carro: CarroMontadoDTO;
  meu: boolean;
  nota: number;
}

interface Desfazer {
  vaga: number;
  carro: CarroMontadoDTO;
  estavaExposto: boolean;
  /** Apagado (o carro volta) ou só voltou ao de fábrica. */
  apagado: boolean;
}

/**
 * A garagem: um cartão por carro. Os que a pessoa tem em cima, prontos para
 * editar; embaixo, os que faltam ganhar. Repetidos de antes ficam em "Carros
 * antigos", sem nada ser perdido.
 */
export function MinhaGaragem({ meus }: Props) {
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();
  const locale = useLocale();
  const carteira = useCarteira();
  const { base } = useLoja();
  const navegar = useNavigate();
  const inventario = carteira?.inventario ?? null;
  const id = useId();
  const [aviso, setAviso] = useState('');
  const [falha, setFalha] = useState<unknown>(null);
  const [desfazer, setDesfazer] = useState<Desfazer | null>(null);
  const [renomeando, setRenomeando] = useState<number | null>(null);
  const [filtro, setFiltro] = useState<Categoria | null>(null);
  const [ordem, setOrdem] = useState<Ordem>('padrao');
  const { vagas, exposto, escalados, naConta, carregando, erro } = meus;
  const godMode = carteira?.godMode === true;
  // Quem corre pela pessoa na liga dela: só faz diferença na conta, onde há corrida valendo.
  const liga = carteira ? rankDosPontos(carteira.pontos) : null;
  const nomeDaLiga = liga && nomeDaCategoria(liga, idioma);
  const escalado = liga && carroEscalado({ vagas, exposto, escalados }, liga);
  const rank = godMode ? 'F1' : rankDosPontos(carteira?.pontos ?? 0);
  const posse = inventario ?? inventarioVazio();
  const { doCartao, antigos } = organizarGaragem({ vagas, exposto, escalados });
  const mensagem = useMensagemDaConta();
  const [janela, confirmar] = useConfirmar();

  const nomeOriginal = (carro: CarroDoJogo) =>
    carro.equipe
      ? `F1 2026 ${equipePorId(carro.equipe)?.nome ?? carro.equipe}`
      : nomeDoCarro(carro, idioma);

  /** Como o carro sai da caixa. O F1 de 2026 comprado é guardado só pela equipe. */
  function deFabrica(doJogo: CarroDoJogo): CarroMontadoDTO {
    const montado = { ...montarDaColecao(doJogo), nome: nomeOriginal(doJogo).slice(0, 30) };
    if (doJogo.equipe && !((posse.colecao?.[doJogo.id] ?? 0) > 0)) delete montado.carro;
    return montado;
  }

  const cartoes: Cartao[] = CARROS.filter(
    (carro) => veiculoPronto(carro.veiculo) || doCartao.has(carro.id),
  ).map((doJogo) => {
    const vaga = doCartao.get(doJogo.id) ?? null;
    const carro = (vaga === null ? null : vagas[vaga]) ?? deFabrica(doJogo);
    // Sem conta não há baú nem loja: dá para montar qualquer F1 de 2026.
    const meu =
      vaga !== null ||
      godMode ||
      (doJogo.equipe
        ? !carteira || posse.bases.includes(doJogo.equipe) || (posse.colecao?.[doJogo.id] ?? 0) > 0
        : temCarro(posse, rank, doJogo));
    return {
      doJogo,
      original: nomeOriginal(doJogo),
      vaga,
      carro,
      meu,
      nota: fichaComInventario(carro, inventario)?.nota ?? 0,
    };
  });
  const categorias = [
    ...new Set(cartoes.filter((item) => item.meu).map((c) => c.doJogo.categoria)),
  ];
  // Se o último carro da categoria escolhida saiu, voltam todos.
  const escolhida = filtro && categorias.includes(filtro) ? filtro : null;
  const meusNaTela = cartoes
    .filter((item) => item.meu && (!escolhida || item.doJogo.categoria === escolhida))
    .sort((a, b) =>
      ordem === 'nota'
        ? b.nota - a.nota
        : ordem === 'nome'
          ? a.carro.nome.localeCompare(b.carro.nome)
          : // Os que a pessoa já mexeu vêm primeiro, na ordem em que entraram.
            (a.vaga ?? vagas.length) - (b.vaga ?? vagas.length),
    );
  const faltam = cartoes.filter((item) => !item.meu);
  const colecao = posse.colecao;
  const naRoda = (['epica', 'lendaria', 'mitica'] as const).filter(
    (raridade) => carrosQueFaltam(colecao, raridade).length > 0,
  );
  const comSorte = bausComSorteExtra(colecao);
  // A primeira mítica garantida é a pintura do Senna; a segunda, o MP4/5.
  const ateOMitico = inventario
    ? faltaParaAGarantia(oficinaDe(inventario)).mitica +
      (temCosmetico(inventario.colecao, COSMETICO_DO_SENNA) ? 0 : GARANTIA_DOS_BAUS.mitica)
    : GARANTIA_DOS_BAUS.mitica * 2;

  useEffect(() => {
    if (!desfazer) return;
    // O botão sumiu junto: o foco vai para o "Desfazer", já na tela.
    document.getElementById(`${id}-desfazer`)?.focus();
    const relogio = window.setTimeout(() => setDesfazer(null), TEMPO_PARA_DESFAZER);
    return () => window.clearTimeout(relogio);
  }, [desfazer, id]);

  // Links antigos (`#vaga-3`) param no cartão do carro daquela vaga.
  const { hash } = useLocation();
  const daVagaAntiga = /^#vaga-(\d+)$/.exec(hash)?.[1];
  const alvo = daVagaAntiga ? vagas[Number(daVagaAntiga) - 1] : null;
  const idDoAlvo = alvo ? cartoes.find((c) => c.carro === alvo)?.doJogo.id : null;
  useEffect(() => {
    if (idDoAlvo) document.getElementById(idDoAlvo)?.scrollIntoView?.({ block: 'center' });
  }, [idDoAlvo]);

  // "Ver meu carro" (do baú) e o perfil chegam direto no cartão.
  useRolarAteAncora();

  function avisar(texto: string) {
    setDesfazer(null);
    setFalha(null);
    setAviso(texto);
  }

  async function tentar(fazer: () => Promise<unknown>) {
    setFalha(null);
    try {
      await fazer();
    } catch (motivo) {
      setFalha(motivo);
    }
  }

  function mostrarNoPerfil(item: Cartao) {
    void tentar(async () => {
      const atual = exposto === null ? null : vagas[exposto];
      if (atual) {
        const sim = await confirmar({
          titulo: t.perguntaExpor(item.carro.nome),
          texto: <p>{t.textoExpor(item.carro.nome, atual.nome)}</p>,
          confirmar: t.simExpor,
        });
        if (!sim) return;
      }
      if (item.vaga === null) await meus.exporDaColecao(item.carro);
      else meus.expor(item.vaga);
      avisar(t.exposicao(item.carro.nome));
    });
  }

  function correrCom(item: Cartao) {
    if (!liga || !nomeDaLiga) return;
    void tentar(async () => {
      if (item.vaga === null) await meus.correrCom(item.carro, liga);
      else meus.escalar(item.vaga, liga);
      avisar(t.escalado(item.carro.nome, nomeDaLiga));
    });
  }

  async function voltarAoDeFabrica(item: Cartao) {
    const { vaga, carro, doJogo } = item;
    if (vaga === null) return;
    const sim = await confirmar({
      titulo: t.perguntaFabrica(carro.nome),
      texto: <p>{t.textoFabrica}</p>,
      confirmar: t.fabrica,
      perigo: true,
    });
    if (!sim) return;
    await tentar(async () => {
      await meus.guardar(vaga, deFabrica(doJogo));
      setAviso(t.voltouAoDeFabrica(item.original));
      setDesfazer({ vaga, carro, estavaExposto: exposto === vaga, apagado: false });
    });
  }

  async function excluir(vaga: number) {
    const carro = vagas[vaga];
    if (!carro) return;
    const estavaExposto = exposto === vaga;
    const sim = await confirmar({
      titulo: t.perguntaExcluir(carro.nome),
      texto: (
        <p>
          {t.textoExcluir} {estavaExposto && t.textoExcluirExposto}
        </p>
      ),
      confirmar: t.simExcluir,
      perigo: true,
    });
    if (!sim) return;
    meus.tirar(vaga);
    setDesfazer({ vaga, carro, estavaExposto, apagado: true });
    setAviso(t.excluido(carro.nome));
  }

  function abrirBase(item: Cartao) {
    const equipe = item.doJogo.equipe;
    if (!equipe || !carteira) return;
    void tentar(async () => {
      // As primeiras bases são de graça: a conta libera ao guardar o carro.
      if (baseLiberada(carteira.inventario, equipe)) {
        const vaga = await meus.guardarDaColecao(item.carro);
        if (vaga !== -1) await navegar(`/personalizar?vaga=${vaga + 1}`);
        return;
      }
      const preco = formatarCreditos(PRECO_DE_OUTRA_BASE, locale);
      const sim = await confirmar({
        titulo: t.perguntaBase(item.original),
        texto: (
          <p>
            {t.textoBase(preco, formatarCreditos(carteira.creditos - PRECO_DE_OUTRA_BASE, locale))}
          </p>
        ),
        confirmar: t.liberar(preco),
      });
      if (sim) await base.mutateAsync(equipe);
    });
  }

  function cartao(item: Cartao) {
    const { doJogo, vaga, carro } = item;
    const selo = seloDe(doJogo.id, doJogo.raridade);
    const guardado = vaga !== null;
    const situacao = situacaoDoCarro(doJogo, { posse, rank }, 'treino');
    const podeCorrer =
      liga !== null &&
      (godMode || carro.godMode === true || situacaoNaPista(doJogo, liga, 'valendo').podeCorrer);
    const editor = guardado
      ? `/personalizar?vaga=${vaga + 1}`
      : `/personalizar?carro=${doJogo.id.slice('carro:'.length)}`;
    return (
      <li
        key={doJogo.id}
        id={doJogo.id}
        className={styles.cartaoDaVaga}
        data-trancado={item.meu ? undefined : true}
        style={{ '--raridade': CORES_DAS_RARIDADES[selo] } as CSSProperties}
      >
        <div className={styles.fotoDaVaga}>
          {guardado ? (
            <FotoDaVaga carro={carro} />
          ) : (
            <img
              src={enderecoDoLado(modeloDoCarro({ equipe: doJogo.regra, veiculo: doJogo.veiculo }))}
              alt=""
              width={1200}
              height={360}
              loading="lazy"
              decoding="async"
            />
          )}
          <span className={styles.raridadeDaVaga}>{NOMES_DAS_RARIDADES[idioma][selo]}</span>
          {item.meu && <span className={styles.notaDaVaga}>{t.nota(item.nota)}</span>}
        </div>
        <span className={styles.nomeDaVaga}>{item.meu ? carro.nome : item.original}</span>
        <span className={styles.selosDaVaga}>
          <span className={styles.numeroDaVaga}>{nomeDaCategoria(doJogo.categoria, idioma)}</span>
          {guardado && exposto === vaga && <span className={styles.selo}>{t.exposto}</span>}
          {nomeDaLiga && guardado && carro === escalado && (
            <span className={styles.seloSuave}>🏁 {t.corre(nomeDaLiga)}</span>
          )}
        </span>
        {item.meu ? (
          <span className={styles.acoesDaVaga}>
            <Link to={editor} className={botao.primario} aria-label={`${t.editar}: ${carro.nome}`}>
              {t.editar}
            </Link>
            <details className={styles.mais}>
              <summary className={botao.secundario} aria-label={`${t.mais}: ${carro.nome}`}>
                {t.mais}
              </summary>
              <div
                className={styles.opcoes}
                // Escolheu: o menu fecha.
                onClick={(evento) =>
                  evento.currentTarget.closest('details')?.removeAttribute('open')
                }
              >
                {guardado && (
                  <button
                    type="button"
                    className={botao.secundario}
                    aria-label={`${t.renomear}: ${carro.nome}`}
                    aria-haspopup="dialog"
                    onClick={() => setRenomeando(vaga)}
                  >
                    {t.renomear}
                  </button>
                )}
                {podeCorrer && carro !== escalado && (
                  <button
                    type="button"
                    className={botao.secundario}
                    aria-label={`${t.escalar}: ${carro.nome}`}
                    onClick={() => correrCom(item)}
                  >
                    {t.escalar}
                  </button>
                )}
                {(!guardado || exposto !== vaga) && (
                  <button
                    type="button"
                    className={botao.secundario}
                    aria-label={`${t.expor}: ${carro.nome}`}
                    aria-haspopup={exposto === null ? undefined : 'dialog'}
                    onClick={() => mostrarNoPerfil(item)}
                  >
                    {t.expor}
                  </button>
                )}
                {guardado && (
                  <button
                    type="button"
                    className={botao.perigo}
                    aria-label={`${t.fabrica}: ${carro.nome}`}
                    aria-haspopup="dialog"
                    onClick={() => void voltarAoDeFabrica(item)}
                  >
                    {t.fabrica}
                  </button>
                )}
              </div>
            </details>
            {!situacao.podeCorrer && situacao.motivo === 'rank-baixo' && (
              <small className={styles.dica}>{avisoDoCarro(situacao, idioma)}</small>
            )}
          </span>
        ) : doJogo.equipe && carteira ? (
          <span className={styles.acoesDaVaga}>
            <button
              type="button"
              className={botao.secundario}
              aria-label={`${
                baseLiberada(carteira.inventario, doJogo.equipe)
                  ? t.gratis
                  : t.liberar(formatarCreditos(PRECO_DE_OUTRA_BASE, locale))
              }: ${item.original}`}
              disabled={
                base.isPending ||
                (!baseLiberada(carteira.inventario, doJogo.equipe) &&
                  carteira.creditos < PRECO_DE_OUTRA_BASE)
              }
              onClick={() => abrirBase(item)}
            >
              {baseLiberada(carteira.inventario, doJogo.equipe)
                ? t.gratis
                : t.liberar(formatarCreditos(PRECO_DE_OUTRA_BASE, locale))}
            </button>
          </span>
        ) : (
          <small className={styles.dica}>
            🔒{' '}
            {doJogo.origem === 'liga'
              ? t.daLiga(nomeDaCategoria(doJogo.categoria, idioma))
              : doJogo.id === CARRO_DO_SENNA
                ? t.garantido(ateOMitico)
                : avisoDoCarro(situacao, idioma)}
          </small>
        )}
      </li>
    );
  }

  return (
    <section id="minha-garagem" className={styles.minhaGaragem} aria-labelledby={`${id}-titulo`}>
      <h2 id={`${id}-titulo`} className={styles.legenda}>
        {t.titulo}
      </h2>
      <p className={styles.descricao}>
        {t.resumo} {naConta ? t.naConta : t.noNavegador}{' '}
        {!naConta && (
          <Link to="/entrar?voltar=/garagem" className={styles.saibaMais}>
            {t.entrar} →
          </Link>
        )}
      </p>
      {carregando && <p className={styles.dica}>{t.carregando}</p>}
      {(erro !== null || falha !== null) && (
        <p className={styles.dica} role="alert">
          {mensagem(falha ?? erro)}
        </p>
      )}
      <div className={styles.avisoDaGaragem}>
        <p className={styles.dica} role="status">
          {aviso}
        </p>
        {desfazer && (
          <button
            id={`${id}-desfazer`}
            type="button"
            className={botao.secundario}
            onClick={() => {
              const { vaga, carro, estavaExposto, apagado } = desfazer;
              if (apagado) void meus.restaurar(vaga, carro, estavaExposto);
              else void tentar(() => meus.guardar(vaga, carro));
              avisar(t.voltou(carro.nome));
            }}
          >
            {t.desfazer}
          </button>
        )}
      </div>
      <div className={styles.filtrosDaGaragem}>
        {categorias.length > 1 && (
          <div role="group" aria-label={t.mostrar} className={styles.chips}>
            {[null, ...categorias].map((item) => (
              <button
                key={item ?? 'todos'}
                type="button"
                className={styles.chip}
                aria-pressed={escolhida === item}
                onClick={() => setFiltro(item)}
              >
                {item ? nomeDaCategoria(item, idioma) : t.todos}
              </button>
            ))}
          </div>
        )}
        <label>
          {t.ordem}{' '}
          <select value={ordem} onChange={(evento) => setOrdem(evento.target.value as Ordem)}>
            {(['padrao', 'nota', 'nome'] as const).map((item) => (
              <option key={item} value={item}>
                {t.ordens[item]}
              </option>
            ))}
          </select>
        </label>
      </div>
      {!carregando && <ul className={styles.cartoes}>{meusNaTela.map(cartao)}</ul>}
      {antigos.length > 0 && (
        <>
          <h2 className={styles.legenda}>{t.antigos}</h2>
          <p className={styles.descricao}>{t.sobreAntigos}</p>
          <ul className={styles.cartoes} aria-label={t.antigos}>
            {antigos.map((vaga) => {
              const carro = vagas[vaga];
              if (!carro) return null;
              return (
                <li key={vaga} className={styles.cartaoDaVaga}>
                  <div className={styles.fotoDaVaga}>
                    <FotoDaVaga carro={carro} />
                  </div>
                  <span className={styles.nomeDaVaga}>{carro.nome}</span>
                  {exposto === vaga && <span className={styles.selo}>{t.exposto}</span>}
                  <span className={styles.acoesDaVaga}>
                    <button
                      type="button"
                      className={botao.secundario}
                      aria-label={`${t.usar}: ${carro.nome}`}
                      onClick={() => {
                        meus.usarEsteAntigo(vaga);
                        avisar(t.usado(carro.nome));
                      }}
                    >
                      {t.usar}
                    </button>
                    <button
                      type="button"
                      className={botao.perigo}
                      aria-label={`${t.excluir}: ${carro.nome}`}
                      aria-haspopup="dialog"
                      onClick={() => void excluir(vaga)}
                    >
                      {t.excluir}
                    </button>
                  </span>
                </li>
              );
            })}
          </ul>
        </>
      )}
      {!carregando && faltam.length > 0 && (
        <>
          <h2 className={styles.legenda}>{t.paraGanhar}</h2>
          {naRoda.length > 0 && (
            <div className={styles.sorteio}>
              <p>
                <b>{t.tentativa}</b> {t.giros}{' '}
                <Link to="/baus" className={styles.saibaMais}>
                  →
                </Link>
              </p>
              <ul aria-label={t.chances}>
                {naRoda.map((raridade) => (
                  <li
                    key={raridade}
                    style={
                      {
                        '--r': CORES_DAS_RARIDADES[raridade === 'mitica' ? 'secreta' : raridade],
                      } as CSSProperties
                    }
                  >
                    {NOMES_DAS_RARIDADES[idioma][raridade === 'mitica' ? 'secreta' : raridade]}{' '}
                    <b>
                      {CHANCES_DOS_CARROS[raridade].toLocaleString(locale, {
                        style: 'percent',
                        maximumFractionDigits: 3,
                      })}
                    </b>
                  </li>
                ))}
              </ul>
              {comSorte > 0 && <p data-sorte>{t.sorte(comSorte, SORTE_EXTRA)}</p>}
            </div>
          )}
          <ul className={styles.cartoes} aria-label={t.paraGanhar}>
            {faltam.map(cartao)}
          </ul>
        </>
      )}
      {renomeando !== null && vagas[renomeando] && (
        <RenomearCarro
          nome={vagas[renomeando].nome}
          aoFechar={() => setRenomeando(null)}
          aoRenomear={async (nome) => {
            await meus.renomear(renomeando, nome);
            avisar(t.renomeado(nome));
          }}
        />
      )}
      {naConta && vagas.some(Boolean) && <AvisoDeConfirmar />}
      {vagas.some(Boolean) && (
        <Link to="/corrida" className={styles.saibaMais}>
          {t.correr} →
        </Link>
      )}
      {janela}
    </section>
  );
}
