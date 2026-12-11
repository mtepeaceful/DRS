/** Um pedido da garagem que não pode ser atendido, com o status e o código que a API devolve. */
export class ErroDaGaragem extends Error {
  constructor(
    readonly status: 400 | 401 | 403 | 404 | 409 | 422 | 429,
    readonly codigo: string,
    mensagem: string,
  ) {
    super(mensagem);
    this.name = 'ErroDaGaragem';
  }
}
