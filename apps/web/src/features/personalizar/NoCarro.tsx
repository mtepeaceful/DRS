import { type DecalquesDTO, MAXIMO_DE_DECALQUES } from '@drs/contracts';
import { type Dispatch, type KeyboardEvent, useState } from 'react';
import { useTextos } from '../../shared/i18n/idioma';
import { ArteDoItem } from './ArteDoItem';
import type { AcaoNoVisual } from './edicao';
import styles from './Personalizar.module.css';
import { TEXTOS } from './textos';

/** Os adesivos do carro, o de cima primeiro: tocar escolhe, arrastar muda a ordem. */
export function NoCarro({
  decalques,
  escolhida,
  nomeDe,
  despachar,
}: {
  decalques: DecalquesDTO;
  escolhida: number | null;
  nomeDe: (arte: string) => string;
  despachar: Dispatch<AcaoNoVisual>;
}) {
  const t = useTextos(TEXTOS);
  const { camadas, semOriginais } = decalques;
  const [arrastada, setArrastada] = useState<number | null>(null);
  const deCimaParaBaixo = camadas.map((camada, indice) => ({ camada, indice })).reverse();

  function aoTeclar(evento: KeyboardEvent, indice: number) {
    if (evento.key === 'Delete') {
      evento.preventDefault();
      despachar({ tipo: 'escolher', camada: indice });
      despachar({ tipo: 'apagar' });
    }
    if (!evento.altKey || (evento.key !== 'ArrowUp' && evento.key !== 'ArrowDown')) return;
    evento.preventDefault();
    despachar({ tipo: 'mover', de: indice, para: indice + (evento.key === 'ArrowUp' ? 1 : -1) });
  }

  return (
    <section className={styles.noCarro} aria-label={t.noCarro}>
      <div className={styles.camadas}>
        <h3>
          {t.noCarro} <em>{t.quantos(camadas.length, MAXIMO_DE_DECALQUES)}</em>
        </h3>
        {camadas.length === 0 && <p>{t.vazio}</p>}
        <ol title={camadas.length > 1 ? t.ordem : undefined}>
          {deCimaParaBaixo.map(({ camada, indice }) => (
            // As camadas não têm id: a posição e a arte dizem qual é.
            <li
              key={`${indice}-${camada.arte}`}
              draggable
              data-arrastada={arrastada === indice || undefined}
              onDragStart={(evento) => {
                evento.dataTransfer.effectAllowed = 'move';
                evento.dataTransfer.setData('text/plain', String(indice));
                setArrastada(indice);
              }}
              onDragEnd={() => setArrastada(null)}
              onDragOver={(evento) => {
                if (arrastada !== null) evento.preventDefault();
              }}
              onDrop={(evento) => {
                evento.preventDefault();
                if (arrastada !== null) {
                  despachar({ tipo: 'mover', de: arrastada, para: indice });
                }
                setArrastada(null);
              }}
            >
              <button
                type="button"
                aria-pressed={escolhida === indice}
                aria-label={t.camada(nomeDe(camada.arte), indice + 1)}
                onClick={() => despachar({ tipo: 'escolher', camada: indice })}
                onKeyDown={(evento) => aoTeclar(evento, indice)}
              >
                <i aria-hidden="true">≡</i>
                <span>
                  <ArteDoItem id={`decalque:${camada.arte}`} />
                </span>
                {nomeDe(camada.arte)}
              </button>
            </li>
          ))}
        </ol>
      </div>
      <label className={styles.chave}>
        {t.tirarMarcas}
        <input
          type="checkbox"
          role="switch"
          checked={semOriginais}
          onChange={(evento) => despachar({ tipo: 'carro-limpo', ligado: evento.target.checked })}
        />
      </label>
    </section>
  );
}
