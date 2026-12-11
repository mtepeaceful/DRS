/**
 * As bandeiras e placas da pista (não confundir com `Bandeira`, que é a de
 * países). Desenho em SVG, do mesmo tamanho para todas, com contorno para a
 * branca e a preta aparecerem no tema claro e no escuro.
 */
import type { IdDaBandeira } from '../lib/bandeirasDaPista';

const LISO: Partial<Record<IdDaBandeira, string>> = {
  verde: '#1f9d55',
  amarela: '#f5c400',
  branca: '#ffffff',
  vermelha: '#e10600',
  azul: '#1e5bd8',
  preta: '#111111',
};

function Desenho({ id }: { id: IdDaBandeira }) {
  const cor = LISO[id];
  if (cor) return <rect width="30" height="20" fill={cor} />;

  switch (id) {
    case 'listrada':
      return (
        <>
          <rect width="30" height="20" fill="#f5c400" />
          {[3, 11, 19, 27].map((x) => (
            <rect key={x} x={x} width="4" height="20" fill="#e10600" />
          ))}
        </>
      );
    case 'sc':
    case 'vsc':
      return (
        <>
          <rect width="30" height="20" fill="#f5c400" />
          <text
            x="15"
            y="14.2"
            textAnchor="middle"
            fontSize={id === 'sc' ? 11 : 9}
            fontWeight="900"
            fontFamily="system-ui, sans-serif"
            fill="#111111"
          >
            {id.toUpperCase()}
          </text>
        </>
      );
    case 'preta-laranja':
      return (
        <>
          <rect width="30" height="20" fill="#111111" />
          <circle cx="15" cy="10" r="6" fill="#ff8000" />
        </>
      );
    case 'preta-branca':
      return (
        <>
          <rect width="30" height="20" fill="#ffffff" />
          <path d="M0 0H30L0 20Z" fill="#111111" />
        </>
      );
    default:
      return (
        <>
          <rect width="30" height="20" fill="#ffffff" />
          {Array.from({ length: 24 }, (_, casa) => {
            const coluna = casa % 6;
            const linha = Math.floor(casa / 6);
            return (coluna + linha) % 2 === 0 ? (
              <rect key={casa} x={coluna * 5} y={linha * 5} width="5" height="5" fill="#111111" />
            ) : null;
          })}
        </>
      );
  }
}

export function BandeiraDaPista({
  id,
  largura = 30,
  titulo,
  className,
}: {
  id: IdDaBandeira;
  largura?: number;
  /** Nome para leitores de tela; sem ele, o desenho é só decoração. */
  titulo?: string;
  className?: string | undefined;
}) {
  return (
    <svg
      viewBox="0 0 30 20"
      width={largura}
      height={(largura * 2) / 3}
      className={className}
      {...(titulo ? { role: 'img', 'aria-label': titulo } : { 'aria-hidden': true })}
    >
      <Desenho id={id} />
      <rect
        x="0.5"
        y="0.5"
        width="29"
        height="19"
        fill="none"
        stroke="rgba(127,127,127,0.55)"
        strokeWidth="1"
      />
    </svg>
  );
}
