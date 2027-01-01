import {
  carroDoMontado,
  type Categoria,
  type CarroMontadoDTO,
  decalquesParaTexto,
  carroEscalado,
  fichaComInventario,
  LIMITE_DE_CARROS,
  nomeDaCategoria,
  rankDosPontos,
  situacaoNaPista,
} from '@drs/contracts';
import { useEffect, useId, useState, type CSSProperties } from 'react';
import { Link } from 'react-router';
import { useIdioma, useTextos } from '../../shared/i18n/idioma';
import { useRolarAteAncora } from '../../shared/lib/useRolarAteAncora';
import { useConfirmar } from '../../shared/ui/Confirmar';
import { FotoDeEstudio } from '../garagem/FotoDeEstudio';
import { temVitrine } from '../garagem/useFotoDeVitrine';
import { useFotoDoLado } from '../garagem/useFotoDoLado';
import { AvisoDeConfirmar } from '../conta/AvisoDeConfirmar';
import { useMensagemDaConta } from '../conta/mensagens';
import botao from '../../shared/ui/botao.module.css';
import { CORES_DAS_RARIDADES, NOMES_DAS_RARIDADES } from '../oficina/cartas';
import { useCarteira } from './loja';
import { montagemDoCarro, parametrosDoCarro, type useMeusCarros } from './meus-carros';
import { pinturaDe } from './pintura-do-carro';
import { RenomearCarro } from './RenomearCarro';
import styles from './MontagemPage.module.css';

/** Quanto tempo o "Desfazer" fica na tela depois de excluir um carro. */
const TEMPO_PARA_DESFAZER = 8000;

