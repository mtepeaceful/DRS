import { useEffect, useId, useState } from 'react';
import { enderecoDaArte } from '../garagem/arte-dos-decalques';
import { CORES_DO_TRAJE } from '../garagem/piloto/traje';

/** A imagem de um cosmético: a foto do carro com ele, ou o desenho do adesivo. */
export function ArteDoItem({
  id,
  className,
  classeDoAdesivo = className,
}: {
  id: string;
  className?: string | undefined;
  /** O adesivo é um desenho solto, e não uma foto: pode pedir outro encaixe. */
  classeDoAdesivo?: string | undefined;
}) {
  const [classe, nome = ''] = id.split(':');
  if (classe === 'capacete') {
    return <FotoDoCapacete chave={nome} className={classeDoAdesivo} />;
  }

  if (classe === 'macacao' || classe === 'luva' || classe === 'cinto') {
    return <DesenhoDoTraje peca={classe} nome={nome} className={classeDoAdesivo} />;
  }

  // Os brilhos do VIP não têm foto: uma amostra desenhada.
  if (classe === 'acabamento' && nome in BRILHOS_DO_VIP) {
    return <AmostraDoBrilho cores={BRILHOS_DO_VIP[nome] as string[]} className={classeDoAdesivo} />;
  }

  return classe === 'decalque' ? (
    <DesenhoDoAdesivo arte={nome} className={classeDoAdesivo} />
  ) : (
    <img
      src={classe === 'acabamento' ? `/itens/acabamento-${nome}.webp` : `/itens/${nome}.webp`}
      alt=""
      loading="lazy"
      decoding="async"
      className={className}
      data-recorte={nome.startsWith('kart-') || undefined}
    />
  );
}

const BRILHOS_DO_VIP: Record<string, string[]> = {
  perolado: ['#fdf6ff', '#c9b6ff', '#ffe9f3'],
  diamantado: ['#9fe8ff', '#ffffff', '#b58bff'],
};

function AmostraDoBrilho({
  cores,
  className,
}: {
  cores: string[];
  className?: string | undefined;
}) {
  const id = useId();
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true" data-solto>
      <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
        {cores.map((cor, i) => (
          <stop key={cor} offset={i / (cores.length - 1)} stopColor={cor} />
        ))}
      </linearGradient>
      <circle cx="50" cy="50" r="40" fill={`url(#${id})`} />
    </svg>
  );
}

/** O capacete de um piloto, de um carro de coleção ou dos baús (quem-pilota.ts dá a chave). */
export function FotoDoCapacete({
  chave,
  className,
}: {
  chave: string;
  className?: string | undefined;
}) {
  return (
    <img
      src={`/itens/capacete-${chave}.webp`}
      alt=""
      loading="lazy"
      decoding="async"
      className={className}
    />
  );
}

/** O contorno de cada peça do traje, num quadro de 100 × 100: o pano e o detalhe por cima. */
const FORMAS_DO_TRAJE = {
  macacao: [
    'M36 8h28l18 12 8 36-13 3-7-24v22l4 37H56l-6-32-6 32H26l4-37V35l-7 24-13-3 8-36Z',
    'M36 8 50 24 64 8h-8l-6 8-6-8ZM48 24h4v34h-4ZM30 52h40v6H30Z',
  ],
  luva: [
    'M30 92V62L17 45c-4-7 4-13 10-8l8 9V16c0-8 11-8 11 0V9c0-8 11-8 11 0v7c0-8 11-8 11 0v10c0-7 10-7 10 0v36c0 12-6 16-8 20v10Z',
    'M30 76h41v8H30Z',
  ],
  cinto: [
    'M20 6h16l20 46-10 8ZM80 6H64L44 52l10 8ZM6 56h30v14H6ZM94 56H64v14h30ZM43 68h14v28H43Z',
    'M38 50h24v24H38Zm7 7v10h10V57Z',
  ],
} as const;

function DesenhoDoTraje({
  peca,
  nome,
  className,
}: {
  peca: keyof typeof FORMAS_DO_TRAJE;
  nome: string;
  className?: string | undefined;
}) {
  const cores = (CORES_DO_TRAJE[peca] as Record<string, readonly [string, string]>)[nome];
  const [pano, detalhe] = cores ?? ['#3a3d43', '#f1f2f4'];
  const [forma, enfeite] = FORMAS_DO_TRAJE[peca];
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true" data-solto>
      <path d={forma} fill={pano} stroke="rgb(255 255 255 / 0.35)" strokeWidth="1.5" />
      <path d={enfeite} fill={detalhe} fillRule="evenodd" />
    </svg>
  );
}

function DesenhoDoAdesivo({ arte, className }: { arte: string; className?: string | undefined }) {
  const [endereco, setEndereco] = useState<{ arte: string; url: string } | null>(null);

  useEffect(() => {
    let saiu = false;
    enderecoDaArte(arte)
      .then((url) => {
        if (!saiu) setEndereco({ arte, url });
      })
      // Sem o desenho, a carta fica só com o nome.
      .catch(() => undefined);
    return () => {
      saiu = true;
    };
  }, [arte]);

  return endereco?.arte === arte ? (
    <img src={endereco.url} alt="" decoding="async" className={className} data-solto />
  ) : null;
}
