import { useEffect, useRef, useState } from 'react';
import type { Garagem } from '../garagem/cena';
import styles from './CarroExplicadoPage.module.css';
import { useTextos } from '../../shared/i18n/idioma';
import { PECAS, pecasNoIdioma } from './pecas';
import { quandoO3dPuderComecar } from '../garagem/suporte';
import { adiantarCarroDoPalco, lerCarro, useFotoNoPalco } from '../garagem/adiantar';

const TEXTOS = {
  pt: {
    rotulo: 'Carro de F1 em 3D. Arraste para girar e escolha uma peça para ver a explicação.',
    ocultar: 'Ocultar números',
    mostrar: 'Mostrar números',
  },
  en: {
    rotulo: 'F1 car in 3D. Drag to rotate and pick a part to see what it does.',
    ocultar: 'Hide numbers',
    mostrar: 'Show numbers',
  },
};

// O carro do explicador é o SF-26 da Ferrari baixado do Sketchfab. Até ele
// chegar, o palco mostra o aviso de carregamento.
const PINTURA = { modelo: 'sf26' as const };

interface Props {
  selecionada: string | null;
  aoSelecionar: (id: string) => void;
}

export function Carro3DExplicado({ selecionada, aoSelecionar }: Props) {
  const foto = useFotoNoPalco(PINTURA.modelo);
  const recipiente = useRef<HTMLDivElement>(null);
  const garagem = useRef<Garagem | null>(null);
  const marcadores = useRef(new Map<string, HTMLButtonElement>());
  const t = useTextos(TEXTOS);
  // Os números podem sair da frente para ver só o carro; a lista ao lado continua.
  const [comNumeros, setComNumeros] = useState(true);

  useEffect(() => {
    let cancelado = false;

    // Os marcadores andam junto com o carro: só são reposicionados quando o
    // 3D desenha um quadro novo, e não a cada quadro da tela.
    function posicionar() {
      const atual = garagem.current;

      if (atual) {
        // Sem carro no palco (ainda carregando), os números ficam escondidos.
        const carregando = atual.carregando();
        for (const peca of PECAS) {
          const marcador = marcadores.current.get(peca.id);
          const { x, y, visivel } = atual.projetar(peca.ponto);

          if (marcador) {
            marcador.style.transform = `translate(${x}px, ${y}px)`;
            marcador.hidden = carregando || !visivel;
          }
        }
      }
    }

    // O carro desce junto com o motor 3D, e não depois dele.
    adiantarCarroDoPalco(PINTURA.modelo);

    void quandoO3dPuderComecar()
      .then(() => {
        lerCarro(PINTURA.modelo);
        return import('../garagem/cena');
      })
      .then(({ montarGaragem }) => {
        if (cancelado || !recipiente.current) {
          return;
        }

        garagem.current = montarGaragem(recipiente.current, PINTURA, {
          girando: false,
          aoDesenhar: posicionar,
        });
        // O primeiro quadro sai antes de a garagem ficar guardada aqui.
        posicionar();
      });

    return () => {
      cancelado = true;
      garagem.current?.destruir();
      garagem.current = null;
    };
  }, []);

  useEffect(() => {
    const peca = PECAS.find((candidata) => candidata.id === selecionada);
    garagem.current?.focar(peca?.ponto ?? null);
    garagem.current?.abrirAsa(selecionada === 'asa-traseira');
  }, [selecionada]);

  return (
    <div className={styles.palco}>
      <div
        ref={recipiente}
        className={styles.cena}
        data-foto-do-carro=""
        style={foto}
        role="img"
        aria-label={t.rotulo}
      />
      <button
        type="button"
        className={styles.alternarNumeros}
        aria-pressed={!comNumeros}
        onClick={() => setComNumeros((atual) => !atual)}
      >
        {comNumeros ? t.ocultar : t.mostrar}
      </button>
      <div className={styles.marcadores} hidden={!comNumeros}>
        {pecasNoIdioma().map((peca, indice) => (
          <button
            key={peca.id}
            ref={(elemento) => {
              if (elemento) {
                marcadores.current.set(peca.id, elemento);
              } else {
                marcadores.current.delete(peca.id);
              }
            }}
            type="button"
            className={peca.id === selecionada ? styles.marcadorAtivo : styles.marcador}
            aria-label={peca.nome}
            aria-pressed={peca.id === selecionada}
            onClick={() => aoSelecionar(peca.id)}
          >
            {indice + 1}
          </button>
        ))}
      </div>
    </div>
  );
}
