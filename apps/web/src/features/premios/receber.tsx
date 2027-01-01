import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useMensagemDaConta } from '../conta/mensagens';
import { CHAVE_DO_PROGRESSO } from '../corrida/progresso';
import { useAcaoDiaria } from '../oficina/api';
import { type Festa, FestaDoPremio } from './FestaDoPremio';

/** Receber de novo dentro deste tempo soma combo (ms). */
const TEMPO_DO_COMBO = 4000;

/** Recebe um prêmio de missão ou contrato (ou todos) e faz a festa. Ponha `festa` na tela. */
export function useReceber() {
  const queryClient = useQueryClient();
  const acao = useAcaoDiaria();
  const mensagem = useMensagemDaConta();
  const [festa, setFesta] = useState<Festa | null>(null);
  const ultima = useRef({ id: 0, quando: -Infinity, combo: 0 });

  function receber(id?: string) {
    acao.mutate(
      { acao: 'receber', ...(id === undefined ? {} : { id }) },
      {
        onSuccess: ({ recebido }) => {
          if (!recebido) return;
          const agora = performance.now();
          const { quando, combo, id: antes } = ultima.current;
          ultima.current = {
            id: antes + 1,
            quando: agora,
            combo: agora - quando < TEMPO_DO_COMBO ? combo + 1 : 1,
          };
          setFesta({ id: antes + 1, recebido, combo: ultima.current.combo });
          void queryClient.invalidateQueries({ queryKey: CHAVE_DO_PROGRESSO });
        },
      },
    );
  }

  return {
    receber,
    ocupado: acao.isPending,
    erro: acao.error ? mensagem(acao.error) : null,
    festa: festa && (
      <FestaDoPremio
        key={festa.id}
        festa={festa}
        aoAcabar={() => setFesta((atual) => (atual?.id === festa.id ? null : atual))}
      />
    ),
  };
}
