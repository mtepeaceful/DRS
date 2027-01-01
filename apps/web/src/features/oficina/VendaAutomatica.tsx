import { type AutovendaDTO, RARIDADES_DA_AUTOVENDA } from '@drs/contracts';
import type { CSSProperties } from 'react';
import { useIdioma, useTextos } from '../../shared/i18n/idioma';
import { CORES_DAS_RARIDADES, NOMES_DAS_RARIDADES } from './cartas';
import styles from './Inventario.module.css';

const TEXTOS = {
  pt: {
    auto: 'Venda automática',
    autoDica: 'O que você marcar é vendido assim que sai do baú. Peça inédita sempre fica.',
    guardar: 'Guardar as repetidas das peças dos meus carros',
  },
  en: {
    auto: 'Auto-sell',
    autoDica:
      'What you tick is sold as soon as it leaves the crate. A first-time part always stays.',
    guardar: 'Keep spares of the parts on my cars',
  },
};

/** As raridades que se vendem sozinhas ao sair do baú. Desligada até a pessoa marcar alguma. */
export function VendaAutomatica({
  autovenda,
  ocupado,
  aoMudar,
}: {
  autovenda: AutovendaDTO;
  ocupado: boolean;
  aoMudar: (autovenda: AutovendaDTO) => void;
}) {
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();
  const { raridades, guardarDosCarros } = autovenda;

  return (
    <fieldset className={styles.auto} data-ligada={raridades.length > 0 || undefined}>
      <legend>{t.auto}</legend>
      <div>
        {RARIDADES_DA_AUTOVENDA.map((raridade) => {
          const ligada = raridades.includes(raridade);
          return (
            <button
              key={raridade}
              type="button"
              style={{ '--r': CORES_DAS_RARIDADES[raridade] } as CSSProperties}
              aria-pressed={ligada}
              disabled={ocupado}
              onClick={() =>
                aoMudar({
                  guardarDosCarros,
                  raridades: ligada
                    ? raridades.filter((outra) => outra !== raridade)
                    : [...raridades, raridade],
                })
              }
            >
              {NOMES_DAS_RARIDADES[idioma][raridade]}
            </button>
          );
        })}
      </div>
      <label>
        <input
          type="checkbox"
          checked={guardarDosCarros}
          disabled={ocupado}
          onChange={(evento) => aoMudar({ raridades, guardarDosCarros: evento.target.checked })}
        />
        {t.guardar}
      </label>
      <small>{t.autoDica}</small>
    </fieldset>
  );
}
