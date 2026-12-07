import { useEffect, useRef, useState } from 'react';
import type { CenaDoVolante } from './cena';
import styles from './VolantePage.module.css';
import { useTextos } from '../../shared/i18n/idioma';
import { quandoO3dPuderComecar } from '../garagem/suporte';
import type { ModeloDoSite } from '../garagem/modelos';
import { PONTOS, pontosNoIdioma } from './pontos';

const TEXTOS = {
  pt: {
    rotulo: 'Volante de F1 em 3D. Arraste para girar e escolha um número para ver a explicação.',
    explodir: 'Desmontar',
    montar: 'Montar',
    ocultar: 'Ocultar números',
    mostrar: 'Mostrar números',
    carregando: 'Carregando o volante…',
    falhou: 'Não deu para carregar o volante.',
    tentar: 'Tentar de novo',
  },
  en: {
    rotulo: 'F1 steering wheel in 3D. Drag to rotate and pick a number to see what it does.',
    explodir: 'Take apart',
    montar: 'Put together',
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
  const [explodido, setExplodido] = useState(false);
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
      for (const ponto of PONTOS) {
        const marcador = marcadores.current.get(ponto.id);
        const { x, y, visivel } = atual.projetar(ponto.ponto);
        if (marcador) {
          marcador.style.transform = `translate(${x}px, ${y}px)`;
          marcador.hidden = carregando || !visivel;
        }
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
        });
        // Uma parte pedida pelo link (?parte=) já abre em foco.
        const pedido = PONTOS.find((ponto) => ponto.id === selecionadoAtual.current);
        if (pedido) {
          cena.current.focar(pedido.ponto);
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
    cena.current?.explodir(explodido);
  }, [explodido]);

  useEffect(() => {
    selecionadoAtual.current = selecionado;
    const ponto = PONTOS.find((candidato) => candidato.id === selecionado);
    cena.current?.focar(ponto?.ponto ?? null);
  }, [selecionado]);

  return (
    <div className={styles.palco}>
      <div ref={recipiente} className={styles.cena} role="img" aria-label={t.rotulo} />
      <div className={styles.botoes}>
        <button
          type="button"
          className={styles.alternar}
          aria-pressed={explodido}
          onClick={() => setExplodido((atual) => !atual)}
        >
          {explodido ? t.montar : t.explodir}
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
        {pontosNoIdioma().map((ponto, indice) => (
          <button
            key={ponto.id}
            ref={(elemento) => {
              if (elemento) {
                marcadores.current.set(ponto.id, elemento);
              } else {
                marcadores.current.delete(ponto.id);
              }
            }}
            type="button"
            hidden
            className={ponto.id === selecionado ? styles.marcadorAtivo : styles.marcador}
            aria-label={ponto.nome}
            aria-pressed={ponto.id === selecionado}
            onClick={() => aoSelecionar(ponto.id)}
          >
            {indice + 1}
          </button>
        ))}
      </div>
    </div>
  );
}
