import type { Carteiro, EmailDaConta } from '../../application/ports/carteiro.js';

/**
 * Sem serviço de email configurado, os emails da conta só vão para o registro
 * da API. O link aparece apenas em desenvolvimento: em produção ele daria
 * acesso à conta de quem pediu.
 */
export class CarteiroNoRegistro implements Carteiro {
  constructor(
    private readonly registrar: (dados: object, mensagem: string) => void,
    private readonly mostrarLink: boolean,
  ) {}

  async enviar(email: EmailDaConta) {
    this.registrar(
      { tipo: email.tipo, ...(this.mostrarLink ? { para: email.para, link: email.link } : {}) },
      'Email da conta não enviado: falta configurar o serviço de email.',
    );
  }
}
