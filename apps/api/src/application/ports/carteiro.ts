/** Os emails que a conta manda: o link vem pronto da biblioteca de login. */
export type EmailDaConta =
  | { tipo: 'confirmar-email'; para: string; apelido: string; link: string }
  | { tipo: 'trocar-senha'; para: string; apelido: string; link: string };

export interface Carteiro {
  enviar(email: EmailDaConta): Promise<void>;
}
