import { useEffect, useRef } from 'react';
import type { Garagem, Pintura } from '../garagem/cena';
import styles from './MontagemPage.module.css';
import { quandoO3dPuderComecar } from '../garagem/suporte';
import { adiantarCarroDoPalco, lerCarro, useFotoNoPalco } from '../garagem/adiantar';

interface Props {
  pintura: Pintura;
  girando: boolean;
  descricao: string;
  /** Chamada quando o aparelho não aguenta o carro girando sozinho. */
  aoFicarParado?: () => void;
}

export function Montagem3D({ pintura, girando, descricao, aoFicarParado }: Props) {
  const foto = useFotoNoPalco(pintura.modelo);
  const recipiente = useRef<HTMLDivElement>(null);
  const garagem = useRef<Garagem | null>(null);
  const atual = useRef({ pintura, girando, aoFicarParado });

  useEffect(() => {
    atual.current = { pintura, girando, aoFicarParado };
  });

  useEffect(() => {
    let cancelado = false;
    // O carro desce junto com o motor 3D, e não depois dele.
    adiantarCarroDoPalco(atual.current.pintura.modelo);

    void quandoO3dPuderComecar()
      .then(() => {
        lerCarro(atual.current.pintura.modelo);
        return import('../garagem/cena');
      })
      .then(({ montarGaragem }) => {
        if (cancelado || !recipiente.current) {
          return;
        }

        garagem.current = montarGaragem(recipiente.current, atual.current.pintura, {
          girando: atual.current.girando,
        });

        if (garagem.current.leve) {
          atual.current.aoFicarParado?.();
        }
      });

    return () => {
      cancelado = true;
      garagem.current?.destruir();
      garagem.current = null;
    };
  }, []);

  useEffect(() => {
    garagem.current?.pintar(pintura);
  }, [pintura]);

  useEffect(() => {
    garagem.current?.girar(girando);
  }, [girando]);

  return (
    <div
      ref={recipiente}
      className={styles.palco}
      data-foto-do-carro=""
      style={foto}
      role="img"
      aria-label={descricao}
    />
  );
}
