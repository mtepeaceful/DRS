import type { GaragemDoUsuarioDTO } from '@drs/contracts';

/** Os carros guardados de cada usuário (até LIMITE_DE_CARROS) e o exposto. */
export interface GaragemRepository {
  buscar(usuarioId: string): Promise<GaragemDoUsuarioDTO | null>;
  guardar(usuarioId: string, garagem: GaragemDoUsuarioDTO): Promise<void>;
}
