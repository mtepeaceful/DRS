import {
  type CorridaFeitaDTO,
  circuitoDaCorrida,
  ESTRATEGIA_PADRAO,
  type EstrategiaDTO,
} from '@drs/contracts';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { ErroDaApi, mensagemDoErro } from '../../shared/api/http';
import { useLocale, useTextos } from '../../shared/i18n/idioma';
import { Aviso } from '../../shared/ui/Aviso';
import botao from '../../shared/ui/botao.module.css';
import { useUsuario } from '../conta/api';
import { useMensagemDaConta } from '../conta/mensagens';
import { equipePorId } from '../montagem/catalogo';
import { useMeusCarros } from '../montagem/meus-carros';
import { caminhoDoPerfil } from '../perfil/api';
import { desafio, useAceitarDesafio } from './api';
import { coresDosCarros } from './cores';
import { Preparacao } from './Preparacao';
import { Replay } from './Replay';
import { ResultadoFinal } from './ResultadoFinal';
import styles from './Corrida.module.css';

const TEXTOS = {
  pt: {
    sobretitulo: 'Desafio entre amigos',
    titulo: (apelido: string) => `@${apelido} te desafiou`,
    desafiou: 'te desafiou',
    resumo: (pista: string, carro: string, equipe: string, nota: number) =>
      `Em ${pista}, contra o carro "${carro}" (${equipe}, nota ${nota}). Escolha o seu carro e a estratégia e largue.`,
    validoAte: (data: string) => `O link vale até ${data}.`,
    premio:
      'Não mexe no ranking: vale o placar entre vocês e 20 créditos para cada um nos 3 primeiros desafios do dia.',
    aceitar: 'Aceitar e largar',
    correndo: 'Preparando a corrida…',
    deNovo: 'Correr de novo',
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
      `At ${pista}, against the car "${carro}" (${equipe}, rating ${nota}). Pick your car and strategy and start.`,
    validoAte: (data: string) => `The link is valid until ${data}.`,
    premio:
      'It does not touch the ranking: it counts for the score between you two and 20 credits each for the first 3 challenges of the day.',
    aceitar: 'Accept and start',
    correndo: 'Getting the race ready…',
    deNovo: 'Race again',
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
  const { vagas } = useMeusCarros();
  const primeira = Math.max(0, vagas.findIndex(Boolean));
  const [vaga, setVaga] = useState<number | null>(null);
  const [estrategia, setEstrategia] = useState<EstrategiaDTO>(ESTRATEGIA_PADRAO);
  const [corrida, setCorrida] = useState<CorridaFeitaDTO | null>(null);
  const [acabou, setAcabou] = useState(false);
  const aceitar = useAceitarDesafio(codigo);
  const mensagem = useMensagemDaConta();
  const vagaEscolhida = vaga ?? primeira;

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

  const { criador, circuito, carro, expiraEm } = consulta.data;
  const pista = circuitoDaCorrida(circuito)?.nome ?? circuito;
  const equipe = equipePorId(carro.equipe)?.nome ?? carro.equipe;
  const meu = usuario?.username === criador.toLowerCase();
  const validade = new Intl.DateTimeFormat(locale, { dateStyle: 'long' }).format(
    new Date(expiraEm),
  );

  function largar() {
    setAcabou(false);
    setCorrida(null);
    aceitar.mutate({ vaga: vagaEscolhida, estrategia }, { onSuccess: setCorrida });
  }

  const cores = corrida ? coresDosCarros(corrida.resultado.carros.map((item) => item.equipe)) : [];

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
                aoEscolherVaga={setVaga}
                circuito={circuito}
                estrategia={estrategia}
                aoEscolherEstrategia={setEstrategia}
              />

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
                disabled={!usuario || !vagas[vagaEscolhida] || aceitar.isPending}
                onClick={largar}
              >
                {aceitar.isPending ? t.correndo : t.aceitar}
              </button>
              {aceitar.isError && (
                <p className={styles.erro} role="alert">
                  {mensagem(aceitar.error)}
                </p>
              )}
            </>
          )}
        </section>

        {corrida && (
          <section className={styles.cartao} aria-label={t.sobretitulo}>
            <Replay
              key={corrida.resultado.semente}
              resultado={corrida.resultado}
              nomeDaPista={pista}
              carros={corrida.resultado.carros.map((item, indice) => ({
                nome: indice === corrida.voce ? item.nome : `${item.nome} (@${criador})`,
                cor: cores[indice] ?? '#fff',
                seu: indice === corrida.voce,
              }))}
              aoTerminar={() => setAcabou(true)}
            />
            {acabou && (
              <ResultadoFinal corrida={corrida} comPremio>
                {corrida.id && (
                  <p className={styles.detalhe}>
                    <Link to={`/corrida/${corrida.id}`} className={styles.link}>
                      {t.verReplay}
                    </Link>
                  </p>
                )}
                <div className={styles.acoes}>
                  <button type="button" className={botao.primario} onClick={largar}>
                    {t.deNovo}
                  </button>
                </div>
              </ResultadoFinal>
            )}
          </section>
        )}
      </div>
    </>
  );
}
