import { useEffect, useRef } from 'react';
import { useTextos } from '../../shared/i18n/idioma';
import type { Garagem, PecaDoCarro } from '../garagem/cena';
import type { IdDoGrupo } from './catalogo';
import styles from './MontagemPage.module.css';

const TEXTOS = {
  pt: {
    titulo: 'Peças soltas',
    dica: 'Toque numa peça para ver as opções dela.',
    pecas: {
      asaDianteira: 'Asa dianteira',
      asaTraseira: 'Asa traseira',
      flap: 'Flap do DRS',
      roda: 'Rodas e pneus',
      volante: 'Volante',
      carroceria: 'Carroceria e pintura',
    },
  },
  en: {
    titulo: 'Loose parts',
    dica: 'Tap a part to see its options.',
    pecas: {
      asaDianteira: 'Front wing',
      asaTraseira: 'Rear wing',
      flap: 'DRS flap',
      roda: 'Wheels and tyres',
      volante: 'Steering wheel',
      carroceria: 'Bodywork and livery',
    },
  },
};

/** Cada peça solta leva à aba da garagem em que ela se troca. */
const ABA_DA_PECA: Record<PecaDoCarro, IdDoGrupo> = {
  asaDianteira: 'aerodinamica',
  asaTraseira: 'aerodinamica',
  flap: 'aerodinamica',
  roda: 'mecanica',
  volante: 'pintura',
  carroceria: 'pintura',
};

const PECAS = Object.keys(ABA_DA_PECA) as PecaDoCarro[];

interface Props {
  garagem: Garagem | null;
  aoEscolher: (aba: IdDoGrupo) => void;
}

/**
 * Etiquetas presas às peças do carro explodido. Andam junto com a câmera:
 * a posição de cada uma é refeita a cada quadro enquanto a vista está aberta.
 */
export function EtiquetasDasPecas({ garagem, aoEscolher }: Props) {
  const t = useTextos(TEXTOS);
  const etiquetas = useRef(new Map<PecaDoCarro, HTMLButtonElement>());

  useEffect(() => {
    if (!garagem) {
      return;
    }
    let quadro = 0;
    const seguir = () => {
      for (const peca of PECAS) {
        const etiqueta = etiquetas.current.get(peca);
        const ponto = garagem.ondeEsta(peca);
        if (!etiqueta) {
          continue;
        }
        etiqueta.style.visibility = ponto?.visivel ? 'visible' : 'hidden';
        if (ponto) {
          etiqueta.style.transform = `translate(${ponto.x}px, ${ponto.y}px)`;
        }
      }
      quadro = requestAnimationFrame(seguir);
    };
    seguir();
    return () => cancelAnimationFrame(quadro);
  }, [garagem]);

  return (
    <div className={styles.etiquetas} aria-hidden="true">
      {PECAS.map((peca) => (
        <button
          key={peca}
          ref={(elemento) => {
            if (elemento) {
              etiquetas.current.set(peca, elemento);
            } else {
              etiquetas.current.delete(peca);
            }
          }}
          type="button"
          tabIndex={-1}
          className={styles.etiqueta}
          style={{ visibility: 'hidden' }}
          onClick={() => aoEscolher(ABA_DA_PECA[peca])}
        >
          <span className={styles.pontoDaEtiqueta} />
          {t.pecas[peca]}
        </button>
      ))}
    </div>
  );
}

/** A mesma lista de peças, fora do palco: para teclado e leitor de tela. */
export function ListaDasPecas({ aoEscolher }: Pick<Props, 'aoEscolher'>) {
  const t = useTextos(TEXTOS);

  return (
    <div className={styles.listaDasPecas} role="group" aria-label={t.titulo}>
      <span className={styles.legenda}>{t.titulo}</span>
      {PECAS.map((peca) => (
        <button
          key={peca}
          type="button"
          className={styles.outraPintura}
          onClick={() => aoEscolher(ABA_DA_PECA[peca])}
        >
          {t.pecas[peca]}
        </button>
      ))}
      <p className={styles.descricao}>{t.dica}</p>
    </div>
  );
}
