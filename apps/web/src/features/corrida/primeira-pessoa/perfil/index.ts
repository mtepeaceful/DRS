// O perfil visual completo de um circuito numa condição (hora, chuva e nível de gráfico).
import { atmosferaDe } from './atmosfera';
import { efeitosDe } from './efeitos';
import { superficieDe } from './superficie';
import type { CeuDeFoto, Condicao, PerfilVisual } from './tipos';

export type * from './tipos';

/** `ceu` força um céu (?ceu= na URL): o acerto de cor vai junto. */
export function perfilVisualDe(condicao: Condicao, ceu?: CeuDeFoto): PerfilVisual {
  const doDia = atmosferaDe(condicao);
  const atmosfera = ceu ? { ...doDia, ceu } : doDia;
  return {
    superficie: superficieDe(condicao),
    atmosfera,
    efeitos: efeitosDe(condicao, atmosfera.ceu),
  };
}
