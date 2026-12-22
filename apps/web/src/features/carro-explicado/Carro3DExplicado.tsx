import { useEffect, useRef, useState } from 'react';
import type { Garagem, Ponto } from '../garagem/cena';
import styles from './CarroExplicadoPage.module.css';
import { useTextos } from '../../shared/i18n/idioma';
import { pecasNoIdioma } from './pecas';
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

export interface MarcadorNoCarro {
  id: string;
  nome: string;
  ponto: Ponto;
  numero: number;
  /** Fora do filtro escolhido: fica no lugar, mais fraco. */
  apagado?: boolean;
}

/** Um arco entre dois marcadores, por onde o dado anda. */
export interface ArcoNoCarro {
  de: string;
  para: string;
  cor: string;
  apagado?: boolean;
}

interface Props {
  selecionada: string | null;
  aoSelecionar: (id: string) => void;
  /** Sem marcadores próprios, valem as peças do carro. */
  marcadores?: MarcadorNoCarro[];
  arcos?: ArcoNoCarro[];
}

const SEM_ARCOS: ArcoNoCarro[] = [];

function pecasComoMarcadores(): MarcadorNoCarro[] {
  return pecasNoIdioma().map(({ id, nome, ponto }, indice) => ({
    id,
    nome,
    ponto,
    numero: indice + 1,
  }));
}

export function Carro3DExplicado({
  selecionada,
  aoSelecionar,
  marcadores: pedidos,
  arcos = SEM_ARCOS,
}: Props) {
  const pontos = pedidos ?? pecasComoMarcadores();
  const foto = useFotoNoPalco(PINTURA.modelo);
  const recipiente = useRef<HTMLDivElement>(null);
  const garagem = useRef<Garagem | null>(null);
  const marcadores = useRef(new Map<string, HTMLButtonElement>());
  const tracos = useRef(new Map<string, SVGPathElement>());
  // O 3D chama o posicionar a cada quadro, sempre com os pontos da última tela.
  const naTela = useRef({ pontos, arcos });
  const reposicionar = useRef<() => void>(() => undefined);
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
        const lugares = new Map<string, { x: number; y: number; visivel: boolean }>();
        for (const peca of naTela.current.pontos) {
          const marcador = marcadores.current.get(peca.id);
          const lugar = atual.projetar(peca.ponto);
          const { x, y, visivel } = lugar;
          lugares.set(peca.id, lugar);

          if (marcador) {
            marcador.style.transform = `translate(${x}px, ${y}px)`;
            marcador.hidden = carregando || !visivel;
          }
        }
        for (const { de, para } of naTela.current.arcos) {
          const traco = tracos.current.get(`${de}-${para}`);
          const [a, b] = [lugares.get(de), lugares.get(para)];

          if (traco && a && b) {
            const altura = 70 + Math.hypot(b.x - a.x, b.y - a.y) * 0.4;
            traco.setAttribute(
              'd',
              carregando || !a.visivel || !b.visivel
                ? ''
                : `M${a.x} ${a.y}Q${(a.x + b.x) / 2} ${(a.y + b.y) / 2 - altura} ${b.x} ${b.y}`,
            );
          }
        }
      }
    }

    reposicionar.current = posicionar;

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
    naTela.current = { pontos, arcos };
    reposicionar.current();
  });

  useEffect(() => {
    const peca = naTela.current.pontos.find((candidata) => candidata.id === selecionada);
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
        {arcos.length > 0 && (
          <svg className={styles.arcos} aria-hidden="true">
            {arcos.map((arco) => (
              <path
                key={`${arco.de}-${arco.para}`}
                ref={(elemento) => {
                  if (elemento) {
                    tracos.current.set(`${arco.de}-${arco.para}`, elemento);
                  } else {
                    tracos.current.delete(`${arco.de}-${arco.para}`);
                  }
                }}
                stroke={arco.cor}
                data-apagado={arco.apagado || undefined}
              />
            ))}
          </svg>
        )}
        {pontos.map((peca) => (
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
            data-apagado={peca.apagado || undefined}
            aria-pressed={peca.id === selecionada}
            onClick={() => aoSelecionar(peca.id)}
          >
            {peca.numero}
          </button>
        ))}
      </div>
    </div>
  );
}
