import { useEffect, useState } from 'react';
import { enderecoDoLado } from './arquivos';
import type { ModeloDoSite } from './modelos';
import { temWebgl } from './suporte';

/**
 * O endereço da foto de lado do carro. Com pintura ou adesivos, começa pela foto
 * pronta da equipe e troca pela foto tirada no navegador com a pintura (o
 * three.js só desce quando há pintura para fotografar).
 */
export function useFotoDoLado(
  modelo: ModeloDoSite,
  tinta: string | null,
  adesivos: string | null = null,
  kit: string | null = null,
  capacete: string | null = null,
) {
  const pronta = enderecoDoLado(modelo);
  const [pintada, setPintada] = useState<{ chave: string; foto: string } | null>(null);
  const chave = `${modelo}:${tinta ?? ''}:${adesivos ?? ''}:${kit ?? ''}:${capacete ?? ''}`;

  useEffect(() => {
    if (!(tinta || adesivos || kit || capacete) || !temWebgl()) {
      return;
    }

    let cancelado = false;
    void import('./fotografo')
      .then(({ fotoComTinta }) => fotoComTinta(modelo, tinta, adesivos, kit, capacete))
      .then((foto) => {
        if (!cancelado && foto) {
          setPintada({ chave, foto });
        }
      });

    return () => {
      cancelado = true;
    };
  }, [modelo, tinta, adesivos, kit, capacete, chave]);

  return pintada?.chave === chave ? pintada.foto : pronta;
}
