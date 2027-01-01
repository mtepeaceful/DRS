/* Ícones do menu, desenhados para o DRS: cada um mostra a coisa de que a página trata. */
const DESENHOS = {
  calendario: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2.5" />
      <path d="M3 10h18M8 3v4M16 3v4" />
      <rect x="12.5" y="12.5" width="2.5" height="2.5" fill="currentColor" stroke="none" />
      <rect x="15" y="15" width="2.5" height="2.5" fill="currentColor" stroke="none" />
      <rect x="12.5" y="17.5" width="2.5" height="1.5" fill="currentColor" stroke="none" />
      <rect x="17.5" y="12.5" width="1" height="2.5" fill="currentColor" stroke="none" />
    </>
  ),
  classificacao: (
    <>
      <path d="M9 21V10h6v11M3 21v-6h6M15 21v-8h6v8M2 21h20" />
      <path
        d="M12 4.5l.9 1.8 2 .3-1.45 1.4.35 2-1.8-.95-1.8.95.35-2L9.1 6.6l2-.3z"
        fill="currentColor"
        strokeWidth="1"
      />
    </>
  ),
  pilotos: (
    <>
      <path d="M2.5 14C2.5 8.4 6.8 4.5 12.3 4.5c5 0 9.2 3.4 9.2 8V15a3 3 0 0 1-3 3H5.5a3 3 0 0 1-3-3z" />
      <path d="M21.5 11.5h-8a2 2 0 0 0-2 2v.5h10" />
      <path d="M7 18v2.5h10.5" />
    </>
  ),
  equipes: (
    <>
      <path d="M2.5 15.5L9 13.2h2.2l1.3-2.2h2.8l1.4 2.2H20V10" />
      <path d="M18.6 9.6h3.4" />
      <path d="M1.5 17.8h3.2" />
      <circle cx="6.2" cy="16.6" r="2.3" />
      <circle cx="17.6" cy="16.6" r="2.5" />
      <path d="M8.5 16.6h6.6M20.1 16.6H21v-3.4" />
    </>
  ),
  comparar: (
    <>
      <path d="M12 3v18M7 21h10" />
      <path d="M4 7h16" />
      <path d="M12 4.5v2.5" />
      <path d="M4 7l-2.5 6h5z" />
      <path d="M20 7l-2.5 6h5z" />
      <path d="M1.5 13a2.5 2.5 0 0 0 5 0M17.5 13a2.5 2.5 0 0 0 5 0" />
    </>
  ),
  glossario: (
    <>
      <path d="M12 6.5C10.3 5.2 7.8 4.5 4 4.5v14c3.8 0 6.3.7 8 2 1.7-1.3 4.2-2 8-2v-14c-3.8 0-6.3.7-8 2z" />
      <path d="M12 6.5v14" />
      <path d="M6 13.5l1.75-5 1.75 5M6.6 11.8h2.3" strokeWidth="1.4" />
    </>
  ),
  carroPorDentro: (
    <>
      <g transform="translate(0 3.5)">
        <path d="M2.5 15.5L9 13.2h2.2l1.3-2.2h2.8l1.4 2.2H20V10" />
        <path d="M18.6 9.6h3.4" />
        <circle cx="6.2" cy="16.6" r="2.3" />
        <circle cx="17.6" cy="16.6" r="2.5" />
        <path d="M8.5 16.6h6.6" />
      </g>
      <circle cx="9" cy="7" r="5" fill="var(--fundo-do-icone, var(--cor-fundo))" />
      <path d="M12.6 10.6l2.2 2.2" strokeWidth="2.2" />
      <path d="M7 7h4M9 5v4" strokeWidth="1.4" />
    </>
  ),
  volante: (
    <>
      <path d="M7 6.5h10l2.6 1.6c1.2.8 1.9 2.1 1.9 3.5v3.6c0 1.5-1.3 2.6-2.8 2.4l-2.4-.4-1.3 1.3H9l-1.3-1.3-2.4.4C3.8 17.8 2.5 16.7 2.5 15.2v-3.6c0-1.4.7-2.7 1.9-3.5z" />
      <rect x="9" y="8.6" width="6" height="3.6" rx="0.6" />
      <circle cx="6.4" cy="11" r="0.9" />
      <circle cx="17.6" cy="11" r="0.9" />
      <circle cx="10" cy="15" r="0.8" />
      <circle cx="14" cy="15" r="0.8" />
    </>
  ),
  pecas: (
    <>
      <path d="M12 2.5l1.2 2.6 2.8-.9 1.8 1.8-.9 2.8 2.6 1.2v2.6l-2.6 1.2.9 2.8-1.8 1.8-2.8-.9-1.2 2.6h-2.4l-1.2-2.6-2.8.9-1.8-1.8.9-2.8-2.6-1.2V10l2.6-1.2-.9-2.8 1.8-1.8 2.8.9 1.2-2.6z" />
      <circle cx="10.8" cy="11.3" r="3" />
    </>
  ),
  oficina: (
    <>
      <path d="M3 10h18v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z" />
      <path d="M4 10V7a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v3" />
      <path d="M10 10v3h4v-3" />
      <path d="M3 14h7M14 14h7" />
    </>
  ),
  pintura: (
    <>
      <path d="M4 4.5h13v5H4z" />
      <path d="M17 7h3.5v5.5H11V15" />
      <path d="M9.5 15h3v6h-3z" />
    </>
  ),
  garagem: (
    <>
      <circle cx="8" cy="16" r="5.5" />
      <circle cx="8" cy="16" r="2" />
      <path d="M12 12l5.2-5.2" />
      <path d="M16.4 4.2a3.2 3.2 0 1 0 3.4 3.4" />
    </>
  ),
  circuitos: (
    <>
      <path d="M6 20c-2.2 0-3.5-1.6-3-3.6l1.6-6.4c.4-1.8 2.4-2.4 3.7-1.2l2.1 2c.9.9 2.4.4 2.6-.9l.6-4.4C13.9 3.3 15.7 2.4 17.3 3.4l2.4 1.6c1.3.9 1.6 2.6.8 3.9l-1.8 2.9c-.6 1 .1 2.2 1.2 2.2h.4c1.1 0 1.7 1.2 1.2 2.1L20 19c-.6.6-1.3 1-2.1 1z" />
      <path d="M9 18.3v3.4" strokeWidth="2.4" />
    </>
  ),
  campeoes: (
    <>
      <path d="M7 4h10v5a5 5 0 0 1-10 0z" />
      <path d="M7 6H4v1.5A3.5 3.5 0 0 0 7.5 11M17 6h3v1.5A3.5 3.5 0 0 1 16.5 11" />
      <path d="M12 14v3M8.5 21h7l-.8-4h-5.4z" />
    </>
  ),
  pilotosDaHistoria: (
    <>
      <path d="M2.5 14C2.5 9 6.2 5.5 11 5.5c3.6 0 6.3 2.3 6.9 5.5" />
      <path d="M2.5 14a3 3 0 0 0 3 3H10" />
      <path d="M17.9 11H11.5a1.8 1.8 0 0 0-1.8 1.8V13" />
      <circle cx="17.5" cy="17.5" r="4.5" />
      <path d="M17.5 15.2v2.4l1.6 1.1" />
    </>
  ),
  evolucao: (
    <>
      <g transform="translate(0 -5) scale(.55)">
        <path d="M3 17c0-3 3-5 9-5s9 2 9 5z" />
        <circle cx="6" cy="19" r="2.6" />
        <circle cx="18" cy="19" r="2.6" />
      </g>
      <path d="M15 6.3h6.5M18.6 3.6l2.8 2.7-2.8 2.7" />
      <g transform="translate(0 4)">
        <path d="M2.5 15.5L9 13.2h2.2l1.3-2.2h2.8l1.4 2.2H20V10" />
        <path d="M18.6 9.6h3.4" />
        <circle cx="6.2" cy="16.6" r="2.3" />
        <circle cx="17.6" cy="16.6" r="2.5" />
        <path d="M8.5 16.6h6.6" />
      </g>
    </>
  ),
  drs: (
    <>
      <path d="M4 21V7M20 21V7" />
      <path d="M3 11h18v3H3z" />
      <path d="M3 7.5l18-2.5" />
      <path d="M12 9.4V3.8M9.8 5.8L12 3.6l2.2 2.2" strokeWidth="1.5" />
    </>
  ),
  jogar: (
    <>
      <path d="M7 8h10a4 4 0 0 1 3.9 4.9l-.9 4a2.6 2.6 0 0 1-4.6 1L14 16h-4l-1.4 1.9a2.6 2.6 0 0 1-4.6-1l-.9-4A4 4 0 0 1 7 8z" />
      <path d="M8 11v3M6.5 12.5h3" />
      <circle cx="15.5" cy="11.5" r="0.9" />
      <circle cx="17.5" cy="13.5" r="0.9" />
    </>
  ),
  perfil: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </>
  ),
  inicio: (
    <>
      <path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />
    </>
  ),
} as const;

export type NomeDoIcone = keyof typeof DESENHOS;

export function Icone({ nome, className }: { nome: NomeDoIcone; className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      width="24"
      height="24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {DESENHOS[nome]}
    </svg>
  );
}
