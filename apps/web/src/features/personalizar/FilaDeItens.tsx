import { NIVEL_VIP } from '@drs/contracts';
import type { CSSProperties, ReactNode } from 'react';
import { useIdioma, useTextos } from '../../shared/i18n/idioma';
import { CORES_DAS_RARIDADES, NOMES_DAS_RARIDADES } from '../oficina/cartas';
import oficina from '../oficina/Oficina.module.css';
import { ArteDoItem } from './ArteDoItem';
import type { ItemNaTela } from './itens';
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
  const idioma = useIdioma();

  return (
    <Carta
      nome={item.nome}
      detalhe={item.gratis ? t.gratis : NOMES_DAS_RARIDADES[idioma][item.raridade]}
      cor={CORES_DAS_RARIDADES[item.raridade]}
      trancada={!item.tem}
      cadeado={item.vip ? t.trancadoVip(NIVEL_VIP) : undefined}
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
  cor = CORES_DAS_RARIDADES.comum,
  trancada = false,
  cadeado,
  ativa,
  aoTocar,
  children,
}: {
  nome: string;
  detalhe: string;
  cor?: string;
  trancada?: boolean;
  /** O que está escrito no cadeado, quando não é o baú. */
  cadeado?: string | undefined;
  ativa: boolean;
  aoTocar: () => void;
  children: ReactNode;
}) {
  const t = useTextos(TEXTOS);

  return (
    <li>
      <button
        type="button"
        className={`${oficina.peca} ${styles.carta}`}
        style={{ '--r': cor } as CSSProperties}
        data-trancada={trancada || undefined}
        aria-pressed={ativa}
        onClick={aoTocar}
      >
        {children}
        {trancada && <span className={styles.cadeado}>🔒 {cadeado ?? t.trancado}</span>}
        <span className={oficina.textoDaPeca}>
          <strong>{nome}</strong>
          <em>{detalhe}</em>
        </span>
      </button>
    </li>
  );
}
