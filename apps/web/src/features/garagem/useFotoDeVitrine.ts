import { useEffect, useState, type RefObject } from 'react';
import { enderecoDoLado } from './arquivos';
import type { ModeloDoSite } from './modelos';
import { nivelDo3d } from './nivel-do-3d';
import { temWebgl } from './suporte';

/** Dá para fotografar no estúdio? Aparelho fraco fica com a foto de lado, que é leve. */
export function temVitrine() {
  return temWebgl() && typeof IntersectionObserver !== 'undefined' && nivelDo3d() !== 'leve';
}

/**
 * A foto do carro como no palco 3D, tirada quando o cartão chega perto da tela.
 * Enquanto não chega, fica a foto pronta da equipe.
 */
export function useFotoDeVitrine(
  alvo: RefObject<Element | null>,
  modelo: ModeloDoSite,
  tinta: string | null,
  adesivos: string | null = null,
  kit: string | null = null,
) {
  const [tirada, setTirada] = useState<{ chave: string; foto: string } | null>(null);
  const chave = `${modelo}:${tinta ?? ''}:${adesivos ?? ''}:${kit ?? ''}`;

  useEffect(() => {
    const cartao = alvo.current;
    if (!cartao) return;
    let cancelado = false;
    const vigia = new IntersectionObserver(
      (entradas) => {
        if (!entradas.some((entrada) => entrada.isIntersecting)) return;
        vigia.disconnect();
        void import('./fotografo')
          .then(({ fotoDeVitrine }) => fotoDeVitrine(modelo, tinta, adesivos, kit))
          .then((foto) => {
            if (!cancelado && foto) setTirada({ chave, foto });
          });
      },
      { rootMargin: '300px' },
    );
    vigia.observe(cartao);
    return () => {
      cancelado = true;
      vigia.disconnect();
    };
  }, [alvo, modelo, tinta, adesivos, kit, chave]);

  const pronta = tirada?.chave === chave;
  return { foto: pronta ? tirada.foto : enderecoDoLado(modelo), pronta };
}
