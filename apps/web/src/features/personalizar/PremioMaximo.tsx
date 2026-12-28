import {
  type CarteiraDTO,
  COSMETICO_DO_SENNA,
  faltaParaAGarantia,
  GARANTIA_DOS_BAUS,
  oficinaDe,
  temCosmetico,
} from '@drs/contracts';
import type { CSSProperties } from 'react';
import { Link } from 'react-router';
import { useTextos } from '../../shared/i18n/idioma';
import { CORES_DAS_RARIDADES } from '../oficina/cartas';
import oficina from '../oficina/Oficina.module.css';
import styles from './Personalizar.module.css';
import { TEXTOS } from './textos';

/** O prêmio mais raro dos baús e quanto falta para ele vir com certeza. */
export function PremioMaximo({
  carteira,
  entrou,
  aoUsar,
}: {
  carteira: CarteiraDTO | null;
  entrou: boolean;
  aoUsar: () => void;
}) {
  const t = useTextos(TEXTOS);
  const total = GARANTIA_DOS_BAUS.mitica;
  const falta = faltaParaAGarantia(oficinaDe(carteira?.inventario)).mitica;
  const tem = temCosmetico(carteira?.inventario.colecao, COSMETICO_DO_SENNA);

  return (
    <aside className={styles.premio} style={{ '--r': CORES_DAS_RARIDADES.mitica } as CSSProperties}>
      <img src="/itens/tributo-senna.webp" alt="" />
      <div>
        <small>{t.premio}</small>
        <h3>{t.senna}</h3>
        {!tem && (
          <p className={styles.garantia}>
            <i style={{ width: `${((total - falta) / total) * 100}%` }} />
            <span>{t.garantido(falta)}</span>
          </p>
        )}
        {tem ? (
          <button type="button" className={oficina.dourado} onClick={aoUsar}>
            {t.seu} {t.usar}
          </button>
        ) : entrou ? (
          <Link to="/oficina" className={oficina.dourado}>
            {t.abrirBau}
          </Link>
        ) : (
          <Link to="/entrar?voltar=/personalizar" className={oficina.dourado}>
            {t.entrar}
          </Link>
        )}
      </div>
    </aside>
  );
}
