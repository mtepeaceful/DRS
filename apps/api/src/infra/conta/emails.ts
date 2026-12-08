import type { EmailDaConta } from '../../application/ports/carteiro.js';

export interface EmailPronto {
  assunto: string;
  texto: string;
  html: string;
}

function escapar(texto: string) {
  return texto
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

const CONTEUDO = {
  'confirmar-email': {
    assunto: 'Confirme seu email no DRS',
    chamada: 'Falta só confirmar o seu email para mostrar o seu carro na garagem do DRS.',
    botao: 'Confirmar o email',
    validade: 'O link vale por 24 horas.',
    ingles: 'Confirm your email on DRS: open the link above (valid for 24 hours).',
  },
  'trocar-senha': {
    assunto: 'Senha nova no DRS',
    chamada:
      'Alguém pediu uma senha nova para a sua conta do DRS. Se foi você, use o botão abaixo.',
    botao: 'Criar a senha nova',
    validade:
      'O link vale por 1 hora. Se não foi você, ignore este email: a senha continua a mesma.',
    ingles: 'Reset your DRS password with the link above (valid for 1 hour).',
  },
} as const;

/** Monta o email da conta, em texto e em HTML simples (funciona em qualquer leitor). */
export function montarEmail(email: EmailDaConta): EmailPronto {
  const conteudo = CONTEUDO[email.tipo];
  const ola = `Olá, ${email.apelido}!`;
  const texto = [
    ola,
    '',
    conteudo.chamada,
    '',
    email.link,
    '',
    conteudo.validade,
    '',
    conteudo.ingles,
    '',
    'DRS · Data Retrieval System',
  ].join('\n');
  const link = escapar(email.link);
  const html = `<!doctype html>
<html lang="pt-BR">
  <body style="margin:0;padding:24px;background:#0b0b0d;color:#f4f4f5;font-family:Arial,Helvetica,sans-serif">
    <div style="max-width:520px;margin:0 auto;padding:28px;border-radius:16px;background:#151518">
      <p style="margin:0 0 4px;font-size:22px;font-weight:bold;letter-spacing:2px">DRS</p>
      <p style="margin:24px 0 8px;font-size:18px">${escapar(ola)}</p>
      <p style="margin:0 0 24px;line-height:1.5;color:#d4d4d8">${escapar(conteudo.chamada)}</p>
      <p style="margin:0 0 24px">
        <a href="${link}" style="display:inline-block;padding:14px 24px;border-radius:999px;background:#d81500;color:#ffffff;font-weight:bold;text-decoration:none">${escapar(conteudo.botao)}</a>
      </p>
      <p style="margin:0 0 16px;font-size:14px;color:#a1a1aa">${escapar(conteudo.validade)}</p>
      <p style="margin:0 0 16px;font-size:13px;color:#a1a1aa;word-break:break-all">${link}</p>
      <p style="margin:0;font-size:13px;color:#71717a">${escapar(conteudo.ingles)}</p>
    </div>
  </body>
</html>`;

  return { assunto: conteudo.assunto, texto, html };
}
