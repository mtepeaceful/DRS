import {
  circuitoDaCorrida,
  type FimDaCorridaDTO,
  quemCorre,
  rankDosPontos,
  type TamanhoDaCorrida,
} from '@drs/contracts';
import { useQuery } from '@tanstack/react-query';
import { useCallback, useState } from 'react';
import { Link, useParams } from 'react-router';
import { ErroDaApi, mensagemDoErro } from '../../shared/api/http';
import { useLocale, useTextos } from '../../shared/i18n/idioma';
import { Aviso } from '../../shared/ui/Aviso';
import botao from '../../shared/ui/botao.module.css';
import { useUsuario } from '../conta/api';
import { useMensagemDaConta } from '../conta/mensagens';
import { equipePorId } from '../montagem/catalogo';
import { useCarteira } from '../montagem/loja';
import { useMeusCarros } from '../montagem/meus-carros';
import { caminhoDoPerfil } from '../perfil/caminho';
import { desafio, useAtualizarCarteira } from './api';
import { TelaDaCorrida } from './ao-vivo/TelaDaCorrida';
import { useProtegerCorrida } from './ao-vivo/protegerCorrida';
import { type FonteDaCorrida, largarNoServidor } from './ao-vivo/fonte';
import { type Largada, Preparacao } from './Preparacao';
import { ResultadoFinal } from './ResultadoFinal';
import styles from './Corrida.module.css';

const TEXTOS = {
  pt: {
    sobretitulo: 'Desafio entre amigos',
    titulo: (apelido: string) => `@${apelido} te desafiou`,
    desafiou: 'te desafiou',
    resumo: (pista: string, carro: string, equipe: string, nota: number) =>
      `Em ${pista}, contra o carro "${carro}" (${equipe}, nota ${nota}), com os 22 pilotos oficiais no grid. Escolha o seu carro e largue: quem chegar na frente leva.`,
    validoAte: (data: string) => `O link vale até ${data}.`,
    premio:
      'Não mexe no ranking: vale o placar entre vocês e 20 créditos para cada um nos 3 primeiros desafios do dia.',
    emprestado: (carro: string) =>
      `Você corre com o ${carro}: é grátis e da mesma categoria do carro do seu amigo.`,
    aceitar: 'Aceitar e largar',
    correndo: 'Preparando o grid…',
    deNovo: 'Tentar este desafio de novo',
    devolver: (apelido: string) => `Desafiar @${apelido} de volta`,
    entrar: 'Entre para aceitar o desafio',
    precisaConta: 'Para aceitar, entre na sua conta (ou crie uma: é grátis).',
    carregando: 'Carregando o desafio…',
    naoEncontrado: 'Esse desafio não existe ou já expirou',
    naoEncontradoTexto: 'Peça um link novo para o seu amigo, ou desafie alguém você também.',
    erro: 'Não deu para abrir o desafio',
    correr: 'Ir para as corridas',
    verReplay: 'Link do replay',
    seuDesafio: 'Este desafio é seu. Mande o link para um amigo aceitar.',
  },
  en: {
    sobretitulo: 'Friends challenge',
    titulo: (apelido: string) => `@${apelido} challenged you`,
    desafiou: 'challenged you',
    resumo: (pista: string, carro: string, equipe: string, nota: number) =>
      `At ${pista}, against the car "${carro}" (${equipe}, rating ${nota}), with the 22 official drivers on the grid. Pick your car and start: whoever finishes ahead wins.`,
    validoAte: (data: string) => `The link is valid until ${data}.`,
    premio:
      'It does not touch the ranking: it counts for the score between you two and 20 credits each for the first 3 challenges of the day.',
    emprestado: (carro: string) =>
      `You race the ${carro}: it is free and in the same category as your friend’s car.`,
    aceitar: 'Accept and start',
    correndo: 'Setting up the grid…',
    deNovo: 'Try this challenge again',
    devolver: (apelido: string) => `Challenge @${apelido} back`,
    entrar: 'Sign in to accept the challenge',
    precisaConta: 'To accept, sign in to your account (or create one: it is free).',
    carregando: 'Loading the challenge…',
    naoEncontrado: 'This challenge does not exist or has expired',
    naoEncontradoTexto: 'Ask your friend for a new link, or challenge someone yourself.',
    erro: 'Could not open the challenge',
    correr: 'Go to the races',
    verReplay: 'Replay link',
    seuDesafio: 'This challenge is yours. Send the link to a friend to accept.',
  },
};

