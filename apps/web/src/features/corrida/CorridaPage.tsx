import {
  type CorridaFeitaDTO,
  divisaoDosPontos,
  PONTOS_DA_DERROTA,
  PONTOS_DA_VITORIA,
  proximaDivisao,
  carroOficial,
  carroParaCorrida,
  circuitoDaCorrida,
  ESTRATEGIA_PADRAO,
  type EstrategiaDTO,
  novaSemente,
  simularCorrida,
} from '@drs/contracts';
import { useId, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useTextos } from '../../shared/i18n/idioma';
import botao from '../../shared/ui/botao.module.css';
import { useUsuario } from '../conta/api';
import { useMensagemDaConta } from '../conta/mensagens';
import { EQUIPES } from '../montagem/catalogo';
import { useMeusCarros } from '../montagem/meus-carros';
import { SaldoDaGaragem } from '../montagem/SaldoDaGaragem';
import { useCriarDesafio, useDesafioAoPerfil, useTreino, useValendo } from './api';
import { Compartilhar } from '../perfil/Compartilhar';
import { useCarteira } from '../montagem/loja';
import { caminhoDoPerfil } from '../perfil/api';
import { coresDosCarros, nomeNoReplay } from './cores';
import { Preparacao } from './Preparacao';
import { Replay } from './Replay';
import { ResultadoFinal } from './ResultadoFinal';
import styles from './Corrida.module.css';

const TEXTOS = {
  pt: {
    sobretitulo: 'Garagem com peças',
    titulo: 'Corrida',
    resumo:
      'Leve o seu carro para a pista. Escolha a pista, os pneus e o modo do motor: o resultado sai dos números do carro, do que a pista pede, da estratégia e de um pouco de sorte.',
    treino: 'Treino contra os carros oficiais',
    treinoResumo: 'Vitória vale 30 créditos e derrota, 10. Cheio nas 10 primeiras corridas do dia.',
    adversario: 'Adversário',
    oficial: 'Carro oficial da',
    largar: 'Largar',
    correndo: 'Preparando a corrida…',
    semConta: 'Sem conta, a corrida roda só neste navegador e não vale créditos.',
    entrar: 'Entre para ganhar créditos',
    deNovo: 'Correr de novo',
    garagem: 'Gastar os créditos na garagem',
    modos: 'Tipo de corrida',
    abaTreino: 'Treino',
    abaValendo: 'Valendo pontos',
    valendo: 'Valendo pontos contra outro usuário',
    valendoResumo: `O adversário é o carro exposto de alguém com pontos e nota parecidos. Vitória: +${PONTOS_DA_VITORIA} pontos e 120 créditos. Derrota: −${PONTOS_DA_DERROTA} pontos e 40 créditos.`,
    seusPontos: (pontos: number, divisao: string) =>
      `Você tem ${pontos} pontos · divisão ${divisao}`,
    faltam: (faltam: number, divisao: string) => `Faltam ${faltam} para a ${divisao}.`,
    precisaConta: 'Para correr valendo pontos, entre na sua conta.',
    acharAdversario: 'Achar adversário e largar',
    contra: (apelido: string) => `contra @${apelido}`,
    verReplay: 'Link do replay',
    ranking: 'Ver o ranking',
    abaAmigo: 'Contra um amigo',
    amigo: 'Desafio entre amigos',
    amigoResumo:
      'Corra contra o carro exposto no perfil de um amigo ou mande um link de desafio. Não mexe no ranking: vale o placar entre vocês e 20 créditos para cada um nos 3 primeiros desafios do dia da dupla.',
    apelidoDoAmigo: 'Apelido do amigo',
    desafiar: (apelido: string) => (apelido ? `Desafiar @${apelido}` : 'Desafiar'),
    ouLink: 'Ou mande um link: o amigo corre com o carro dele contra este seu carro, nesta pista.',
    criarLink: 'Criar link de desafio',
    criandoLink: 'Criando o link…',
    linkPronto: 'Link pronto. Vale por 7 dias e pode ser aceito mais de uma vez.',
    precisaContaAmigo: 'Para desafiar um amigo, entre na sua conta.',
    desafioDe: 'Desafio do DRS',
  },
  en: {
    sobretitulo: 'Garage with parts',
    titulo: 'Race',
    resumo:
      'Take your car to the track. Pick the track, the tyres and the engine mode: the result comes from the car’s numbers, what the track asks for, the strategy and a little luck.',
    treino: 'Practice against the official cars',
    treinoResumo:
      'A win is worth 30 credits and a loss 10. Full prize for your first 10 races of the day.',
    adversario: 'Opponent',
    oficial: 'Official',
    largar: 'Start the race',
    correndo: 'Getting the race ready…',
    semConta: 'Without an account, the race runs only in this browser and earns no credits.',
    entrar: 'Sign in to earn credits',
    deNovo: 'Race again',
    garagem: 'Spend the credits in the garage',
    modos: 'Race type',
    abaTreino: 'Practice',
    abaValendo: 'For points',
    valendo: 'For points against another user',
    valendoResumo: `Your opponent is the car on show of someone with similar points and rating. Win: +${PONTOS_DA_VITORIA} points and 120 credits. Loss: −${PONTOS_DA_DERROTA} points and 40 credits.`,
    seusPontos: (pontos: number, divisao: string) =>
      `You have ${pontos} points · ${divisao} division`,
    faltam: (faltam: number, divisao: string) => `${faltam} to go for ${divisao}.`,
    precisaConta: 'To race for points, sign in to your account.',
    acharAdversario: 'Find an opponent and start',
    contra: (apelido: string) => `against @${apelido}`,
    verReplay: 'Replay link',
    ranking: 'See the ranking',
    abaAmigo: 'Against a friend',
    amigo: 'Friends challenge',
    amigoResumo:
      'Race against the car on show in a friend’s profile or send a challenge link. It does not touch the ranking: it counts for the score between you two and 20 credits each for the pair’s first 3 challenges of the day.',
    apelidoDoAmigo: 'Friend’s username',
    desafiar: (apelido: string) => (apelido ? `Challenge @${apelido}` : 'Challenge'),
    ouLink: 'Or send a link: your friend races their car against this car of yours, on this track.',
    criarLink: 'Create a challenge link',
    criandoLink: 'Creating the link…',
    linkPronto: 'Link ready. It lasts 7 days and can be accepted more than once.',
    precisaContaAmigo: 'To challenge a friend, sign in to your account.',
    desafioDe: 'DRS challenge',
  },
};

