import { useEffect, useRef, useState } from 'react';
import type { CenaDoVolante } from './cena';
import styles from './VolantePage.module.css';
import { useTextos } from '../../shared/i18n/idioma';
import { quandoO3dPuderComecar } from '../garagem/suporte';
import type { ModeloDaEquipe } from '../garagem/modelos';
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

interface Pino {
  marcador: HTMLElement;
  x: number;
  y: number;
}

/** Distância mínima entre dois números (o diâmetro da etiqueta e uma folga). */
const ENTRE_ETIQUETAS = 30;
/** Distância mínima entre um número e o pino de outro botão. */
const LONGE_DOS_PINOS = 18;
/** Onde o número nasce: para fora do volante e um pouco para cima. */
const AFASTAMENTO = { x: 34, y: -24 };

/**
 * Põe cada número ao lado do seu botão, para o lado de fora do volante, e
 * afasta os que encostam uns nos outros (ou que caem em cima do pino de outro
 * botão). O traço liga o número ao pino, então não há dúvida de qual botão é.
 */
function espalharEtiquetas(pinos: Pino[], largura: number, altura: number) {
  const etiquetas = pinos.map(({ x, y }) => {
    const lado = x < largura / 2 ? -1 : 1;
    return { lado, x: x + lado * AFASTAMENTO.x, y: y + AFASTAMENTO.y };
  });

  for (let volta = 0; volta < 40; volta += 1) {
    let mexeu = false;
    for (let i = 0; i < etiquetas.length; i += 1) {
      const a = etiquetas[i];
      if (!a) continue;
      for (let j = i + 1; j < etiquetas.length; j += 1) {
        const b = etiquetas[j];
        if (!b) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const distancia = Math.hypot(dx, dy);
        if (distancia < ENTRE_ETIQUETAS) {
          // Afasta mais na vertical: os números formam colunas dos dois lados.
          const falta = (ENTRE_ETIQUETAS - distancia) / 2 + 0.5;
          const ny = distancia > 0.01 ? dy / distancia : 1;
          const nx = distancia > 0.01 ? dx / distancia : 0;
          a.x -= nx * falta * 0.4;
          b.x += nx * falta * 0.4;
          a.y -= (ny >= 0 ? 1 : -1) * falta;
          b.y += (ny >= 0 ? 1 : -1) * falta;
          mexeu = true;
        }
      }
      for (const [k, pino] of pinos.entries()) {
        if (k === i) continue;
        const dx = a.x - pino.x;
        const dy = a.y - pino.y;
        const distancia = Math.hypot(dx, dy);
        if (distancia < LONGE_DOS_PINOS) {
          const falta = LONGE_DOS_PINOS - distancia + 0.5;
          a.x += (distancia > 0.01 ? dx / distancia : a.lado) * falta;
          a.y += (distancia > 0.01 ? dy / distancia : -1) * falta;
          mexeu = true;
        }
      }
      a.x = Math.min(Math.max(a.x, 16), largura - 16);
      a.y = Math.min(Math.max(a.y, 16), altura - 16);
    }
    if (!mexeu) break;
  }

  pinos.forEach(({ marcador, x, y }, i) => {
    const etiqueta = etiquetas[i];
    if (!etiqueta) return;
    const dx = etiqueta.x - x;
    const dy = etiqueta.y - y;
    marcador.dataset.lado = String(etiqueta.lado);
    marcador.style.setProperty('--dx', `${dx.toFixed(1)}px`);
    marcador.style.setProperty('--dy', `${dy.toFixed(1)}px`);
    // O traço vai do pino até a borda da etiqueta (raio de 13 px).
    marcador.style.setProperty(
      '--comprimento',
      `${Math.max(Math.hypot(dx, dy) - 13, 0).toFixed(1)}px`,
    );
    marcador.style.setProperty('--angulo', `${Math.atan2(dy, dx).toFixed(3)}rad`);
  });
}

interface Props {
  modelo: ModeloDaEquipe;
  selecionado: string | null;
  aoSelecionar: (id: string) => void;
}

export function Volante3D({ modelo, selecionado, aoSelecionar }: Props) {
  const recipiente = useRef<HTMLDivElement>(null);
  const cena = useRef<CenaDoVolante | null>(null);
  const marcadores = useRef(new Map<string, HTMLElement>());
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
      const largura = recipiente.current?.clientWidth ?? 0;
      const altura = recipiente.current?.clientHeight ?? 0;
      const pinos: Pino[] = [];
      for (const [chave, marcador] of marcadores.current) {
        const ponto = PONTOS.find((candidato) => candidato.id === chave.split('~')[0]);
        if (!ponto) {
          continue;
        }
        const { x, y, visivel } = atual.projetar(chave, ponto.ponto);
        marcador.style.transform = `translate(${x}px, ${y}px)`;
        marcador.hidden = carregando || !visivel;
        if (!marcador.hidden && marcador.dataset.numero !== undefined) {
          pinos.push({ marcador, x, y });
        }
      }
      espalharEtiquetas(pinos, largura, altura);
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
          // Um botão que aparece mais de uma vez (os ajustes por curva, o +1 e
          // o +10) tem um número só; os outros lugares dele são pinos sem
          // número, que só aparecem quando ele é o escolhido.
          Array.from({ length: Math.max(1, ancorasDe(modelo, ponto.id).length) }, (_, vez) => {
            const chave = chaveDoPino(ponto.id, vez);
            const ativo = ponto.id === selecionado;
            if (vez > 0) {
              return (
                <span
                  key={chave}
                  ref={(elemento) => {
                    if (elemento) {
                      marcadores.current.set(chave, elemento);
                    } else {
                      marcadores.current.delete(chave);
                    }
                  }}
                  hidden
                  className={ativo ? styles.pinoExtraAtivo : styles.pinoExtra}
                  aria-hidden="true"
                >
                  <span className={styles.pino} />
                </span>
              );
            }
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
                data-numero={indice + 1}
                className={ativo ? styles.marcadorAtivo : styles.marcador}
                aria-label={ponto.nome}
                aria-pressed={ativo}
                onClick={() => aoSelecionar(ponto.id)}
              >
                <span className={styles.pino} />
                <span className={styles.traco} />
                <span className={styles.etiqueta}>
                  {indice + 1}
                  <span className={styles.etiquetaNome}>{ponto.nome}</span>
                </span>
              </button>
            );
          }),
        )}
      </div>
    </div>
  );
}
