import type { CarroNaVitrineDTO, GaragemDoUsuarioDTO, PerfilPublicoDTO } from '@drs/contracts';

export interface FiltroDaVitrine {
  /** Só os carros montados sobre esta equipe. */
  equipe?: string;
  /** Ranking: conta só as curtidas desde esta data e ordena por elas. */
  curtidasDesde?: Date;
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
  /** Os carros expostos, do que mudou por último para o mais antigo (ou do mais curtido). */
  vitrine(filtro: FiltroDaVitrine): Promise<CarroNaVitrineDTO[]>;
  /**
   * Curte ou descurte a garagem de alguém e devolve o total dela. Cada pessoa
   * conta uma vez. Null se não há carro exposto; 'propria' se for a própria.
   */
  curtir(quemId: string, apelido: string, curtir: boolean): Promise<number | 'propria' | null>;
  curtidasDe(quemId: string): Promise<string[]>;
}
