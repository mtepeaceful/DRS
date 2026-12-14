import { type ReactNode, useEffect, useRef } from 'react';
import type { Garagem, Pintura } from '../garagem/cena';
import styles from './MontagemPage.module.css';
import { quandoO3dPuderComecar } from '../garagem/suporte';
import { adiantarCarroDoPalco, lerCarro, useFotoNoPalco } from '../garagem/adiantar';

interface Props {
  pintura: Pintura;
  girando: boolean;
  descricao: string;
  /** Câmera no cockpit, perto do volante. */
  pertoDoVolante?: boolean;
  /** Chamada quando o aparelho não aguenta o carro girando sozinho. */
  aoFicarParado?: () => void;
  /** Recebe o palco 3D quando ele fica pronto (e null quando sai). */
  aoMontar?: (garagem: Garagem | null) => void;
  /** O palco ocupa a tela inteira (modo foto), com este fundo. */
  telaCheia?: 'estudio' | 'claro' | 'transparente' | null;
  /** Classe a mais no palco (outro tamanho, fora da garagem). */
  className?: string | undefined;
  /**
   * O que vai por cima do carro, dentro do palco: as etiquetas da vista
   * explodida, só visuais (o palco é uma imagem para o leitor de tela).
   */
  children?: ReactNode;
}

export function Montagem3D({
  pintura,
  girando,
  descricao,
  pertoDoVolante = false,
  aoFicarParado,
  aoMontar,
  telaCheia = null,
  className,
  children,
}: Props) {
  const foto = useFotoNoPalco(pintura.modelo);
  const recipiente = useRef<HTMLDivElement>(null);
  const garagem = useRef<Garagem | null>(null);
  const atual = useRef({ pintura, girando, pertoDoVolante, aoFicarParado, aoMontar });

  useEffect(() => {
    atual.current = { pintura, girando, pertoDoVolante, aoFicarParado, aoMontar };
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
          aoPararDeGirar: () => atual.current.aoFicarParado?.(),
        });

        garagem.current.aproximarDoVolante(atual.current.pertoDoVolante);
        atual.current.aoMontar?.(garagem.current);

        if (garagem.current.leve) {
          atual.current.aoFicarParado?.();
        }
      });

    return () => {
      cancelado = true;
      atual.current.aoMontar?.(null);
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

  useEffect(() => {
    garagem.current?.aproximarDoVolante(pertoDoVolante);
  }, [pertoDoVolante]);

  return (
    <div
      ref={recipiente}
      className={[styles.palco, telaCheia ? styles.palcoNaTelaCheia : null, className]
        .filter(Boolean)
        .join(' ')}
      data-fundo={telaCheia ?? undefined}
      data-foto-do-carro=""
      style={foto}
      role="img"
      aria-label={descricao}
    >
      {children}
    </div>
  );
}
