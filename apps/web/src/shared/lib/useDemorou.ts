import { useEffect, useState } from 'react';

/**
 * Vira verdadeiro quando algo fica `ativo` por mais de `ms` seguidos: serve
 * para oferecer "tentar de novo" em vez de deixar a página carregando sem fim.
 */
export function useDemorou(ativo: boolean, ms = 15_000) {
  const [demorou, setDemorou] = useState(false);

  useEffect(() => {
    if (!ativo) {
      return;
    }

    const espera = window.setTimeout(() => setDemorou(true), ms);

    return () => {
      window.clearTimeout(espera);
      setDemorou(false);
    };
  }, [ativo, ms]);

  return ativo && demorou;
}
