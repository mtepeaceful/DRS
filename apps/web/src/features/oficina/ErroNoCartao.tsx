import type { AvisoNoCartao } from './api';
import styles from './Oficina.module.css';

/** O que deu errado, no cartão em que a pessoa tocou (só nele). */
export function ErroNoCartao({ erro, onde }: { erro: AvisoNoCartao | null; onde: string }) {
  if (erro?.onde !== onde) return null;

  return (
    <p className={styles.erro} role="alert">
      {erro.texto}
    </p>
  );
}
