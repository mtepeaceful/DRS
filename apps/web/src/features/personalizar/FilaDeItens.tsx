import type { ReactNode } from 'react';
import { useIdioma, useTextos } from '../../shared/i18n/idioma';
import { type AtributoNaCarta, FrenteDaCarta } from '../../shared/ui/carta/Carta';
import { moldura } from '../../shared/ui/carta/moldura';
import {
  CORES_DAS_RARIDADES,
  ESTRELAS_DAS_RARIDADES,
  NOMES_DAS_RARIDADES,
  type Selo,
} from '../oficina/cartas';
import { ArteDoItem } from './ArteDoItem';
import type { ItemNaTela } from './itens';
import oficina from '../oficina/Oficina.module.css';
import styles from './Personalizar.module.css';
import { TEXTOS } from './textos';

/** Uma fila de cartas que rola de lado: um toque usa o item no carro. */
export function FilaDeItens({ children, rotulo }: { children: ReactNode; rotulo: string }) {
  return (
    <ul className={`${oficina.fila} ${styles.fila}`} aria-label={rotulo}>
      {children}
    </ul>
  );
}

export function CartaDoItem({
  item,
  ativa,
  aoTocar,
}: {
  item: ItemNaTela;
  ativa: boolean;
  aoTocar: () => void;
}) {
  const t = useTextos(TEXTOS);

  return (
    <Carta
      nome={item.nome}
      detalhe={item.gratis ? t.gratis : ''}
      selo={item.gratis ? undefined : item.raridade}
      trancada={!item.tem}
      cadeado={item.vip ? t.trancadoVip : undefined}
      ativa={ativa}
      aoTocar={aoTocar}
    >
      <ArteDoItem id={item.id} classeDoAdesivo={styles.desenho} />
    </Carta>
  );
}

/** A carta de qualquer coisa que vai no carro (item, cor de equipe, desenho). */
export function Carta({
  nome,
  detalhe,
  selo,
  atributos = [],
  trancada = false,
  cadeado,
  ativa,
  aoTocar,
  children,
}: {
  nome: string;
  detalhe: string;
  /** Com a raridade, a carta ganha a moldura dela. */
  selo?: Selo | undefined;
  atributos?: readonly AtributoNaCarta[];
  trancada?: boolean;
  /** O que está escrito no cadeado, quando não é o baú. */
  cadeado?: string | undefined;
  ativa: boolean;
  aoTocar: () => void;
  children: ReactNode;
}) {
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();
  const daCarta = moldura(selo ?? 'comum', CORES_DAS_RARIDADES[selo ?? 'comum'], styles.carta);

  return (
    <li>
      <button
        type="button"
        {...daCarta}
        data-trancada={trancada || undefined}
        data-bloqueada={trancada || undefined}
        aria-pressed={ativa}
        onClick={aoTocar}
      >
        {selo ? (
          <FrenteDaCarta
            raridade={NOMES_DAS_RARIDADES[idioma][selo]}
            estrelas={ESTRELAS_DAS_RARIDADES[selo]}
            nome={nome}
            atributos={atributos}
          >
            {children}
          </FrenteDaCarta>
        ) : (
          <>
            <span className={styles.previa}>{children}</span>
            <strong className={styles.nome}>{nome}</strong>
          </>
        )}
        {trancada &&
          (cadeado ? (
            <span className={styles.cadeado}>🔒 {cadeado}</span>
          ) : (
            <span className={styles.soOuvir}>{t.trancado}</span>
          ))}
        {detalhe && <em className={styles.detalhe}>{detalhe}</em>}
      </button>
    </li>
  );
}
