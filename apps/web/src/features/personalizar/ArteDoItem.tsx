import { useEffect, useState } from 'react';
import { enderecoDaArte } from '../garagem/arte-dos-decalques';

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

  return classe === 'decalque' ? (
    <DesenhoDoAdesivo arte={nome} className={classeDoAdesivo} />
  ) : (
    <img
      src={classe === 'acabamento' ? `/itens/acabamento-${nome}.webp` : `/itens/${nome}.webp`}
      alt=""
      loading="lazy"
      decoding="async"
      className={className}
    />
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
    <img src={endereco.url} alt="" decoding="async" className={className} />
  ) : null;
}
