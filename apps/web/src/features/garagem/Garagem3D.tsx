import { useEffect, useRef } from 'react';
import type { Garagem, Pintura } from './cena';
import styles from './GaragemPage.module.css';
import { idiomaAtual } from '../../shared/i18n/idioma';
import { quandoO3dPuderComecar } from './suporte';
import { adiantarCarroDoPalco, lerCarro, useFotoNoPalco } from './adiantar';
import { AvisoDaFoto, EscolhaDaQualidade } from './ProtecaoDo3d';
import { fotoFixa, useProtecaoDo3d } from './protecao-do-3d';

interface Props extends Pintura {
  numero: number;
  asaAberta: boolean;
  girando: boolean;
  /** Chamada quando o aparelho não aguenta o carro girando sozinho. */
  aoFicarParado?: () => void;
}

export function Garagem3D({ numero, modelo, asaAberta, girando, aoFicarParado }: Props) {
  const foto = useFotoNoPalco(modelo);
  const protecao = useProtecaoDo3d();
  const { soFoto, versao, aoPerderAPlaca } = protecao;
  const recipiente = useRef<HTMLDivElement>(null);
  const garagem = useRef<Garagem | null>(null);
  const estado = useRef({ asaAberta, girando, aoFicarParado });

  useEffect(() => {
    estado.current = { asaAberta, girando, aoFicarParado };
  });

  useEffect(() => {
    if (soFoto) {
      return;
    }
    let cancelado = false;
    // O carro desce junto com o motor 3D, e não depois dele.
    adiantarCarroDoPalco(modelo);

    void quandoO3dPuderComecar()
      .then(() => {
        lerCarro(modelo);
        return import('./cena');
      })
      .then(({ montarGaragem }) => {
        if (cancelado || !recipiente.current) {
          return;
        }

        garagem.current = montarGaragem(
          recipiente.current,
          { modelo },
          {
            girando: estado.current.girando,
            aoPararDeGirar: () => estado.current.aoFicarParado?.(),
            aoPerderAPlaca,
          },
        );
        garagem.current.abrirAsa(estado.current.asaAberta);

        if (garagem.current.leve) {
          estado.current.aoFicarParado?.();
        }
      });

    return () => {
      cancelado = true;
      garagem.current?.destruir();
      garagem.current = null;
    };
    // aoPerderAPlaca só muda o estado; não remonta o palco.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modelo, soFoto, versao]);

  useEffect(() => {
    garagem.current?.abrirAsa(asaAberta);
  }, [asaAberta]);

  useEffect(() => {
    garagem.current?.girar(girando);
  }, [girando]);

  return (
    <div
      ref={recipiente}
      className={styles.palco}
      data-foto-do-carro=""
      data-so-foto={soFoto || undefined}
      style={soFoto ? fotoFixa(modelo) : foto}
      // Grupo, e não imagem: dentro dele fica a escolha da qualidade.
      role="group"
      aria-label={
        idiomaAtual() === 'en'
          ? `Car number ${numero} in 3D. Drag to rotate, double-click a part to get close.`
          : `Carro número ${numero} em 3D. Arraste para girar e dê dois cliques numa peça para chegar perto.`
      }
    >
      {soFoto ? <AvisoDaFoto protecao={protecao} /> : <EscolhaDaQualidade protecao={protecao} />}
    </div>
  );
}