/** A página do link de desafio: o amigo escolhe o carro e corre contra o seu. */
export function DesafioPage() {
  const t = useTextos(TEXTOS);
  const locale = useLocale();
  const { codigo = '' } = useParams();
  const consulta = useQuery(desafio(codigo));
  const usuario = useUsuario().data;
  const carteira = useCarteira();
  const { vagas, exposto, escalados, carregando } = useMeusCarros();
  const primeira = Math.max(0, vagas.findIndex(Boolean));
  const [vaga, setVaga] = useState<number | null>(null);
  const [tamanho, setTamanho] = useState<TamanhoDaCorrida>('normal');
  const [largada, setLargada] = useState<Largada>({
    pneu: 'medio',
    motor: 'normal',
    clima: 'pista',
  });
  const [naPista, setNaPista] = useState<{ fonte: FonteDaCorrida; chave: number } | null>(null);
  const [fim, setFim] = useState<{ fim: FimDaCorridaDTO; abandonou: boolean } | null>(null);
  const [largando, setLargando] = useState(false);
  const [erro, setErro] = useState<unknown>(null);
  const atualizarCarteira = useAtualizarCarteira();
  const mensagem = useMensagemDaConta();
  const vagaEscolhida = vaga ?? primeira;
  const pedidoDeSaida = useProtegerCorrida(
    Boolean(naPista) && !fim,
    Boolean(naPista?.fonte.guardada),
  );
  const aoTerminar = useCallback(
    (resultado: FimDaCorridaDTO | null, abandonou: boolean) => {
      if (!resultado) return;
      setFim({ fim: resultado, abandonou });
      atualizarCarteira(resultado);
    },
    [atualizarCarteira],
  );

  if (consulta.isPending) {
    return (
      <p className={styles.detalhe} role="status">
        {t.carregando}
      </p>
    );
  }

  if (consulta.isError) {
    const naoExiste =
      consulta.error instanceof ErroDaApi && [400, 404].includes(consulta.error.status);
    return (
      <Aviso
        {...(naoExiste ? {} : { tipo: 'erro' as const })}
        titulo={naoExiste ? t.naoEncontrado : t.erro}
        acao={
          <Link to="/corrida?modo=amigo" className={botao.secundario}>
            {t.correr}
          </Link>
        }
      >
        {naoExiste ? t.naoEncontradoTexto : mensagemDoErro(consulta.error)}
      </Aviso>
    );
  }

  const { criador, circuito, carro, categoria, expiraEm } = consulta.data;
  // A mesma conta do servidor: sem carro na vaga (ou com um de outra categoria), vai o da liga.
  const escolha =
    carteira && !carregando
      ? quemCorre(
          { vagas, exposto, escalados },
          vagaEscolhida,
          rankDosPontos(carteira.pontos),
          'treino',
          {
            ...(categoria ? { categoria } : {}),
            inventario: carteira.inventario,
            livre: carteira.godMode,
          },
        )
      : null;
  const naLargada = escolha ? escolha.carro : null;
  const substituto = naLargada && naLargada !== vagas[vagaEscolhida] ? naLargada : null;
  const pista = circuitoDaCorrida(circuito)?.nome ?? circuito;
  const equipe = equipePorId(carro.equipe)?.nome ?? carro.equipe;
  const meu = usuario?.username === criador.toLowerCase();
  const validade = new Intl.DateTimeFormat(locale, { dateStyle: 'long' }).format(
    new Date(expiraEm),
  );

  async function largar() {
    setFim(null);
    setErro(null);
    setLargando(true);
    try {
      const fonte = await largarNoServidor({
        modo: 'link',
        codigo,
        vaga: vagaEscolhida,
        circuito,
        tamanho,
        ...largada,
      });
      setNaPista((atual) => ({ fonte, chave: (atual?.chave ?? 0) + 1 }));
    } catch (falha) {
      setErro(falha);
    } finally {
      setLargando(false);
    }
  }

  return (
    <>
      <title>{`${t.titulo(criador)} · DRS`}</title>
      <header className={styles.topo}>
        <p className={styles.sobretitulo}>{t.sobretitulo}</p>
        <h1 className={styles.titulo}>
          <Link to={caminhoDoPerfil(criador)}>@{criador}</Link> {t.desafiou}
        </h1>
        <p className={styles.resumo}>
          {t.resumo(pista, carro.nome, equipe, carro.nota)} {t.validoAte(validade)}
        </p>
      </header>

      <div className={styles.layout}>
        <section className={styles.cartao} aria-label={t.sobretitulo}>
          <p className={styles.detalhe}>{t.premio}</p>

          {meu ? (
            <p className={styles.detalhe}>{t.seuDesafio}</p>
          ) : (
            <>
              <Preparacao
                vagas={vagas}
                vaga={vagaEscolhida}
                naPista={substituto}
                carregando={carregando}
                aoEscolherVaga={setVaga}
                circuito={circuito}
                tamanho={tamanho}
                aoEscolherTamanho={setTamanho}
                largada={largada}
                aoEscolherLargada={setLargada}
              />

              {substituto && <p className={styles.detalhe}>{t.emprestado(substituto.nome)}</p>}

              {!usuario && (
                <p className={styles.detalhe}>
                  {t.precisaConta}{' '}
                  <Link
                    to={`/entrar?voltar=${encodeURIComponent(`/desafio/${codigo}`)}`}
                    className={styles.link}
                  >
                    {t.entrar} →
                  </Link>
                </p>
              )}

              <button
                type="button"
                className={botao.primario}
                disabled={!naLargada || largando}
                onClick={() => void largar()}
              >
                {largando ? t.correndo : t.aceitar}
              </button>
              {erro !== null && (
                <p className={styles.erro} role="alert">
                  {mensagem(erro)}
                </p>
              )}
            </>
          )}
        </section>

        {naPista && (
          <TelaDaCorrida
            key={naPista.chave}
            fonte={naPista.fonte}
            titulo={`${t.sobretitulo} · ${pista}`}
            nomeDaPista={pista}
            pedidoDeSaida={pedidoDeSaida}
            aoTerminar={aoTerminar}
            aoSair={() => {
              setNaPista(null);
              setFim(null);
            }}
          >
            {fim && (
              <ResultadoFinal fim={fim.fim} abandonou={fim.abandonou} comPremio>
                {fim.fim.id && (
                  <p className={styles.detalhe}>
                    <Link to={`/corrida/${fim.fim.id}`} className={styles.link}>
                      {t.verReplay}
                    </Link>
                  </p>
                )}
                <div className={styles.acoes}>
                  <Link
                    to={`/corrida?modo=amigo&contra=${encodeURIComponent(criador)}`}
                    className={botao.primario}
                  >
                    {t.devolver(criador)}
                  </Link>
                  <button
                    type="button"
                    className={botao.secundario}
                    disabled={largando}
                    onClick={() => void largar()}
                  >
                    {largando ? t.correndo : t.deNovo}
                  </button>
                </div>
              </ResultadoFinal>
            )}
          </TelaDaCorrida>
        )}
      </div>
    </>
  );
}
