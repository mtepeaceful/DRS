import {
  circuitoDaCorrida,
  divisaoDosPontos,
  type EstadoDaSalaDTO,
  type FimDaCorridaDTO,
  type JogadorNaSalaDTO,
  MAXIMO_DE_JOGADORES_NA_SALA,
  resumoDaSalaSchema,
} from '@drs/contracts';
import { queryOptions, useQuery } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { buscar } from '../../shared/api/http';
import { useTextos } from '../../shared/i18n/idioma';
import { Aviso } from '../../shared/ui/Aviso';
import botao from '../../shared/ui/botao.module.css';
import { useUsuario } from '../conta/api';
import { useAtualizarCarteira } from '../corrida/api';
import { TelaDaCorrida } from '../corrida/ao-vivo/TelaDaCorrida';
import { type Largada, Preparacao } from '../corrida/Preparacao';
import { ResultadoFinal } from '../corrida/ResultadoFinal';
import { FotoDoCarro } from '../garagem/FotoDoCarro';
import { equipePorId } from '../montagem/catalogo';
import { montagemDoCarro, useMeusCarros } from '../montagem/meus-carros';
import { pinturaDe } from '../montagem/pintura-do-carro';
import { Compartilhar } from '../perfil/Compartilhar';
import { caminhoDoPerfil } from '../perfil/caminho';
import corrida from '../corrida/Corrida.module.css';
import { type ErroDaSalaNaTela, useSala } from './conexao';
import styles from './Sala.module.css';

