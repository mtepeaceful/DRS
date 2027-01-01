import type { ModificadoresDoPiloto, ModoDoMotor, VoltaDaCorrida } from '@drs/contracts';
import type { PlanoDoPit } from '../../ao-vivo/pit-lane';
import type { EventoDaSimulacao } from './eventos';

/** Os comandos da tela para a simulação. São leves: nenhum espera resposta. */
export type ComandoDaTela =
  | { tipo: 'SET_ENGINE_MODE'; carro: number; modo: ModoDoMotor }
  | { tipo: 'TOGGLE_OVERTAKE'; carro: number; ligado: boolean }
  | { tipo: 'REQUEST_PIT'; carro: number; volta: number }
  | { tipo: 'SET_SIM_SPEED'; velocidade: number }
  | { tipo: 'PAUSE'; pausado: boolean };

/** O que a simulação precisa saber da prova, uma vez só. */
export interface ProvaDaSimulacao {
  circuito: string;
  tempoDaVolta: number;
  /** O pit lane com o tempo inteiro (corridas da versão 32 em diante). */
  pitCompleto?: boolean | undefined;
  /** A vaga de cada carro no pit lane (0 a 1). */
  vagas: readonly number[];
  /** O espaço que o carro ocupa (m). */
  porte: { comprimento: number; largura: number };
  /** Corrida de kart: sem caixa de marchas. */
  marchaUnica?: boolean | undefined;
  /** O piloto de cada carro, já resolvido (atributos, pontos e tokens); null = sem piloto. */
  pilotos?: readonly (ModificadoresDoPiloto | null)[];
}

/** As mensagens internas, entre o cliente e o worker. */
export type MensagemParaOWorker =
  | ComandoDaTela
  | { tipo: 'INICIAR'; prova: ProvaDaSimulacao }
  /** Voltas que chegaram do motor da corrida (ou foram refeitas), a partir de `de`. */
  | { tipo: 'VOLTAS'; de: number; voltas: readonly VoltaDaCorrida[]; total: number }
  /** Onde está o relógio da tela e até onde ele pode ir. */
  | { tipo: 'RELOGIO'; t: number; limite: number }
  /** O relógio pulou (repetição, F5): recomeça dali, e o que saiu antes não vale mais. */
  | { tipo: 'PULAR'; t: number; limite: number; epoca: number }
  /** O minigame do box mudou a hora da parada. */
  | { tipo: 'PLANO_DO_PIT'; carro: number; volta: number; plano: PlanoDoPit }
  /** O carro da câmera: só dele saem as trocas de marcha. */
  | { tipo: 'FOCO'; carro: number }
  /** Um bloco já lido volta para o worker encher de novo. */
  | { tipo: 'DEVOLVER'; bloco: ArrayBuffer };

export type MensagemDoWorker =
  | { tipo: 'PRONTO' }
  | { tipo: 'SNAPSHOT'; bloco: ArrayBuffer }
  | { tipo: 'EVENTOS'; epoca: number; eventos: EventoDaSimulacao[] };