type CorridaNaTela = Pick<CorridaFeitaDTO, 'resultado' | 'voce' | 'venceu'> &
  Partial<CorridaFeitaDTO>;

export function CorridaPage() {
  const t = useTextos(TEXTOS);
  const id = useId();
  const conectado = Boolean(useUsuario().data);
  const { vagas } = useMeusCarros();
  const primeira = Math.max(0, vagas.findIndex(Boolean));
  const [vaga, setVaga] = useState<number | null>(null);
  const [circuito, setCircuito] = useState('interlagos');
  const [estrategia, setEstrategia] = useState<EstrategiaDTO>(ESTRATEGIA_PADRAO);
  const [adversario, setAdversario] = useState('ferrari');
  const [corrida, setCorrida] = useState<CorridaNaTela | null>(null);
  const [acabou, setAcabou] = useState(false);
  const treino = useTreino();
  const valendo = useValendo();
  const carteira = useCarteira();
  const [parametros, setParametros] = useSearchParams();
  const desafioAoPerfil = useDesafioAoPerfil();
  const criarDesafio = useCriarDesafio();
  const pedido = parametros.get('modo');
  const modo = pedido === 'valendo' || pedido === 'amigo' ? pedido : 'treino';
  const [amigo, setAmigo] = useState(parametros.get('contra') ?? '');
  const apelidoDoAmigo = amigo.trim().replace(/^@/, '');
  const pedindo = { treino, valendo, amigo: desafioAoPerfil }[modo];
  const mensagem = useMensagemDaConta();
  const vagaEscolhida = vaga ?? primeira;
  const carro = vagas[vagaEscolhida] ?? null;

  function largar() {
    setAcabou(false);
    setCorrida(null);

    if (modo === 'valendo') {
      valendo.mutate({ vaga: vagaEscolhida, circuito, estrategia }, { onSuccess: setCorrida });
      return;
    }

    if (modo === 'amigo') {
      desafioAoPerfil.mutate(
        { vaga: vagaEscolhida, circuito, estrategia, apelido: apelidoDoAmigo },
        { onSuccess: setCorrida },
      );
      return;
    }

    if (conectado) {
      treino.mutate(
        { vaga: vagaEscolhida, circuito, estrategia, adversario },
        { onSuccess: setCorrida },
      );
      return;
    }

    // Sem conta, a corrida roda aqui mesmo, com as mesmas regras.
    const pista = circuitoDaCorrida(circuito);
    const meu = carro && carroParaCorrida('voce', carro, null, estrategia);
    const rival = carroOficial(adversario, ESTRATEGIA_PADRAO);
    if (!pista || !meu || !rival) return;

    const resultado = simularCorrida({
      semente: novaSemente(),
      circuito: pista,
      carros: [meu, rival],
    });
    setCorrida({ resultado, voce: 0, venceu: resultado.ordem[0] === 0 });
  }

  const cores = corrida ? coresDosCarros(corrida.resultado.carros.map((item) => item.equipe)) : [];

  return (
    <>
      <title>{`${t.titulo} · DRS`}</title>

      <header className={styles.topo}>
        <p className={styles.sobretitulo}>{t.sobretitulo}</p>
        <h1 className={styles.titulo}>{t.titulo}</h1>
        <p className={styles.resumo}>{t.resumo}</p>
        <SaldoDaGaragem />
      </header>

      <div className={styles.layout}>
        <section className={styles.cartao} aria-labelledby={`${id}-modo`}>
          <div className={styles.modos} role="tablist" aria-label={t.modos}>
            {(['treino', 'valendo', 'amigo'] as const).map((item) => (
              <button
                key={item}
                type="button"
                role="tab"
                aria-selected={modo === item}
                className={modo === item ? styles.modoAtivo : styles.modo}
                onClick={() => {
                  setCorrida(null);
                  setParametros(item === 'treino' ? {} : { modo: item }, { replace: true });
                }}
              >
                {{ treino: t.abaTreino, valendo: t.abaValendo, amigo: t.abaAmigo }[item]}
              </button>
            ))}
          </div>
          <h2 id={`${id}-modo`} className={styles.tituloDoCartao}>
            {{ treino: t.treino, valendo: t.valendo, amigo: t.amigo }[modo]}
          </h2>
          <p className={styles.detalhe}>
            {{ treino: t.treinoResumo, valendo: t.valendoResumo, amigo: t.amigoResumo }[modo]}
          </p>
          {modo === 'valendo' && carteira && (
            <p className={styles.pontos}>
              <strong>
                {t.seusPontos(carteira.pontos, divisaoDosPontos(carteira.pontos).nome)}
              </strong>{' '}
              {(() => {
                const proxima = proximaDivisao(carteira.pontos);
                return proxima ? t.faltam(proxima.faltam, proxima.divisao.nome) : null;
              })()}{' '}
              <Link to="/ranking" className={styles.link}>
                {t.ranking} →
              </Link>
            </p>
          )}

          <Preparacao
            vagas={vagas}
            vaga={vagaEscolhida}
            aoEscolherVaga={setVaga}
            circuito={circuito}
            aoEscolherCircuito={setCircuito}
            estrategia={estrategia}
            aoEscolherEstrategia={setEstrategia}
          />

          {modo === 'treino' && (
            <div className={styles.grupo}>
              <label htmlFor={`${id}-adversario`} className={styles.legenda}>
                {t.adversario}
              </label>
              <select
                id={`${id}-adversario`}
                className={styles.lista}
                value={adversario}
                onChange={(evento) => setAdversario(evento.target.value)}
              >
                {EQUIPES.map((equipe) => (
                  <option key={equipe.id} value={equipe.id}>
                    {t.oficial} {equipe.nome}
                  </option>
                ))}
              </select>
            </div>
          )}

          {modo === 'amigo' && (
            <div className={styles.grupo}>
              <label htmlFor={`${id}-amigo`} className={styles.legenda}>
                {t.apelidoDoAmigo}
              </label>
              <input
                id={`${id}-amigo`}
                className={styles.campo}
                value={amigo}
                maxLength={40}
                autoComplete="off"
                placeholder="@"
                onChange={(evento) => setAmigo(evento.target.value)}
              />
            </div>
          )}

          {!conectado && (
            <p className={styles.detalhe}>
              {{ treino: t.semConta, valendo: t.precisaConta, amigo: t.precisaContaAmigo }[modo]}{' '}
              <Link to="/entrar?voltar=/corrida" className={styles.link}>
                {t.entrar} →
              </Link>
            </p>
          )}

          <button
            type="button"
            className={botao.primario}
            disabled={
              !carro ||
              pedindo.isPending ||
              (modo !== 'treino' && !conectado) ||
              (modo === 'amigo' && !apelidoDoAmigo)
            }
            onClick={largar}
          >
            {pedindo.isPending
              ? t.correndo
              : {
                  treino: t.largar,
                  valendo: t.acharAdversario,
                  amigo: t.desafiar(apelidoDoAmigo),
                }[modo]}
          </button>
          {pedindo.isError && (
            <p className={styles.erro} role="alert">
              {mensagem(pedindo.error)}
            </p>
          )}

          {modo === 'amigo' && conectado && (
            <div className={styles.linkDoDesafio}>
              <p className={styles.detalhe}>{t.ouLink}</p>
              <button
                type="button"
                className={botao.secundario}
                disabled={!carro || criarDesafio.isPending}
                onClick={() => criarDesafio.mutate({ vaga: vagaEscolhida, circuito, estrategia })}
              >
                {criarDesafio.isPending ? t.criandoLink : t.criarLink}
              </button>
              {criarDesafio.data && (
                <>
                  <p className={styles.detalhe}>
                    {t.linkPronto}{' '}
                    <Link to={`/desafio/${criarDesafio.data.codigo}`} className={styles.link}>
                      {new URL(
                        `/desafio/${criarDesafio.data.codigo}`,
                        window.location.origin,
                      ).toString()}
                    </Link>
                  </p>
                  <div className={styles.acoes}>
                    <Compartilhar
                      caminho={`/desafio/${criarDesafio.data.codigo}`}
                      titulo={t.desafioDe}
                    />
                  </div>
                </>
              )}
              {criarDesafio.isError && (
                <p className={styles.erro} role="alert">
                  {mensagem(criarDesafio.error)}
                </p>
              )}
            </div>
          )}
        </section>

        {corrida && (
          <section className={styles.cartao} aria-label={t.titulo}>
            <Replay
              key={corrida.resultado.semente}
              resultado={corrida.resultado}
              nomeDaPista={circuitoDaCorrida(corrida.resultado.circuito)?.nome ?? ''}
              carros={corrida.resultado.carros.map((item, indice) => ({
                nome: nomeNoReplay(item, t.oficial),
                cor: cores[indice] ?? '#fff',
                seu: indice === corrida.voce,
              }))}
              aoTerminar={() => setAcabou(true)}
            />
            {acabou && (
              <ResultadoFinal corrida={corrida} comPremio={conectado}>
                {corrida.adversario && (
                  <p className={styles.detalhe}>
                    <Link to={caminhoDoPerfil(corrida.adversario)} className={styles.link}>
                      {t.contra(corrida.adversario)}
                    </Link>
                    {corrida.id && (
                      <>
                        {' · '}
                        <Link to={`/corrida/${corrida.id}`} className={styles.link}>
                          {t.verReplay}
                        </Link>
                      </>
                    )}
                  </p>
                )}
                <div className={styles.acoes}>
                  <button type="button" className={botao.primario} onClick={largar}>
                    {t.deNovo}
                  </button>
                  {conectado && (
                    <Link to="/garagem" className={botao.secundario}>
                      {t.garagem}
                    </Link>
                  )}
                </div>
              </ResultadoFinal>
            )}
          </section>
        )}
      </div>
    </>
  );
}
