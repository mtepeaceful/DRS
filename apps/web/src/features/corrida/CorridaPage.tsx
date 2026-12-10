import {
  type CorridaFeitaDTO,
  carroOficial,
  carroParaCorrida,
  circuitoDaCorrida,
  ESTRATEGIA_PADRAO,
  type EstrategiaDTO,
  novaSemente,
  simularCorrida,
} from '@drs/contracts';
import { useId, useState } from 'react';
import { Link } from 'react-router';
import { useTextos } from '../../shared/i18n/idioma';
import botao from '../../shared/ui/botao.module.css';
import { useUsuario } from '../conta/api';
import { useMensagemDaConta } from '../conta/mensagens';
import { EQUIPES } from '../montagem/catalogo';
import { useMeusCarros } from '../montagem/meus-carros';
import { SaldoDaGaragem } from '../montagem/SaldoDaGaragem';
import { useTreino } from './api';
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
  const mensagem = useMensagemDaConta();
  const vagaEscolhida = vaga ?? primeira;
  const carro = vagas[vagaEscolhida] ?? null;

  function largar() {
    setAcabou(false);
    setCorrida(null);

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
        <section className={styles.cartao} aria-labelledby={`${id}-treino`}>
          <h2 id={`${id}-treino`} className={styles.tituloDoCartao}>
            {t.treino}
          </h2>
          <p className={styles.detalhe}>{t.treinoResumo}</p>

          <Preparacao
            vagas={vagas}
            vaga={vagaEscolhida}
            aoEscolherVaga={setVaga}
            circuito={circuito}
            aoEscolherCircuito={setCircuito}
            estrategia={estrategia}
            aoEscolherEstrategia={setEstrategia}
          />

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

          {!conectado && (
            <p className={styles.detalhe}>
              {t.semConta}{' '}
              <Link to="/entrar?voltar=/corrida" className={styles.link}>
                {t.entrar} →
              </Link>
            </p>
          )}

          <button
            type="button"
            className={botao.primario}
            disabled={!carro || treino.isPending}
            onClick={largar}
          >
            {treino.isPending ? t.correndo : t.largar}
          </button>
          {treino.isError && (
            <p className={styles.erro} role="alert">
              {mensagem(treino.error)}
            </p>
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
