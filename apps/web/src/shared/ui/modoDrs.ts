import { useEffect, useSyncExternalStore } from 'react';

/**
 * Páginas podem abrir a asa do logo (e acender a linha do Modo DRS) por
 * conta própria, como a régua de "A história do DRS".
 */
let pedidos = 0;
const ouvintes = new Set<() => void>();

function avisar() {
  ouvintes.forEach((ouvinte) => ouvinte());
}

function assinar(ouvinte: () => void) {
  ouvintes.add(ouvinte);

  return () => ouvintes.delete(ouvinte);
}

export function useAsaAbertaPorPagina(): boolean {
  return useSyncExternalStore(
    assinar,
    () => pedidos > 0,
    () => false,
  );
}

export function useAbrirAsaDoLogo(aberta: boolean) {
  useEffect(() => {
    if (!aberta) return;

    pedidos++;
    avisar();

    return () => {
      pedidos--;
      avisar();
    };
  }, [aberta]);
}
