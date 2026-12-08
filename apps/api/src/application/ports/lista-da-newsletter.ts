/** A lista de quem pediu a newsletter, guardada no serviço de email. */
export interface ListaDaNewsletter {
  inscrever(email: string, apelido: string): Promise<void>;
  desinscrever(email: string): Promise<void>;
  /** Some com o contato do serviço de email (conta excluída). */
  esquecer(email: string): Promise<void>;
}
