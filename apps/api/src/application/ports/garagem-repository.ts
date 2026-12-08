import type { CarroNaVitrineDTO, GaragemDoUsuarioDTO, PerfilPublicoDTO } from '@drs/contracts';

export interface FiltroDaVitrine {
  /** Só os carros montados sobre esta equipe. */
  equipe?: string;
  limite: number;
}

/**
 * Os carros guardados de cada usuário (até LIMITE_DE_CARROS) e o exposto.
 * Perfil e vitrine só mostram quem já confirmou o email.
 */
export interface GaragemRepository {
  buscar(usuarioId: string): Promise<GaragemDoUsuarioDTO | null>;
  guardar(usuarioId: string, garagem: GaragemDoUsuarioDTO): Promise<void>;
  perfil(apelido: string): Promise<PerfilPublicoDTO | null>;
  /** Os carros expostos, do que mudou por último para o mais antigo. */
  vitrine(filtro: FiltroDaVitrine): Promise<CarroNaVitrineDTO[]>;
}
