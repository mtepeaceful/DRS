import type { MensagemDoWorker, MensagemParaOWorker } from '../contrato/comandos';
import { LacoDaSimulacao } from '../nucleo/laco';

/** A corrida fora da thread da tela: física, erros, disputas e eventos, a 60 passos por segundo. */
const escopo = self as unknown as {
  postMessage(m: MensagemDoWorker, transferir: Transferable[]): void;
  addEventListener(
    tipo: 'message',
    ouvinte: (evento: MessageEvent<MensagemParaOWorker>) => void,
  ): void;
};
const enviar = (m: MensagemDoWorker, transferir: Transferable[] = []) =>
  escopo.postMessage(m, transferir);

/** Blocos que a tela já leu e devolveu. */
const livres: ArrayBuffer[] = [];
const LIVRES_NO_MAXIMO = 32;

const laco = new LacoDaSimulacao({
  bloco: (tamanho) => {
    const bytes = tamanho * Float32Array.BYTES_PER_ELEMENT;
    while (livres.length) {
      const livre = livres.pop();
      if (livre?.byteLength === bytes) return new Float32Array(livre);
    }
    return new Float32Array(tamanho);
  },
  foto: (bloco) => {
    const memoria = bloco.buffer as ArrayBuffer;
    enviar({ tipo: 'SNAPSHOT', bloco: memoria }, [memoria]);
  },
  eventos: (epoca, eventos) => enviar({ tipo: 'EVENTOS', epoca, eventos }),
});

escopo.addEventListener('message', ({ data }) => {
  if (data.tipo === 'DEVOLVER') {
    if (livres.length < LIVRES_NO_MAXIMO) livres.push(data.bloco);
    return;
  }
  laco.receber(data, performance.now());
});

/** De quanto em quanto tempo olha se há passo a dar (ms): um pouco mais que a tela a 60 Hz. */
const BATIDA = 12;
setInterval(() => laco.avancar(performance.now(), () => performance.now()), BATIDA);
enviar({ tipo: 'PRONTO' });
