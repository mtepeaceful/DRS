import type { ReactNode } from 'react';
import type { IconeDoMomento as Id } from './momentos';

/** Os ícones da linha do tempo: o que aconteceu, sem precisar ler. */
const DESENHOS: Record<Id, { cor: string; desenho: ReactNode }> = {
  batida: {
    cor: '#ff5a4f',
    desenho: (
      <path
        d="M12 2l2.2 5.2L19 4.6l-1.6 5.3L23 12l-5.4 2 1.6 5.2-5-2.4L12 22l-2.2-5.2-5 2.4L6.4 14 1 12l5.6-2.1L5 4.6l4.8 2.6z"
        fill="currentColor"
      />
    ),
  },
  quebra: {
    cor: '#ff9f43',
    desenho: (
      <path
        d="M20.5 6.2a5 5 0 0 1-6.6 6.4L7 19.5A2.1 2.1 0 0 1 4 16.5l7-6.9a5 5 0 0 1 6.3-6.5l-3 3 .5 2.6 2.6.5z"
        fill="currentColor"
      />
    ),
  },
  pneu: {
    cor: '#ff9f43',
    desenho: (
      <>
        <circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" strokeWidth="4" />
        <path d="M13 1l-3 7 4 1-3 5" fill="none" stroke="#0a0a0b" strokeWidth="2.2" />
      </>
    ),
  },
  amarela: { cor: '#f5c400', desenho: <path d="M5 2v20M5 3h15l-4 5 4 5H5z" /> },
  vermelha: { cor: '#ff3b30', desenho: <path d="M5 2v20M5 3h15l-4 5 4 5H5z" /> },
  chuva: {
    cor: '#5ab8ff',
    desenho: (
      <>
        <path d="M6.5 14a4.5 4.5 0 0 1 .3-9A6 6 0 0 1 18 7a3.6 3.6 0 0 1 0 7z" />
        <path d="M8 17l-1.5 4M13 17l-1.5 4M18 17l-1.5 4" strokeWidth="2.2" />
      </>
    ),
  },
  sol: {
    cor: '#ffd60a',
    desenho: (
      <>
        <circle cx="12" cy="12" r="4.5" />
        <path
          d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3M4.6 4.6l2 2M17.4 17.4l2 2M19.4 4.6l-2 2M6.6 17.4l-2 2"
          strokeWidth="2.2"
        />
      </>
    ),
  },
  ultrapassagem: {
    cor: '#35d07f',
    desenho: <path d="M5 13l7-8 7 8M5 20l7-8 7 8" fill="none" strokeWidth="3" />,
  },
};

export function IconeDoMomento({ id }: { id: Id }) {
  const { cor, desenho } = DESENHOS[id];
  return (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="currentColor"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
      strokeLinecap="round"
      style={{ color: cor }}
      aria-hidden="true"
    >
      {desenho}
    </svg>
  );
}
