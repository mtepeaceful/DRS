import type { MensagemAoTreino, MensagemDoTreino } from '../contrato/treino';
import { responder } from '../contrato/treino';
import { type PedidoAoTreino, type RespostaDoTreino, Treino } from '../nucleo/treino';

/** Faz um pedido ao motor do treino. */
export type PedirAoTreino = <P extends PedidoAoTreino>(
  pedido: P,
  ...dados: Parameters<Treino[P]>
) => Promise<RespostaDoTreino<P>>;

interface Espera {
  mensagem: MensagemAoTreino;
  cumprir: (resposta: MensagemDoTreino) => void;
}

/** Um treino por vez: o próximo fecha o anterior. */
let aberto: Worker | null = null;

function abrirWorker() {
  if (typeof Worker === 'undefined') return null;
  try {
    return new Worker(new URL('../worker/treinoWorker.ts', import.meta.url), {
      type: 'module',
      name: 'treinoWorker',
    });
  } catch {
    return null;
  }
}

/**
 * O motor do treino num worker. Se ele não abre, tudo roda na página: os pedidos já feitos
 * são só os da largada, e ela recomeça daqui.
 */
export function abrirTreino(): PedirAoTreino {
  aberto?.terminate();
  let worker = (aberto = abrirWorker());
  let naPagina: Treino | null = worker ? null : new Treino();
  let respondeu = false;
  const esperando = new Map<number, Espera>();
  const cumprir = (resposta: MensagemDoTreino) => {
    const espera = esperando.get(resposta.id);
    esperando.delete(resposta.id);
    espera?.cumprir(resposta);
  };
  worker?.addEventListener('message', ({ data }: MessageEvent<MensagemDoTreino>) => {
    respondeu = true;
    cumprir(data);
  });
  worker?.addEventListener('error', () => {
    if (respondeu) {
      // Caiu no meio da corrida: o que estava andando se perdeu, e a tela avisa.
      for (const id of [...esperando.keys()]) cumprir({ id, erro: 'O treino parou.' });
      return;
    }
    worker?.terminate();
    worker = null;
    const treino = (naPagina = new Treino());
    for (const { mensagem } of [...esperando.values()]) cumprir(responder(treino, mensagem));
  });

  let proximo = 0;
  return (pedido, ...dados) =>
    new Promise((ok, falhou) => {
      const mensagem: MensagemAoTreino = { id: proximo, pedido, dados };
      proximo += 1;
      esperando.set(mensagem.id, {
        mensagem,
        cumprir: (resposta) =>
          'erro' in resposta
            ? falhou(new Error(resposta.erro))
            : ok(resposta.valor as RespostaDoTreino<typeof pedido>),
      });
      if (naPagina) cumprir(responder(naPagina, mensagem));
      else worker?.postMessage(mensagem);
    });
}