const TEXTOS = {
  pt: {
    titulo: 'Seus carros',
    resumo: `Guarde até ${LIMITE_DE_CARROS} carros e escolha um para expor no seu perfil.`,
    naConta: 'Eles ficam salvos na sua conta.',
    noNavegador: 'Por enquanto eles ficam só neste navegador.',
    entrar: 'Entre para guardar na conta',
    carregando: 'Carregando seus carros…',
    vaga: (numero: number) => `Vaga ${numero}`,
    livres: (n: number) => (n === 1 ? '1 vaga livre' : `${n} vagas livres`),
    corre: (liga: string) => `Corre por você · ${liga}`,
    escalar: 'Correr com este',
    escalado: (nome: string, liga: string) => `${nome} agora corre por você (${liga}).`,
    pecas: 'Trocar peças',
    personalizar: 'Personalizar',
    mais: 'Mais',
    renomear: 'Renomear',
    renomeado: (nome: string) => `Agora o carro se chama ${nome}.`,
    montar: 'Montar um carro',
    dosBaus: 'Ganhar carros nos baús',
    nota: (nota: number) => `nota ${nota}`,
    mostrar: 'Mostrar',
    todos: 'Todos',
    ordem: 'Ordem',
    ordens: { vaga: 'Vaga', nota: 'Maior nota', nome: 'Nome' },
    exposto: 'No perfil',
    expor: 'Mostrar no perfil',
    excluir: 'Excluir',
    perguntaExpor: (nome: string) => `Mostrar ${nome} no seu perfil?`,
    textoExpor: (novo: string, antigo: string) =>
      `O seu perfil e a vitrine de garagens passam a mostrar ${novo} no lugar de ${antigo}. ${antigo} continua guardado na vaga.`,
    simExpor: 'Mostrar no perfil',
    perguntaExcluir: (nome: string) => `Excluir ${nome}?`,
    textoExcluir: (numero: number) => `O carro sai da vaga ${numero} e a vaga fica livre.`,
    textoExcluirExposto: 'Ele também sai do seu perfil e da vitrine de garagens.',
    simExcluir: 'Excluir carro',
    excluido: (nome: string, numero: number) => `${nome} saiu da vaga ${numero}.`,
    desfazer: 'Desfazer',
    voltou: (nome: string, numero: number) => `${nome} voltou para a vaga ${numero}.`,
    exposicao: (nome: string) => `${nome} agora aparece no seu perfil.`,
    correr: 'Levar para a pista',
  },
  en: {
    titulo: 'Your cars',
    resumo: `Keep up to ${LIMITE_DE_CARROS} cars and pick one to show on your profile.`,
    naConta: 'They are saved in your account.',
    noNavegador: 'For now they are only saved in this browser.',
    entrar: 'Sign in to keep them in your account',
    carregando: 'Loading your cars…',
    vaga: (numero: number) => `Slot ${numero}`,
    livres: (n: number) => (n === 1 ? '1 empty slot' : `${n} empty slots`),
    corre: (liga: string) => `Races for you · ${liga}`,
    escalar: 'Race this one',
    escalado: (nome: string, liga: string) => `${nome} now races for you (${liga}).`,
    pecas: 'Change parts',
    personalizar: 'Customize',
    mais: 'More',
    renomear: 'Rename',
    renomeado: (nome: string) => `The car is now called ${nome}.`,
    montar: 'Build a car',
    dosBaus: 'Win cars from crates',
    nota: (nota: number) => `rating ${nota}`,
    mostrar: 'Show',
    todos: 'All',
    ordem: 'Order',
    ordens: { vaga: 'Slot', nota: 'Highest rating', nome: 'Name' },
    exposto: 'On profile',
    expor: 'Show on profile',
    excluir: 'Delete',
    perguntaExpor: (nome: string) => `Show ${nome} on your profile?`,
    textoExpor: (novo: string, antigo: string) =>
      `Your profile and the garages showcase will show ${novo} instead of ${antigo}. ${antigo} stays in its slot.`,
    simExpor: 'Show on profile',
    perguntaExcluir: (nome: string) => `Delete ${nome}?`,
    textoExcluir: (numero: number) => `The car leaves slot ${numero} and the slot becomes empty.`,
    textoExcluirExposto: 'It also leaves your profile and the garages showcase.',
    simExcluir: 'Delete car',
    excluido: (nome: string, numero: number) => `${nome} left slot ${numero}.`,
    desfazer: 'Undo',
    voltou: (nome: string, numero: number) => `${nome} is back in slot ${numero}.`,
    exposicao: (nome: string) => `${nome} now shows on your profile.`,
    correr: 'Take it to the track',
  },
};

type Ordem = 'vaga' | 'nota' | 'nome';