const TEXTOS = {
  pt: {
    sobretitulo: 'Sala ao vivo',
    titulo: (apelido: string) => (apelido ? `Sala de @${apelido}` : 'Sala ao vivo'),
    resumo: `Até ${MAXIMO_DE_JOGADORES_NA_SALA} amigos correm a mesma corrida ao mesmo tempo, com os 22 pilotos oficiais no grid. Cada um escolhe o carro e decide box, motor e DRS ao vivo. Vale o placar entre vocês e créditos de desafio; não mexe no ranking.`,
    carregando: 'Entrando na sala…',
    caiu: 'A conexão caiu. Voltando para a sala…',
    convite: 'Chame os amigos',
    conviteTexto: 'Mande o link: quem abrir entra na sala (precisa ter conta).',
    copiar: 'Copiar link',
    copiado: 'Link copiado!',
    compartilharTitulo: 'Corre comigo no DRS',
    pilotos: (quantos: number) => `Pilotos na sala (${quantos}/${MAXIMO_DE_JOGADORES_NA_SALA})`,
    vagaLivre: 'Vaga livre',
    vagaLivreTexto: 'Mande o link para mais um amigo.',
    anfitriao: 'Criou a sala',
    voce: 'Você',
    pronto: 'Pronto',
    naoPronto: 'Escolhendo',
    desconectado: 'Saiu da sala',
    divisao: (nome: string, pontos: number) => `${nome} · ${pontos} pts`,
    corridas: (vitorias: number, corridas: number) =>
      `${vitorias} vitórias em ${corridas} corridas valendo`,
    semPerfil: 'Ainda sem corridas valendo',
    placar: (voce: number, ele: number) => `Placar: você ${voce} × ${ele}`,
    nota: (nota: number) => `nota ${nota}`,
    semCarro: 'Ainda sem carro escolhido',
    problemas: {
      VAGA_VAZIA: 'Sem carro nessa vaga',
      PECA_NAO_COMPRADA: 'Usa peça que não comprou',
      BASE_NAO_LIBERADA: 'Base não liberada',
      PASSA_DO_TETO: 'Passa do teto de gastos',
      RANK_BAIXO: 'Este carro pede um rank mais alto',
      SEM_CARRO_DA_LIGA: 'Sem carro da categoria desta sala',
    } as Record<string, string>,
    configuracao: 'A corrida',
    configuracaoAnfitriao: 'Você escolhe a pista, o clima e a duração. Todo mundo vê na hora.',
    configuracaoAmigo: 'Quem criou a sala escolhe a pista, o clima e a duração.',
    ficarPronto: 'Estou pronto',
    desfazerPronto: 'Ainda não estou pronto',
    largar: 'Largar a corrida',
    faltaAlguem: 'Chame pelo menos um amigo para largar.',
    faltaPronto: (apelidos: string) => `Esperando ${apelidos} ficar pronto.`,
    todosProntos: 'Todo mundo pronto: pode largar!',
    esperandoAnfitriao: (apelido: string) => `Esperando @${apelido} dar a largada.`,
    sair: 'Sair da sala',
    voltar: 'Voltar para a sala',
    replay: 'Link do replay',
    classificacao: 'Chegada da sala',
    entrarTitulo: 'Entre para correr nesta sala',
    entrarTexto: (apelido: string, pista: string) =>
      `@${apelido} te chamou para correr em ${pista}, ao vivo. Entre na sua conta (ou crie uma: é grátis) e escolha o seu carro.`,
    entrar: 'Entrar',
    criarConta: 'Criar conta',
    corridas2: 'Ir para as corridas',
    erros: {
      SALA_NAO_EXISTE: 'Essa sala não existe ou já fechou. Peça um link novo.',
      SALA_CHEIA: `A sala está cheia (máximo de ${MAXIMO_DE_JOGADORES_NA_SALA}).`,
      SALA_CORRENDO: 'A corrida dessa sala já começou. Espere ela acabar e abra o link de novo.',
      NAO_AUTENTICADO: 'Entre na sua conta para continuar.',
      SEM_APELIDO: 'Escolha um apelido na sua conta para entrar na sala.',
      SO_O_ANFITRIAO: 'Só quem criou a sala pode fazer isso.',
      SALA_SEM_AMIGOS: 'Chame pelo menos um amigo para a sala antes de largar.',
      CARRO_NAO_PODE_CORRER: 'Escolha um carro que possa correr.',
      MUITAS_SALAS: 'Muitas salas abertas agora. Tente daqui a pouco.',
      BILHETE_INVALIDO: 'Entre na sala de novo pelo link.',
      ERRO_INESPERADO: 'Algo deu errado na sala. Tente de novo.',
    } as Record<string, string>,
    falta: (apelido: string) => `Falta @${apelido} ficar pronto.`,
    semCarroDe: (apelido: string) => `@${apelido} ainda não escolheu um carro que possa correr.`,
    limiteDe: (apelido: string) => `@${apelido} já correu bastante hoje e só volta amanhã.`,
    fechada: 'Você saiu da sala.',
  },
  en: {
    sobretitulo: 'Live room',
    titulo: (apelido: string) => (apelido ? `@${apelido}’s room` : 'Live room'),
    resumo: `Up to ${MAXIMO_DE_JOGADORES_NA_SALA} friends race the same race at the same time, with the 22 official drivers on the grid. Each one picks a car and decides pit stops, engine and DRS live. It counts for the score between you and challenge credits; it does not touch the ranking.`,
    carregando: 'Joining the room…',
    caiu: 'Connection lost. Getting back to the room…',
    convite: 'Invite your friends',
    conviteTexto: 'Send the link: whoever opens it joins the room (an account is needed).',
    copiar: 'Copy link',
    copiado: 'Link copied!',
    compartilharTitulo: 'Race me on DRS',
    pilotos: (quantos: number) => `Drivers in the room (${quantos}/${MAXIMO_DE_JOGADORES_NA_SALA})`,
    vagaLivre: 'Free spot',
    vagaLivreTexto: 'Send the link to one more friend.',
    anfitriao: 'Created the room',
    voce: 'You',
    pronto: 'Ready',
    naoPronto: 'Choosing',
    desconectado: 'Left the room',
    divisao: (nome: string, pontos: number) => `${nome} · ${pontos} pts`,
    corridas: (vitorias: number, corridas: number) =>
      `${vitorias} wins in ${corridas} races for points`,
    semPerfil: 'No races for points yet',
    placar: (voce: number, ele: number) => `Score: you ${voce} × ${ele}`,
    nota: (nota: number) => `rating ${nota}`,
    semCarro: 'No car chosen yet',
    problemas: {
      VAGA_VAZIA: 'No car in this slot',
      PECA_NAO_COMPRADA: 'Uses a part not bought',
      BASE_NAO_LIBERADA: 'Base not unlocked',
      PASSA_DO_TETO: 'Over the cost cap',
      RANK_BAIXO: 'This car needs a higher rank',
      SEM_CARRO_DA_LIGA: "No car for this room's category",
    } as Record<string, string>,
    configuracao: 'The race',
    configuracaoAnfitriao: 'You pick the track, weather and length. Everyone sees it right away.',
    configuracaoAmigo: 'Whoever created the room picks the track, weather and length.',
    ficarPronto: 'I am ready',
    desfazerPronto: 'Not ready yet',
    largar: 'Start the race',
    faltaAlguem: 'Invite at least one friend to start.',
    faltaPronto: (apelidos: string) => `Waiting for ${apelidos} to get ready.`,
    todosProntos: 'Everyone is ready: start the race!',
    esperandoAnfitriao: (apelido: string) => `Waiting for @${apelido} to start the race.`,
    sair: 'Leave the room',
    voltar: 'Back to the room',
    replay: 'Replay link',
    classificacao: 'Room finish',
    entrarTitulo: 'Sign in to race in this room',
    entrarTexto: (apelido: string, pista: string) =>
      `@${apelido} invited you to race at ${pista}, live. Sign in (or create an account: it is free) and pick your car.`,
    entrar: 'Sign in',
    criarConta: 'Create account',
    corridas2: 'Go to the races',
    erros: {
      SALA_NAO_EXISTE: 'This room does not exist or has closed. Ask for a new link.',
      SALA_CHEIA: `The room is full (at most ${MAXIMO_DE_JOGADORES_NA_SALA}).`,
      SALA_CORRENDO:
        'This room’s race has already started. Wait for it to end and open the link again.',
      NAO_AUTENTICADO: 'Sign in to your account to continue.',
      SEM_APELIDO: 'Pick a username in your account to join the room.',
      SO_O_ANFITRIAO: 'Only whoever created the room can do that.',
      SALA_SEM_AMIGOS: 'Invite at least one friend to the room before starting.',
      CARRO_NAO_PODE_CORRER: 'Pick a car that can race.',
      MUITAS_SALAS: 'Too many rooms open right now. Try again soon.',
      BILHETE_INVALIDO: 'Join the room again through the link.',
      ERRO_INESPERADO: 'Something went wrong in the room. Try again.',
    } as Record<string, string>,
    falta: (apelido: string) => `@${apelido} still needs to get ready.`,
    semCarroDe: (apelido: string) => `@${apelido} has not picked a car that can race yet.`,
    limiteDe: (apelido: string) => `@${apelido} has raced enough today and is back tomorrow.`,
    fechada: 'You left the room.',
  },
};

