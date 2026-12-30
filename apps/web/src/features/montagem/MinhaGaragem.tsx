import {
  carroDoMontado,
  carroEscalado,
  fichaComInventario,
  LIMITE_DE_CARROS,
  nomeDaCategoria,
  rankDosPontos,
  situacaoNaPista,
} from '@drs/contracts';
import { useEffect, useId, useState } from 'react';
import { Link } from 'react-router';
import { useIdioma, useTextos } from '../../shared/i18n/idioma';
import { useRolarAteAncora } from '../../shared/lib/useRolarAteAncora';
import { useConfirmar } from '../../shared/ui/Confirmar';
import { AvisoDeConfirmar } from '../conta/AvisoDeConfirmar';
import { useMensagemDaConta } from '../conta/mensagens';
import botao from '../../shared/ui/botao.module.css';
import { equipePorId } from './catalogo';
import { useCarteira } from './loja';
import { parametrosDoCarro, type useMeusCarros } from './meus-carros';
import styles from './MontagemPage.module.css';

/** Quanto tempo o "Desfazer" fica na tela depois de excluir um carro. */
const TEMPO_PARA_DESFAZER = 8000;

const TEXTOS = {
  pt: {
    titulo: 'Minha garagem',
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
    pecas: 'Mudar peças',
    personalizar: 'Personalizar',
    nota: (nota: number) => `nota ${nota}`,
    exposto: 'No perfil',
    aberto: 'Aberto agora',
    abrir: 'Abrir',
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
    verPerfil: 'Ver meu carro exposto',
    correr: 'Levar para a pista',
  },
  en: {
    titulo: 'My garage',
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
    nota: (nota: number) => `rating ${nota}`,
    exposto: 'On profile',
    aberto: 'Open now',
    abrir: 'Open',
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
    verPerfil: 'See my car on show',
    correr: 'Take it to the track',
  },
};

interface Props {
  meus: ReturnType<typeof useMeusCarros>;
  /** A vaga do carro aberto na garagem agora. */
  vagaAberta: number | null;
  /** Mensagem da página (carro guardado), lida pelo leitor de tela. */
  aviso: { texto: string; vez: number } | null;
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
export function MinhaGaragem({ meus, vagaAberta, aviso: avisoDaPagina }: Props) {
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();
  const carteira = useCarteira();
  const inventario = carteira?.inventario ?? null;
  const id = useId();
  const [aviso, setAviso] = useState('');
  const [desfazer, setDesfazer] = useState<Desfazer | null>(null);
  const { vagas, exposto, escalados, naConta, carregando, erro, expor, tirar, restaurar } = meus;
  // Quem corre pela pessoa na liga dela: só faz diferença na conta, onde há corrida valendo.
  const liga = carteira ? rankDosPontos(carteira.pontos) : null;
  const nomeDaLiga = liga && nomeDaCategoria(liga, idioma);
  const escalado = liga && carroEscalado({ vagas, exposto, escalados }, liga);
  const livres = vagas.filter((carro) => carro === null).length;
  const mensagem = useMensagemDaConta();
  const [janela, confirmar] = useConfirmar();

  // Um carro guardado pela página vira o aviso daqui (e some o "Desfazer").
  const [vezVista, setVezVista] = useState(avisoDaPagina?.vez ?? 0);
  if (avisoDaPagina && avisoDaPagina.vez !== vezVista) {
    setVezVista(avisoDaPagina.vez);
    setAviso(avisoDaPagina.texto);
    setDesfazer(null);
  }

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
      <ul className={styles.vagas}>
        {vagas.map((carro, indice) => {
          if (!carro) return null;
          const ficha = fichaComInventario(carro, inventario);
          const dona = equipePorId(carro.base.equipe);
          const doJogo = carroDoMontado(carro);
          const podeCorrer =
            liga !== null &&
            (carteira?.godMode === true ||
              carro.godMode === true ||
              (doJogo !== null && situacaoNaPista(doJogo, liga, 'valendo').podeCorrer));
          return (
            <li key={indice} className={styles.vaga}>
              <span className={styles.nomeDaVaga}>
                <span className={styles.numeroDaVaga}>{t.vaga(indice + 1)}</span>
                <span
                  className={styles.amostra}
                  aria-hidden="true"
                  style={{ background: dona?.cor }}
                />
                {carro.nome}
                {ficha && <span className={styles.preco}> · {t.nota(ficha.nota)}</span>}
                {exposto === indice && <span className={styles.selo}>{t.exposto}</span>}
                {nomeDaLiga && carro === escalado && (
                  <span className={styles.seloSuave}>🏁 {t.corre(nomeDaLiga)}</span>
                )}
                {vagaAberta === indice && <span className={styles.seloSuave}>{t.aberto}</span>}
              </span>
              <span className={styles.acoesDaVaga}>
                {carro.carro === undefined ? (
                  <Link
                    to={`/garagem?${parametrosDoCarro(carro).toString()}`}
                    state={{ vaga: indice }}
                    className={botao.secundario}
                    aria-label={`${t.abrir} ${carro.nome}`}
                  >
                    {t.abrir}
                  </Link>
                ) : (
                  // A bancada monta F1 de 2026; as peças da coleção mudam em Peças e baús.
                  exposto === indice && (
                    <Link to="/oficina" className={botao.secundario}>
                      {t.pecas}
                    </Link>
                  )
                )}
                <Link
                  to={`/personalizar?vaga=${indice + 1}`}
                  className={botao.secundario}
                  aria-label={`${t.personalizar}: ${carro.nome}`}
                >
                  {t.personalizar}
                </Link>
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
              </span>
            </li>
          );
        })}
        {livres > 0 && (
          <li className={styles.vaga}>
            <span className={styles.preco}>{t.livres(livres)}</span>
          </li>
        )}
      </ul>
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
      {exposto !== null && (
        <Link to="/meu-carro" className={styles.saibaMais}>
          {t.verPerfil} →
        </Link>
      )}
      {vagas.some(Boolean) && (
        <Link to="/corrida" className={styles.saibaMais}>
          {t.correr} →
        </Link>
      )}
      {janela}
    </section>
  );
}
