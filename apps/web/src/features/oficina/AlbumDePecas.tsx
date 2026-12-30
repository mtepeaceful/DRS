import {
  CARTAS_DO_ALBUM,
  CARTAS_DO_BAU,
  type CarteiraDTO,
  chaveDoAlbum,
  type IdDaCategoria,
  oficinaDe,
  RARIDADES,
} from '@drs/contracts';
import type { CSSProperties } from 'react';
import { useIdioma, useTextos } from '../../shared/i18n/idioma';
import { CORES_DAS_RARIDADES, nomeDaCategoria, nomeDaPeca, NOMES_DAS_RARIDADES } from './cartas';
import styles from './Oficina.module.css';

const TEXTOS = {
  pt: {
    pecas: 'Álbum de peças',
    de: (tem: number, total: number) => `${tem} de ${total}`,
    tem: 'você tem',
    falta: 'ainda não tem',
  },
  en: {
    pecas: 'Parts album',
    de: (tem: number, total: number) => `${tem} of ${total}`,
    tem: 'you have it',
    falta: 'not yet',
  },
};

/** Todas as cartas de peça que existem e as que já passaram pela mão. */
export function AlbumDePecas({ carteira }: { carteira: CarteiraDTO }) {
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();
  const { album } = oficinaDe(carteira.inventario);
  const nomes = NOMES_DAS_RARIDADES[idioma];
  const doAlbum = new Set(album);
  const categorias = [...new Set(CARTAS_DO_BAU.map((carta) => carta.categoria))];

  return (
    <div className={styles.colecao}>
      <details>
        <summary>
          {t.pecas} <em>{t.de(album.length, CARTAS_DO_ALBUM)}</em>
        </summary>
        <ul className={styles.album}>
          {categorias.map((categoria: IdDaCategoria) => (
            <li key={categoria}>
              <h3>{nomeDaCategoria(categoria, idioma)}</h3>
              {CARTAS_DO_BAU.filter((carta) => carta.categoria === categoria).map(({ peca }) => (
                <p key={peca.id}>
                  <span>{nomeDaPeca(categoria, peca.id, idioma)}</span>
                  {RARIDADES.map((raridade) => {
                    const tem = doAlbum.has(chaveDoAlbum(categoria, peca.id, raridade));
                    const rotulo = `${nomes[raridade]}: ${tem ? t.tem : t.falta}`;
                    return (
                      <i
                        key={raridade}
                        role="img"
                        aria-label={rotulo}
                        title={rotulo}
                        style={{ '--r': CORES_DAS_RARIDADES[raridade] } as CSSProperties}
                        data-tem={tem || undefined}
                      />
                    );
                  })}
                </p>
              ))}
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}