interface Props {
  meus: ReturnType<typeof useMeusCarros>;
  /** A vaga do carro aberto na garagem agora. */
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

interface Desfazer {
  vaga: number;
  carro: NonNullable<ReturnType<typeof useMeusCarros>['vagas'][number]>;
  estavaExposto: boolean;
}

/**
 * As vagas da pessoa: abrir um carro guardado, escolher o do perfil e
 * excluir. Mostrar no perfil e excluir perguntam antes; excluir ainda deixa
 * desfazer por alguns segundos.
 */
export function MinhaGaragem({ meus }: Props) {
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();
  const carteira = useCarteira();
  const inventario = carteira?.inventario ?? null;
  const id = useId();
  const [aviso, setAviso] = useState('');
  const [desfazer, setDesfazer] = useState<Desfazer | null>(null);
  const [renomeando, setRenomeando] = useState<number | null>(null);
  const [filtro, setFiltro] = useState<Categoria | null>(null);
  const [ordem, setOrdem] = useState<Ordem>('vaga');
  const { vagas, exposto, escalados, naConta, carregando, erro, expor, tirar, restaurar } = meus;
  // Quem corre pela pessoa na liga dela: só faz diferença na conta, onde há corrida valendo.
  const liga = carteira ? rankDosPontos(carteira.pontos) : null;
  const nomeDaLiga = liga && nomeDaCategoria(liga, idioma);
  const escalado = liga && carroEscalado({ vagas, exposto, escalados }, liga);
  const livres = vagas.filter((carro) => carro === null).length;
  // Cada carro leva a vaga dele junto: filtrar e ordenar não muda onde ele está.
  const carros = vagas.flatMap((carro, indice) =>
    carro
      ? [
          {
            carro,
            indice,
            ficha: fichaComInventario(carro, inventario),
            categoria: carroDoMontado(carro)?.categoria ?? 'F1',
          },
        ]
      : [],
  );
  const categorias = [...new Set(carros.map((item) => item.categoria))];
  // Se o último carro da categoria escolhida saiu, voltam todos.
  const escolhida = filtro && categorias.includes(filtro) ? filtro : null;
  const naTela = carros
    .filter((item) => !escolhida || item.categoria === escolhida)
    .sort((a, b) =>
      ordem === 'nota'
        ? (b.ficha?.nota ?? 0) - (a.ficha?.nota ?? 0)
        : ordem === 'nome'
          ? a.carro.nome.localeCompare(b.carro.nome)
          : 0,
    );
  const mensagem = useMensagemDaConta();
  const [janela, confirmar] = useConfirmar();

  useEffect(() => {
    if (!desfazer) return;
    // O botão de excluir sumiu com o carro: o foco vai para o "Desfazer", já na tela.
    document.getElementById(`${id}-desfazer`)?.focus();
    const relogio = window.setTimeout(() => setDesfazer(null), TEMPO_PARA_DESFAZER);
    return () => window.clearTimeout(relogio);
  }, [desfazer, id]);

  async function mostrarNoPerfil(indice: number) {
    const carro = vagas[indice];
    const atual = exposto === null ? null : vagas[exposto];
    if (!carro) return;
    if (atual) {
      const sim = await confirmar({
        titulo: t.perguntaExpor(carro.nome),
        texto: <p>{t.textoExpor(carro.nome, atual.nome)}</p>,
        confirmar: t.simExpor,
      });
      if (!sim) return;
    }
    expor(indice);
    setDesfazer(null);
    setAviso(t.exposicao(carro.nome));
  }

  async function excluir(indice: number) {
    const carro = vagas[indice];
    if (!carro) return;
    const estavaExposto = exposto === indice;
    const sim = await confirmar({
      titulo: t.perguntaExcluir(carro.nome),
      texto: (
        <p>
          {t.textoExcluir(indice + 1)} {estavaExposto && t.textoExcluirExposto}
        </p>
      ),
      confirmar: t.simExcluir,
      perigo: true,
    });
    if (!sim) return;
    tirar(indice);
    setDesfazer({ vaga: indice, carro, estavaExposto });
    setAviso(t.excluido(carro.nome, indice + 1));
  }

  // "Liberar uma vaga" e "Trocar carro" chegam direto aqui.
  useRolarAteAncora();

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
      {erro && (
        <p className={styles.dica} role="alert">
          {mensagem(erro)}
        </p>
      )}
      {carros.length > 1 && (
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
              {(['vaga', 'nota', 'nome'] as const).map((item) => (
                <option key={item} value={item}>
                  {t.ordens[item]}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
      <ul className={styles.cartoes}>
        {naTela.map(({ carro, indice, ficha }) => {
          const doJogo = carroDoMontado(carro);
          const raridade = doJogo?.raridade ?? 'comum';
          const podeCorrer =
            liga !== null &&
            (carteira?.godMode === true ||
              carro.godMode === true ||
              (doJogo !== null && situacaoNaPista(doJogo, liga, 'valendo').podeCorrer));
          return (
            <li
              key={indice}
              id={`vaga-${indice + 1}`}
              className={styles.cartaoDaVaga}
              style={{ '--raridade': CORES_DAS_RARIDADES[raridade] } as CSSProperties}
            >
              <div className={styles.fotoDaVaga}>
                <FotoDaVaga carro={carro} />
                <span className={styles.raridadeDaVaga}>
                  {NOMES_DAS_RARIDADES[idioma][raridade]}
                </span>
                {ficha && <span className={styles.notaDaVaga}>{t.nota(ficha.nota)}</span>}
              </div>
              <span className={styles.nomeDaVaga}>
                <span className={styles.numeroDaVaga}>{t.vaga(indice + 1)}</span>
                {carro.nome}
              </span>
              <span className={styles.selosDaVaga}>
                {exposto === indice && <span className={styles.selo}>{t.exposto}</span>}
                {nomeDaLiga && carro === escalado && (
                  <span className={styles.seloSuave}>🏁 {t.corre(nomeDaLiga)}</span>
                )}
              </span>
              <span className={styles.acoesDaVaga}>
                <Link
                  to={`/personalizar?vaga=${indice + 1}`}
                  className={botao.primario}
                  aria-label={`${t.personalizar}: ${carro.nome}`}
                >
                  {t.personalizar}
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
                    <button
                      type="button"
                      className={botao.secundario}
                      aria-label={`${t.renomear}: ${carro.nome}`}
                      aria-haspopup="dialog"
                      onClick={() => setRenomeando(indice)}
                    >
                      {t.renomear}
                    </button>
                    {/* A bancada monta F1 de 2026; as peças da coleção mudam em Personalizar. */}
                    {carro.carro === undefined && (
                      <Link
                        to={`/garagem?${parametrosDoCarro(carro).toString()}`}
                        state={{ vaga: indice }}
                        className={botao.secundario}
                        aria-label={`${t.pecas}: ${carro.nome}`}
                      >
                        {t.pecas}
                      </Link>
                    )}
                    {liga && nomeDaLiga && podeCorrer && carro !== escalado && (
                      <button
                        type="button"
                        className={botao.secundario}
                        aria-label={`${t.escalar}: ${carro.nome}`}
                        onClick={() => {
                          meus.escalar(indice, liga);
                          setDesfazer(null);
                          setAviso(t.escalado(carro.nome, nomeDaLiga));
                        }}
                      >
                        {t.escalar}
                      </button>
                    )}
                    {exposto !== indice && (
                      <button
                        type="button"
                        className={botao.secundario}
                        aria-label={`${t.expor}: ${carro.nome}`}
                        aria-haspopup={exposto === null ? undefined : 'dialog'}
                        onClick={() => void mostrarNoPerfil(indice)}
                      >
                        {t.expor}
                      </button>
                    )}
                    <button
                      type="button"
                      className={botao.perigo}
                      aria-label={`${t.excluir} ${carro.nome}`}
                      aria-haspopup="dialog"
                      onClick={() => void excluir(indice)}
                    >
                      {t.excluir}
                    </button>
                  </div>
                </details>
              </span>
            </li>
          );
        })}
        {livres > 0 && (
          <li className={styles.cartaoLivre}>
            <span className={styles.preco}>{t.livres(livres)}</span>
            <Link to="/garagem?montar=1" className={botao.secundario}>
              {t.montar}
            </Link>
            <Link to="/colecao" className={styles.saibaMais}>
              {t.dosBaus} →
            </Link>
          </li>
        )}
      </ul>
      {renomeando !== null && vagas[renomeando] && (
        <RenomearCarro
          nome={vagas[renomeando].nome}
          aoFechar={() => setRenomeando(null)}
          aoRenomear={async (nome) => {
            await meus.renomear(renomeando, nome);
            setDesfazer(null);
            setAviso(t.renomeado(nome));
          }}
        />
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
              restaurar(desfazer.vaga, desfazer.carro, desfazer.estavaExposto);
              setAviso(t.voltou(desfazer.carro.nome, desfazer.vaga + 1));
              setDesfazer(null);
            }}
          >
            {t.desfazer}
          </button>
        )}
      </div>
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
