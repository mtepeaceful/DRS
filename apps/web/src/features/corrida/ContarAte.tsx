import { useEffect, useRef, useState } from 'react';
import { MOVIMENTO, movimentoReduzido } from '../../shared/lib/movimento';

interface Props {
  valor: number;
  formatar: (valor: number) => string;
  /** Quanto tempo a conta leva (ms). */
  duracao?: number;
}

/**
 * Um número que conta de 0 até o valor (os créditos do fim da corrida),
 * começando quando a linha em volta aparece na tela (a animação de entrada
 * dela). Leitor de tela e "reduzir movimento" recebem o valor final direto.
 */
export function ContarAte({ valor, formatar, duracao = MOVIMENTO.momento + 300 }: Props) {
  const [mostrado, setMostrado] = useState(() => (movimentoReduzido() ? valor : 0));
  const elemento = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    if (movimentoReduzido()) return;
    const linha = elemento.current?.closest('p, div') ?? null;
    let quadro = 0;
    let comecou = false;
    const contar = () => {
      if (comecou) return;
      comecou = true;
      const inicio = performance.now();
      const passo = (agora: number) => {
        const t = Math.min(1, (agora - inicio) / duracao);
        // Desacelera no fim, como um placar que para no número.
        setMostrado(Math.round(valor * (1 - (1 - t) ** 3)));
        if (t < 1) quadro = requestAnimationFrame(passo);
      };
      quadro = requestAnimationFrame(passo);
    };
    // Começa quando a linha entra (depois do pódio); se ela não anima, começa já.
    const temAnimacao = linha && getComputedStyle(linha).animationName !== 'none';
    if (temAnimacao) linha.addEventListener('animationend', contar, { once: true });
    else contar();
    // Garantia: nunca fica parado no zero.
    const reserva = window.setTimeout(contar, 2500);
    return () => {
      linha?.removeEventListener('animationend', contar);
      window.clearTimeout(reserva);
      cancelAnimationFrame(quadro);
    };
  }, [valor, duracao]);

  return (
    <span ref={elemento}>
      <span aria-hidden="true">{formatar(mostrado)}</span>
      <span className="apenas-leitor">{formatar(valor)}</span>
    </span>
  );
}
