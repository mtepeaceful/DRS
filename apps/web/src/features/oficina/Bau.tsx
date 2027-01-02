import type { Bau as TipoDoBau } from '@drs/contracts';
import { enderecoDoBau } from './endereco-do-bau';
import styles from './Oficina.module.css';

/** O baú do jogo: um contêiner de equipe com a porta de box, que sobe ao abrir. */
export function Bau({ tipo, aberto = false }: { tipo: TipoDoBau; aberto?: boolean }) {
  return (
    <img className={styles.bau} src={enderecoDoBau(tipo, aberto)} alt="" width={360} height={330} />
  );
}