type Textos = (typeof TEXTOS)['pt'];

function mensagemDoErro(t: Textos, erro: ErroDaSalaNaTela): string {
  if (erro.apelido) {
    if (erro.codigo === 'FALTA_FICAR_PRONTO') return t.falta(erro.apelido);
    if (erro.codigo === 'CARRO_NAO_PODE_CORRER') return t.semCarroDe(erro.apelido);
    if (erro.codigo === 'LIMITE_DO_DIA') return t.limiteDe(erro.apelido);
  }
  return t.erros[erro.codigo] ?? t.erros.ERRO_INESPERADO ?? '';
}

function resumoDaSala(codigo: string) {
  return queryOptions({
    queryKey: ['salas', codigo],
    queryFn: ({ signal }) =>
      buscar(`/salas/${encodeURIComponent(codigo)}`, resumoDaSalaSchema, { signal }),
    retry: false,
  });
}

/** A sala ao vivo (/sala/:codigo): lobby, a corrida de todos e o resultado. */
export function SalaPage() {
  const { codigo = '' } = useParams();
  const usuario = useUsuario();

  if (usuario.isPending) {
    return <p className={corrida.detalhe}>…</p>;
  }
  if (!usuario.data) {
    return <EntrarNaSala codigo={codigo} />;
  }
  return <Sala codigo={codigo} key={codigo} />;
}

