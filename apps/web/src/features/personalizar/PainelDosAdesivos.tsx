import type { DecalqueDTO } from '@drs/contracts';
import type { Dispatch } from 'react';
import { useIdioma, useTextos } from '../../shared/i18n/idioma';
import { Cores } from './Cores';
import type { AcaoNoVisual } from './edicao';
import { CartaDoItem, FilaDeItens } from './FilaDeItens';
import { limitarGiro } from './gestos';
import type { ItemNaTela } from './itens';
import styles from './Personalizar.module.css';
import { NOMES_DOS_BRILHOS, TEXTOS } from './textos';

const CORES_DO_ADESIVO = ['#ffffff', '#111114', '#ff2a14', '#e8b84a', '#1d6bff'] as const;
const NUMERO = /^numero-(\d+)$/;

interface Props {
  camada: DecalqueDTO | undefined;
  adesivos: readonly ItemNaTela[];
  brilhos: readonly ItemNaTela[];
  aoColar: (arte: string) => void;
  despachar: Dispatch<AcaoNoVisual>;
}

/** Os adesivos para colar e, com um escolhido, a cor, o brilho e os lados dele. */
export function PainelDosAdesivos({ camada, adesivos, brilhos, aoColar, despachar }: Props) {
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();
  const numero = camada && NUMERO.exec(camada.arte)?.[1];
  const itemDoNumero: ItemNaTela = {
    id: `decalque:${numero ? camada.arte : 'numero-1'}`,
    chave: 'numero',
    nome: t.numero,
    raridade: 'comum',
    gratis: true,
    tem: true,
    vip: false,
  };

  function mexer(mudanca: Partial<DecalqueDTO>, gesto?: string) {
    despachar({ tipo: 'mexer', mudanca, ...(gesto ? { gesto } : {}) });
  }

  return (
    <>
      <div className={styles.ajustes}>
        {camada ? (
          <>
            {numero && (
              <label className={styles.numero}>
                <b>{t.numero}</b>
                <input
                  inputMode="numeric"
                  maxLength={2}
                  // Trocar de adesivo recomeça o campo; digitar, não.
                  key={camada.ponto.join()}
                  defaultValue={numero}
                  onFocus={(evento) => evento.target.select()}
                  onChange={(evento) => {
                    const novo = evento.target.value.replace(/\D/g, '');
                    evento.target.value = novo;
                    if (novo) mexer({ arte: `numero-${Number(novo)}` }, 'numero');
                  }}
                />
              </label>
            )}
            <div className={styles.cores}>
              <Cores
                rotulo={t.cor}
                outra={t.outraCor}
                cores={CORES_DO_ADESIVO}
                cor={camada.cor}
                aoEscolher={(cor, arrastando) =>
                  mexer({ cor }, arrastando ? 'cor-do-adesivo' : undefined)
                }
              />
              <button
                type="button"
                className={styles.chip}
                aria-pressed={camada.cor === null}
                onClick={() => mexer({ cor: null })}
              >
                {t.original}
              </button>
            </div>
            <i className={styles.risco} />
            <div className={styles.cores} role="group" aria-label={t.brilho}>
              <b>{t.brilho}</b>
              <button
                type="button"
                className={styles.chip}
                aria-pressed={camada.acabamento === null}
                onClick={() => mexer({ acabamento: null })}
              >
                {t.igualAoCarro}
              </button>
              {brilhos
                .filter(({ chave }) => chave !== 'padrao' && chave !== 'acetinado')
                .map((item) => {
                  const nome = item.chave as NonNullable<DecalqueDTO['acabamento']>;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={styles.chip}
                      aria-pressed={camada.acabamento === nome}
                      onClick={() => mexer({ acabamento: nome })}
                    >
                      {!item.tem && '🔒 '}
                      {NOMES_DOS_BRILHOS[idioma][nome]}
                    </button>
                  );
                })}
            </div>
            <i className={styles.risco} />
            <div className={styles.cores} role="group" aria-label={t.girar}>
              <b>{t.girar}</b>
              <button
                type="button"
                className={styles.chip}
                aria-label={t.girarMenos}
                onClick={() => mexer({ giro: limitarGiro(camada.giro + 15) })}
              >
                ↺
              </button>
              <input
                type="range"
                className={styles.giro}
                min={-180}
                max={180}
                step={1}
                value={camada.giro}
                aria-label={t.girarPara(camada.giro)}
                onChange={(evento) => mexer({ giro: Number(evento.target.value) }, 'giro')}
              />
              <button
                type="button"
                className={styles.chip}
                aria-label={t.girarMais}
                onClick={() => mexer({ giro: limitarGiro(camada.giro - 15) })}
              >
                ↻
              </button>
              <button type="button" className={styles.chip} onClick={() => mexer({ giro: 0 })}>
                {camada.giro}°
              </button>
            </div>
            <i className={styles.risco} />
            <button
              type="button"
              className={styles.chip}
              aria-pressed={camada.espelhado}
              onClick={() => mexer({ espelhado: !camada.espelhado })}
            >
              {t.doisLados}
            </button>
          </>
        ) : (
          <p>{t.escolha}</p>
        )}
      </div>

      <FilaDeItens rotulo={t.adesivos}>
        <CartaDoItem
          item={itemDoNumero}
          ativa={Boolean(numero)}
          aoTocar={() => aoColar(numero ? (camada?.arte ?? 'numero-1') : 'numero-1')}
        />
        {adesivos.map((item) => (
          <CartaDoItem
            key={item.id}
            item={item}
            ativa={camada?.arte === item.chave}
            aoTocar={() => aoColar(item.chave)}
          />
        ))}
      </FilaDeItens>
    </>
  );
}
