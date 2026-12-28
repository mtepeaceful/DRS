import type { MensagemAoTreino, MensagemDoTreino } from '../contrato/treino';
import { responder } from '../contrato/treino';
import { Treino } from '../nucleo/treino';

/** O motor da corrida do treino sem conta, fora da thread da tela: um pedido, uma resposta. */
const escopo = self as unknown as {
  postMessage(m: MensagemDoTreino): void;
  addEventListener(tipo: 'message', ouvinte: (e: MessageEvent<MensagemAoTreino>) => void): void;
};
const treino = new Treino();
escopo.addEventListener('message', ({ data }) => escopo.postMessage(responder(treino, data)));