function EntrarNaSala({ codigo }: { codigo: string }) {
  const t = useTextos(TEXTOS);
  const resumo = useQuery(resumoDaSala(codigo));
  const voltar = encodeURIComponent(`/sala/${codigo}`);
  const pista = resumo.data ? circuitoDaCorrida(resumo.data.configuracao.circuito)?.nome : null;

  return (
    <>
      <title>{`${t.sobretitulo} · DRS`}</title>
      <header className={corrida.topo}>
        <p className={corrida.sobretitulo}>{t.sobretitulo}</p>
        <h1 className={corrida.titulo}>{t.titulo(resumo.data?.anfitriao ?? '')}</h1>
      </header>
      {resumo.isError ? (
        <Aviso titulo={t.erros.SALA_NAO_EXISTE ?? ''}>{null}</Aviso>
      ) : (
        <Aviso
          titulo={t.entrarTitulo}
          acao={
            <div className={corrida.acoes}>
              <Link to={`/entrar?voltar=${voltar}`} className={botao.primario}>
                {t.entrar}
              </Link>
              <Link to={`/criar-conta?voltar=${voltar}`} className={botao.secundario}>
                {t.criarConta}
              </Link>
            </div>
          }
        >
          {resumo.data && pista ? t.entrarTexto(resumo.data.anfitriao, pista) : t.resumo}
        </Aviso>
      )}
    </>
  );
}

