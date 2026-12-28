import type { Bau as TipoDoBau } from '@drs/contracts';
import { useId } from 'react';
import { CORES_DOS_BAUS } from './cartas';
import styles from './Oficina.module.css';

/** O baú do jogo: uma maleta de equipe na cor do tipo, com a tampa que abre. */
export function Bau({ tipo, aberto = false }: { tipo: TipoDoBau; aberto?: boolean }) {
  const id = useId();
  const cor = CORES_DOS_BAUS[tipo];

  return (
    <svg
      viewBox="0 0 100 86"
      className={`${styles.bau} ${aberto ? styles.bauAberto : ''}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={cor} />
          <stop offset="1" stopColor={`color-mix(in srgb, ${cor} 45%, #000)`} />
        </linearGradient>
      </defs>
      <ellipse cx="50" cy="80" rx="42" ry="5" fill="#000" opacity="0.5" />
      <rect x="6" y="38" width="88" height="38" rx="8" fill={`url(#${id})`} />
      <path d="M20 40h9v36h-9zM71 40h9v36h-9z" fill="#fff" opacity="0.18" />
      <g className={styles.tampa}>
        <path d="M36 12c0-8 28-8 28 0" fill="none" stroke="#cfcfd4" strokeWidth="5" />
        <path d="M6 42V23a9 9 0 0 1 9-9h70a9 9 0 0 1 9 9v19z" fill={`url(#${id})`} />
        <path d="M6 28v-5a9 9 0 0 1 9-9h70a9 9 0 0 1 9 9v5z" fill="#fff" opacity="0.2" />
        <path d="M20 14h9v28h-9zM71 14h9v28h-9z" fill="#fff" opacity="0.18" />
      </g>
      <path d="M6 40h88v5H6z" fill="#000" opacity="0.5" />
      <rect x="40" y="34" width="20" height="20" rx="4" fill="#e9e3d2" />
      <rect x="47" y="39" width="6" height="9" rx="2" fill="#222" />
    </svg>
  );
}
