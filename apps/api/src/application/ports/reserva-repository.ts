/**
 * Cópia da última lista que veio de uma fonte externa, para servir de
 * reserva quando a fonte falha (a Jolpica, por exemplo).
 */
export interface ReservaRepository {
  ler(chave: string): Promise<unknown>;
  guardar(chave: string, dados: unknown): Promise<void>;
}
