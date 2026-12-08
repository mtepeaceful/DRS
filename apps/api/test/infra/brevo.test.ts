import { describe, expect, it } from 'vitest';
import { Brevo } from '../../src/infra/conta/brevo.js';
import { montarEmail } from '../../src/infra/conta/emails.js';

function brevoFalso(status = 201) {
  const pedidos: { url: string; metodo: string; corpo: unknown; chave: string | null }[] = [];
  const brevo = new Brevo({
    chave: 'chave-de-teste',
    remetente: 'drs@exemplo.com',
    lista: 7,
    buscar: async (url, init) => {
      pedidos.push({
        url: String(url),
        metodo: init?.method ?? 'GET',
        corpo: init?.body ? JSON.parse(String(init.body)) : null,
        chave: new Headers(init?.headers).get('api-key'),
      });

      return new Response(null, { status });
    },
  });

  return { brevo, pedidos };
}

describe('Brevo', () => {
  it('manda o email da conta pelo remetente configurado', async () => {
    const { brevo, pedidos } = brevoFalso();

    await brevo.enviar({
      tipo: 'confirmar-email',
      para: 'mello@exemplo.com',
      apelido: 'Mello',
      link: 'https://drs.example/api/conta/verify-email?token=abc',
    });

    expect(pedidos).toEqual([
      {
        url: 'https://api.brevo.com/v3/smtp/email',
        metodo: 'POST',
        chave: 'chave-de-teste',
        corpo: expect.objectContaining({
          sender: { name: 'DRS', email: 'drs@exemplo.com' },
          to: [{ email: 'mello@exemplo.com', name: 'Mello' }],
          subject: 'Confirme seu email no DRS',
        }),
      },
    ]);
  });

  it('põe, tira e esquece o contato da lista da newsletter', async () => {
    const { brevo, pedidos } = brevoFalso();

    await brevo.inscrever('mello@exemplo.com', 'Mello');
    await brevo.desinscrever('mello@exemplo.com');
    await brevo.esquecer('mello@exemplo.com');

    expect(pedidos.map(({ metodo, url, corpo }) => ({ metodo, url, corpo }))).toEqual([
      {
        metodo: 'POST',
        url: 'https://api.brevo.com/v3/contacts',
        corpo: {
          email: 'mello@exemplo.com',
          attributes: { APELIDO: 'Mello' },
          listIds: [7],
          updateEnabled: true,
        },
      },
      {
        metodo: 'POST',
        url: 'https://api.brevo.com/v3/contacts/lists/7/contacts/remove',
        corpo: { emails: ['mello@exemplo.com'] },
      },
      {
        metodo: 'DELETE',
        url: 'https://api.brevo.com/v3/contacts/mello%40exemplo.com',
        corpo: null,
      },
    ]);
  });

  it('avisa quando o Brevo recusa', async () => {
    const { brevo } = brevoFalso(401);

    await expect(brevo.inscrever('mello@exemplo.com', 'Mello')).rejects.toThrow('401');
  });

  it('não reclama ao esquecer um contato que não existe', async () => {
    const { brevo } = brevoFalso(404);

    await expect(brevo.esquecer('ninguem@exemplo.com')).resolves.toBeUndefined();
  });
});

describe('montarEmail', () => {
  it('escapa o apelido no HTML e leva o link no texto e no botão', () => {
    const email = montarEmail({
      tipo: 'trocar-senha',
      para: 'x@exemplo.com',
      apelido: '<b>Mello</b>',
      link: 'https://drs.example/api/conta/reset-password/abc?callbackURL=%2Fnova-senha',
    });

    expect(email.assunto).toBe('Senha nova no DRS');
    expect(email.html).toContain('&lt;b&gt;Mello&lt;/b&gt;');
    expect(email.html).not.toContain('<b>Mello</b>');
    expect(email.html).toContain('href="https://drs.example/api/conta/reset-password/abc');
    expect(email.texto).toContain('https://drs.example/api/conta/reset-password/abc');
    expect(email.texto).toContain('1 hora');
  });
});