function Sala({ codigo }: { codigo: string }) {
  const t = useTextos(TEXTOS);
  const navigate = useNavigate();
  const {
    sala,
    situacao,
    erro,
    limparErro,
    corrida: naPista,
    fecharCorrida,
    mandar,
    sair,
  } = useSala(codigo, true);
  const [fimGuardado, setFim] = useState<{
    fim: FimDaCorridaDTO;
    abandonou: boolean;
    chave: number;
  } | null>(null);
  const atualizarCarteira = useAtualizarCarteira();
  const pista = useRef<HTMLElement | null>(null);
  const chave = naPista?.chave;

  // O resultado vale só para a corrida em que chegou.
  const fim = fimGuardado && fimGuardado.chave === chave ? fimGuardado : null;

  useEffect(() => {
    if (chave) pista.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  }, [chave]);

  // Erros passageiros (ex.: largar antes da hora) somem sozinhos.
  useEffect(() => {
    if (!erro || situacao === 'fechada') return;
    const tempo = setTimeout(limparErro, 6000);
    return () => clearTimeout(tempo);
  }, [erro, situacao, limparErro]);

  const aoTerminar = useCallback(
    (resultado: FimDaCorridaDTO | null, abandonou: boolean) => {
      if (!resultado || chave === undefined) return;
      setFim({ fim: resultado, abandonou, chave });
      atualizarCarteira(resultado);
    },
    [atualizarCarteira, chave],
  );

  function sairDaSala() {
    sair();
    void navigate('/corrida?modo=amigo');
  }

  if (situacao === 'fechada' || (!sala && erro && situacao !== 'conectando')) {
    return (
      <>
        <title>{`${t.sobretitulo} · DRS`}</title>
        <Aviso
          {...(erro ? { tipo: 'erro' as const } : {})}
          titulo={erro ? mensagemDoErro(t, erro) : t.fechada}
          acao={
            <Link to="/corrida?modo=amigo" className={botao.secundario}>
              {t.corridas2}
            </Link>
          }
        >
          {null}
        </Aviso>
      </>
    );
  }

  if (!sala) {
    return (
      <p className={corrida.detalhe} role="status">
        {situacao === 'caiu' ? t.caiu : t.carregando}
      </p>
    );
  }

  const anfitriao = sala.jogadores.find((jogador) => jogador.anfitriao);
  const pistaDaCorrida = naPista
    ? (circuitoDaCorrida(naPista.fonte.corrida.circuito)?.nome ?? '')
    : '';

  return (
    <>
      <title>{`${t.titulo(anfitriao?.apelido ?? '')} · DRS`}</title>
      <header className={corrida.topo}>
        <p className={corrida.sobretitulo}>{t.sobretitulo}</p>
        <h1 className={corrida.titulo}>{t.titulo(anfitriao?.apelido ?? '')}</h1>
        <p className={corrida.resumo}>{t.resumo}</p>
      </header>

      {situacao === 'caiu' && (
        <p className={styles.aviso} role="status">
          {t.caiu}
        </p>
      )}
      {erro && (
        <p className={corrida.erro} role="alert">
          {mensagemDoErro(t, erro)}
        </p>
      )}

      {naPista ? (
        <TelaDaCorrida
          key={naPista.chave}
          fonte={naPista.fonte}
          titulo={`${t.sobretitulo} · ${pistaDaCorrida}`}
          nomeDaPista={pistaDaCorrida}
          aoTerminar={aoTerminar}
          aoSair={sairDaSala}
          sincronizada
        >
          {fim && (
            <ResultadoFinal fim={fim.fim} abandonou={fim.abandonou} comPremio>
              {fim.fim.id && (
                <p className={corrida.detalhe}>
                  <Link to={`/corrida/${fim.fim.id}`} className={corrida.link}>
                    {t.replay}
                  </Link>
                </p>
              )}
              <div className={corrida.acoes}>
                <button
                  type="button"
                  className={botao.primario}
                  onClick={() => {
                    setFim(null);
                    fecharCorrida();
                  }}
                >
                  {t.voltar}
                </button>
              </div>
            </ResultadoFinal>
          )}
        </TelaDaCorrida>
      ) : (
        <Lobby sala={sala} mandar={mandar} aoSair={sairDaSala} codigo={codigo} />
      )}
    </>
  );
}

