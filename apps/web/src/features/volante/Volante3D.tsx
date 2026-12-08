import { useEffect, useRef, useState } from 'react';
import type { CenaDoVolante } from './cena';
import styles from './VolantePage.module.css';
import { useTextos } from '../../shared/i18n/idioma';
import { quandoO3dPuderComecar } from '../garagem/suporte';
import type { ModeloDoSite } from '../garagem/modelos';
import { ancorasDe, chaveDoPino } from './ancoras';
import { PONTOS, pontosNoIdioma } from './pontos';

const TEXTOS = {
  pt: {
    rotulo: 'Volante de F1 em 3D. Arraste para girar e escolha um número para ver a explicação.',
    costas: 'Ver as costas',
    frente: 'Ver a frente',
    ocultar: 'Ocultar números',
    mostrar: 'Mostrar números',
    carregando: 'Carregando o volante…',
    falhou: 'Não deu para carregar o volante.',
    tentar: 'Tentar de novo',
  },
  en: {
    rotulo: 'F1 steering wheel in 3D. Drag to rotate and pick a number to see what it does.',
    costas: 'See the back',
    frente: 'See the front',
    ocultar: 'Hide numbers',
    mostrar: 'Show numbers',
    carregando: 'Loading the wheel…',
    falhou: 'The wheel could not be loaded.',
    tentar: 'Try again',
  },
};

interface Props {
  modelo: ModeloDoSite;
  selecionado: string | null;
  aoSelecionar: (id: string) => void;
}

export function Volante3D({ modelo, selecionado, aoSelecionar }: Props) {
  const recipiente = useRef<HTMLDivElement>(null);
  const cena = useRef<CenaDoVolante | null>(null);
  const marcadores = useRef(new Map<string, HTMLButtonElement>());
  const modeloInicial = useRef(modelo);
  const selecionadoAtual = useRef(selecionado);
  const t = useTextos(TEXTOS);
  const [comNumeros, setComNumeros] = useState(true);
  const [costas, setCostas] = useState(false);
  // Borboletas, embreagem e engate ficam atrás: escolher um deles vira o volante.
  const [selecionadoAntes, setSelecionadoAntes] = useState(selecionado);
  if (selecionado !== selecionadoAntes) {
    setSelecionadoAntes(selecionado);
    const escolhido = PONTOS.find((ponto) => ponto.id === selecionado);
    if (escolhido) {
      setCostas(escolhido.ponto[2] > 0.3);
    }
  }
  const [estado, setEstado] = useState<'carregando' | 'pronto' | 'falhou'>('carregando');

  useEffect(() => {
    let cancelado = false;

    // Os números só andam quando o 3D desenha um quadro novo.
    function posicionar() {
      const atual = cena.current;
      if (!atual) {
        return;
      }
      const carregando = atual.carregando();
      for (const [chave, marcador] of marcadores.current) {
        const ponto = PONTOS.find((candidato) => candidato.id === chave.split('~')[0]);
        if (!ponto) {
          continue;
        }
        const { x, y, visivel } = atual.projetar(chave, ponto.ponto);
        marcador.style.transform = `translate(${x}px, ${y}px)`;
        // O número vai para o lado de fora do volante.
        const lado = x < (recipiente.current?.clientWidth ?? 0) / 2 ? '-1' : '1';
        if (marcador.dataset.lado !== lado) {
          marcador.dataset.lado = lado;
          marcador.style.setProperty('--lado', lado);
        }
        marcador.hidden = carregando || !visivel;
      }
    }

    void quandoO3dPuderComecar()
      .then(() => import('./cena'))
      .then(({ montarVolante }) => {
        if (cancelado || !recipiente.current) {
          return;
        }
        cena.current = montarVolante(recipiente.current, modeloInicial.current, {
          aoDesenhar: posicionar,
          aoMudarDeEstado: setEstado,
          pontos: PONTOS,
        });
        // Uma parte pedida pelo link (?parte=) já abre em foco.
        const pedido = PONTOS.find((ponto) => ponto.id === selecionadoAtual.current);
        if (pedido) {
          cena.current.focar(pedido.id, pedido.ponto);
        }
        posicionar();
      });

    return () => {
      cancelado = true;
      cena.current?.destruir();
      cena.current = null;
    };
  }, []);

  useEffect(() => {
    if (modelo !== modeloInicial.current || cena.current) {
      cena.current?.trocar(modelo);
    }
  }, [modelo]);

  useEffect(() => {
    cena.current?.virar(costas);
  }, [costas]);

  useEffect(() => {
    selecionadoAtual.current = selecionado;
    const ponto = PONTOS.find((candidato) => candidato.id === selecionado);
    cena.current?.focar(ponto?.id ?? null, ponto?.ponto);
  }, [selecionado]);

  return (
    <div className={styles.palco}>
      <div ref={recipiente} className={styles.cena} role="img" aria-label={t.rotulo} />
      <div className={styles.botoes}>
        <button
          type="button"
          className={styles.alternar}
          aria-pressed={costas}
          onClick={() => setCostas((atual) => !atual)}
        >
          {costas ? t.frente : t.costas}
        </button>
        <button
          type="button"
          className={styles.alternar}
          aria-pressed={!comNumeros}
          onClick={() => setComNumeros((atual) => !atual)}
        >
          {comNumeros ? t.ocultar : t.mostrar}
        </button>
      </div>
      {estado !== 'pronto' && (
        <div className={styles.aviso} role="status">
          {estado === 'carregando' ? (
            t.carregando
          ) : (
            <>
              {t.falhou}{' '}
              <button
                type="button"
                className={styles.alternar}
                onClick={() => cena.current?.trocar(modelo)}
              >
                {t.tentar}
              </button>
            </>
          )}
        </div>
      )}
      <div className={styles.marcadores} hidden={!comNumeros}>
        {pontosNoIdioma(modelo).flatMap((ponto, indice) =>
          // Um botão que aparece mais de uma vez ganha um pino em cada lugar.
          Array.from({ length: Math.max(1, ancorasDe(modelo, ponto.id).length) }, (_, vez) => {
            const chave = chaveDoPino(ponto.id, vez);
            return (
              <button
                key={chave}
                ref={(elemento) => {
                  if (elemento) {
                    marcadores.current.set(chave, elemento);
                  } else {
                    marcadores.current.delete(chave);
                  }
                }}
                type="button"
                hidden
                className={ponto.id === selecionado ? styles.marcadorAtivo : styles.marcador}
                aria-label={ponto.nome}
                aria-pressed={ponto.id === selecionado}
                onClick={() => aoSelecionar(ponto.id)}
              >
                <span className={styles.pino} />
                <span className={styles.traco} />
                <span className={styles.etiqueta}>
                  {indice + 1}
                  {vez === 0 && <span className={styles.etiquetaNome}>{ponto.nome}</span>}
                </span>
              </button>
            );
          }),
        )}
      </div>
    </div>
  );
}
