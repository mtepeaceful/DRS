import type { Carteiro, EmailDaConta } from '../../application/ports/carteiro.js';
import type { ListaDaNewsletter } from '../../application/ports/lista-da-newsletter.js';
import { montarEmail } from './emails.js';

const API = 'https://api.brevo.com/v3';

export interface ConfiguracaoDoBrevo {
  chave: string;
  remetente: string;
  /** Número da lista da newsletter no Brevo. */
  lista?: number | undefined;
  buscar?: typeof fetch;
}

/** Os emails da conta e a lista da newsletter, pelo Brevo (plano grátis). */
export class Brevo implements Carteiro, ListaDaNewsletter {
  private readonly buscar: typeof fetch;

  constructor(private readonly configuracao: ConfiguracaoDoBrevo) {
    this.buscar = configuracao.buscar ?? fetch;
  }

  private async pedir(metodo: string, caminho: string, corpo?: object) {
    const resposta = await this.buscar(`${API}${caminho}`, {
      method: metodo,
      headers: {
        'api-key': this.configuracao.chave,
        accept: 'application/json',
        ...(corpo ? { 'content-type': 'application/json' } : {}),
      },
      body: corpo ? JSON.stringify(corpo) : null,
      signal: AbortSignal.timeout(10_000),
    });

    // 404 ao tirar um contato que nem estava lá não é erro.
    if (!resposta.ok && !(metodo !== 'POST' && resposta.status === 404)) {
      throw new Error(`Brevo respondeu ${resposta.status} em ${metodo} ${caminho}`);
    }
  }

  async enviar(email: EmailDaConta) {
    const { assunto, texto, html } = montarEmail(email);

    await this.pedir('POST', '/smtp/email', {
      sender: { name: 'DRS', email: this.configuracao.remetente },
      to: [{ email: email.para, name: email.apelido }],
      subject: assunto,
      textContent: texto,
      htmlContent: html,
      tags: [email.tipo],
    });
  }

  async inscrever(email: string, apelido: string) {
    if (this.configuracao.lista === undefined) return;

    await this.pedir('POST', '/contacts', {
      email,
      attributes: { APELIDO: apelido },
      listIds: [this.configuracao.lista],
      updateEnabled: true,
    });
  }

  async desinscrever(email: string) {
    if (this.configuracao.lista === undefined) return;

    await this.pedir('POST', `/contacts/lists/${this.configuracao.lista}/contacts/remove`, {
      emails: [email],
    });
  }

  async esquecer(email: string) {
    await this.pedir('DELETE', `/contacts/${encodeURIComponent(email)}`);
  }
}