function Lobby({
  sala,
  codigo,
  mandar,
  aoSair,
}: {
  sala: EstadoDaSalaDTO;
  codigo: string;
  mandar: ReturnType<typeof useSala>['mandar'];
  aoSair: () => void;
}) {
  const t = useTextos(TEXTOS);
  const { vagas } = useMeusCarros();
  const [copiado, setCopiado] = useState(false);
  const eu = sala.jogadores[sala.eu];
  const souAnfitriao = Boolean(eu?.anfitriao);
  const caminho = `/sala/${codigo}`;
  const link = new URL(caminho, window.location.origin).toString();
  const outros = sala.jogadores.filter((jogador) => !jogador.anfitriao);
  const faltam = outros.filter((jogador) => !jogador.pronto && jogador.conectado);
  const anfitriao = sala.jogadores.find((jogador) => jogador.anfitriao);
  const livres = Math.max(0, MAXIMO_DE_JOGADORES_NA_SALA - sala.jogadores.length);

  if (!eu) return null;

  const largada: Largada = { pneu: eu.pneu, motor: eu.motor, clima: sala.configuracao.clima };
  const escolherCarro = (
    mudanca: Partial<{ vaga: number; pneu: Largada['pneu']; motor: Largada['motor'] }>,
  ) =>
    mandar({
      tipo: 'carro',
      vaga: mudanca.vaga ?? eu.vaga ?? Math.max(0, vagas.findIndex(Boolean)),
      pneu: mudanca.pneu ?? eu.pneu,
      motor: mudanca.motor ?? eu.motor,
    });

  async function copiar() {
    try {
      await navigator.clipboard.writeText(link);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      setCopiado(false);
    }
  }

  const status =
    outros.length === 0
      ? t.faltaAlguem
      : faltam.length > 0
        ? t.faltaPronto(faltam.map((jogador) => `@${jogador.apelido}`).join(', '))
        : souAnfitriao
          ? t.todosProntos
          : t.esperandoAnfitriao(anfitriao?.apelido ?? '');

  return (
    <div className={styles.lobby}>
      <section className={`${corrida.cartao} ${styles.convite}`} aria-labelledby="sala-convite">
        <div>
          <h2 id="sala-convite" className={corrida.tituloDoCartao}>
            {t.convite}
          </h2>
          <p className={corrida.detalhe}>{t.conviteTexto}</p>
        </div>
        <div className={styles.link}>
          <code className={styles.endereco}>{link}</code>
          <button type="button" className={botao.primario} onClick={() => void copiar()}>
            {copiado ? t.copiado : t.copiar}
          </button>
          <Compartilhar caminho={caminho} titulo={t.compartilharTitulo} />
        </div>
      </section>

      <section aria-labelledby="sala-pilotos" className={styles.pilotos}>
        <h2 id="sala-pilotos" className={corrida.legenda}>
          {t.pilotos(sala.jogadores.length)}
        </h2>
        <ul className={styles.cartoes}>
          {sala.jogadores.map((jogador, indice) => (
            <CartaoDoJogador
              key={jogador.apelido}
              jogador={jogador}
              eu={indice === sala.eu}
              placar={sala.placar[jogador.apelido]}
            />
          ))}
          {Array.from({ length: livres }, (_, indice) => (
            <li key={`livre-${indice}`} className={styles.livre}>
              <strong>{t.vagaLivre}</strong>
              <span className={corrida.detalhe}>{t.vagaLivreTexto}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className={corrida.cartao} aria-labelledby="sala-corrida">
        <div>
          <h2 id="sala-corrida" className={corrida.tituloDoCartao}>
            {t.configuracao}
          </h2>
          <p className={corrida.detalhe}>
            {souAnfitriao ? t.configuracaoAnfitriao : t.configuracaoAmigo}
          </p>
        </div>
        <Preparacao
          vagas={vagas}
          vaga={eu.vaga ?? 0}
          aoEscolherVaga={(vaga) => escolherCarro({ vaga })}
          circuito={sala.configuracao.circuito}
          {...(souAnfitriao
            ? {
                aoEscolherCircuito: (circuito: string) =>
                  mandar({
                    tipo: 'configuracao',
                    configuracao: { ...sala.configuracao, circuito },
                  }),
                aoEscolherTamanho: (tamanho: typeof sala.configuracao.tamanho) =>
                  mandar({ tipo: 'configuracao', configuracao: { ...sala.configuracao, tamanho } }),
              }
            : {})}
          tamanho={sala.configuracao.tamanho}
          largada={largada}
          soLeitura={!souAnfitriao}
          aoEscolherLargada={(nova) => {
            if (souAnfitriao && nova.clima !== sala.configuracao.clima) {
              mandar({
                tipo: 'configuracao',
                configuracao: { ...sala.configuracao, clima: nova.clima },
              });
            }
            if (nova.pneu !== eu.pneu || nova.motor !== eu.motor) {
              escolherCarro({ pneu: nova.pneu, motor: nova.motor });
            }
          }}
        />
        <p className={styles.situacao} role="status">
          {status}
        </p>
        <div className={corrida.acoes}>
          {souAnfitriao ? (
            <button
              type="button"
              className={botao.primario}
              disabled={outros.length === 0 || faltam.length > 0 || Boolean(eu.problema)}
              onClick={() => mandar({ tipo: 'largar' })}
            >
              {t.largar}
            </button>
          ) : (
            <button
              type="button"
              className={eu.pronto ? botao.secundario : botao.primario}
              disabled={!eu.pronto && Boolean(eu.problema)}
              aria-pressed={eu.pronto}
              onClick={() => mandar({ tipo: 'pronto', pronto: !eu.pronto })}
            >
              {eu.pronto ? t.desfazerPronto : t.ficarPronto}
            </button>
          )}
          <button type="button" className={botao.secundario} onClick={aoSair}>
            {t.sair}
          </button>
        </div>
      </section>
    </div>
  );
}

function CartaoDoJogador({
  jogador,
  eu,
  placar,
}: {
  jogador: JogadorNaSalaDTO;
  eu: boolean;
  placar: { voce: number; ele: number } | undefined;
}) {
  const t = useTextos(TEXTOS);
  const lido = jogador.carro ? montagemDoCarro(jogador.carro) : null;
  const pintura = lido
    ? pinturaDe(
        lido.equipe,
        lido.montagem,
        lido.tinta,
        lido.volante,
        lido.decalques,
        jogador.carro?.carro,
        jogador.carro?.kit,
        jogador.carro?.capacete,
      )
    : null;
  const equipe = jogador.carro ? equipePorId(jogador.carro.base.equipe) : null;
  const divisao = jogador.perfil ? divisaoDosPontos(jogador.perfil.pontos) : null;

  return (
    <li
      className={`${styles.cartao} ${eu ? styles.cartaoMeu : ''} ${jogador.conectado ? '' : styles.cartaoFora}`}
      style={equipe ? { borderTopColor: equipe.cor } : undefined}
    >
      <div className={styles.cabecalho}>
        <Link to={caminhoDoPerfil(jogador.apelido)} className={styles.apelido}>
          @{jogador.apelido}
        </Link>
        <span
          className={
            !jogador.conectado
              ? styles.seloFora
              : jogador.pronto || jogador.anfitriao
                ? styles.seloPronto
                : styles.selo
          }
        >
          {!jogador.conectado
            ? t.desconectado
            : jogador.anfitriao
              ? t.anfitriao
              : jogador.pronto
                ? t.pronto
                : t.naoPronto}
        </span>
      </div>
      {eu && <span className={styles.voce}>{t.voce}</span>}
      <div className={styles.foto}>
        {pintura ? <FotoDoCarro modelo={pintura.modelo} /> : <span>{t.semCarro}</span>}
      </div>
      <p className={styles.carro}>
        <strong>{jogador.carro?.nome ?? t.semCarro}</strong>
        {jogador.carro && (
          <span className={corrida.detalhe}>
            {equipe?.nome}
            {jogador.nota !== null && ` · ${t.nota(jogador.nota)}`}
          </span>
        )}
        {jogador.problema && jogador.carro && (
          <span className={styles.problema}>
            {t.problemas[jogador.problema] ?? jogador.problema}
          </span>
        )}
      </p>
      <dl className={styles.numeros}>
        {jogador.perfil && divisao ? (
          <>
            <div>
              <dt className="apenas-leitor">Divisão</dt>
              <dd>{t.divisao(divisao.nome, jogador.perfil.pontos)}</dd>
            </div>
            <div>
              <dt className="apenas-leitor">Corridas</dt>
              <dd>{t.corridas(jogador.perfil.vitorias, jogador.perfil.corridas)}</dd>
            </div>
          </>
        ) : (
          <div>
            <dd>{t.semPerfil}</dd>
          </div>
        )}
        {!eu && placar && (
          <div>
            <dt className="apenas-leitor">Placar</dt>
            <dd className={styles.placar}>{t.placar(placar.voce, placar.ele)}</dd>
          </div>
        )}
      </dl>
    </li>
  );
}
