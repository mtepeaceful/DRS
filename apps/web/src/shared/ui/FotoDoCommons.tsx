import type { VerbeteDTO } from '@drs/contracts';
import { type CSSProperties, type ReactNode, useState } from 'react';
import { useTextos } from '../i18n/idioma';
import { enquadrar, focoDaFoto } from './enquadramento';
import styles from './FotoDoCommons.module.css';

const TEXTOS = {
  pt: { imagem: 'Imagem', foto: 'Foto', novaAba: ' (Wikimedia Commons, abre em nova aba)' },
  en: { imagem: 'Image', foto: 'Photo', novaAba: ' (Wikimedia Commons, opens in a new tab)' },
};

interface Props {
  foto: NonNullable<VerbeteDTO['foto']>;
  descricao: string;
  className?: string | undefined;
  substituto?: ReactNode;
  /** Retrato de pessoa: quadro com esta proporção (largura ÷ altura), centrado no rosto. */
  retrato?: { quadro: number; cabeca: number } | undefined;
}

function ehDesenho(endereco: string) {
  return /\.svg(\.png)?$/i.test(new URL(endereco).pathname);
}

export function FotoDoCommons({ foto, descricao, className, substituto, retrato }: Props) {
  const [quebrada, setQuebrada] = useState<string | null>(null);
  const credito = [foto.autor, foto.licenca].filter(Boolean).join(' · ');
  const desenho = ehDesenho(foto.url);
  const t = useTextos(TEXTOS);

  const focado = retrato && !desenho ? focoDaFoto(foto.pagina) : undefined;

  function imagem(classe: string | undefined, estilo?: CSSProperties) {
    return (
      <img
        src={foto.url}
        alt={descricao}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setQuebrada(foto.url)}
        className={classe}
        style={estilo}
      />
    );
  }

  if (quebrada === foto.url) {
    return substituto ?? null;
  }

  return (
    <figure className={className ? `${styles.foto} ${className}` : styles.foto}>
      {focado ? (
        <span className={styles.moldura} style={{ aspectRatio: retrato?.quadro }}>
          {imagem(styles.recortada, enquadrar(focado, retrato?.quadro ?? 1, retrato?.cabeca ?? 0))}
        </span>
      ) : (
        imagem(
          desenho ? styles.desenho : styles.imagem,
          retrato ? { aspectRatio: retrato.quadro } : undefined,
        )
      )}
      <figcaption className={styles.credito}>
        <a href={foto.pagina} target="_blank" rel="noopener noreferrer">
          {desenho ? t.imagem : t.foto}
          {credito ? `: ${credito}` : ''}
          <span className="apenas-leitor">{t.novaAba}</span>
        </a>
      </figcaption>
    </figure>
  );
}
