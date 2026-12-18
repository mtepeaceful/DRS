import { APELIDO, apelidoPermitido, SENHA } from '@drs/contracts';
import { betterAuth } from 'better-auth';
import type { DBAdapterInstance } from 'better-auth/types';
import { username } from 'better-auth/plugins/username';
import type { Carteiro, EmailDaConta } from '../../application/ports/carteiro.js';
import type { ListaDaNewsletter } from '../../application/ports/lista-da-newsletter.js';
import { CABECALHO_DO_IP } from '../http/proxies-confiaveis.js';

export const CAMINHO_DA_CONTA = '/api/conta';

export interface ConfiguracaoDaConta {
  /** Segredo que assina os cookies e os links dos emails. */
  segredo: string;
  /** Endereço do site; a API atende a conta em /api/conta do mesmo domínio. */
  urlDoSite: string;
  banco: DBAdapterInstance;
  carteiro: Carteiro;
  /** A lista da newsletter no serviço de email; sem ela, a escolha só fica guardada. */
  newsletter?: ListaDaNewsletter | undefined;
  /** Falhas do serviço de email não derrubam o cadastro: vão para o registro. */
  registrarFalha?: (erro: unknown, contexto: string) => void;
  /** Nos testes as tentativas não são limitadas, salvo quando o teste pede. */
  limitarTentativas?: boolean;
}

interface UsuarioDaConta {
  email: string;
  name: string;
  emailVerified: boolean;
  newsletter?: boolean | null;
  displayUsername?: string | null;
  username?: string | null;
}

function apelidoDe(usuario: UsuarioDaConta) {
  return usuario.displayUsername || usuario.username || usuario.name;
}

export function criarAutenticacao({
  segredo,
  urlDoSite,
  banco,
  carteiro,
  newsletter,
  registrarFalha = () => {},
  limitarTentativas = true,
}: ConfiguracaoDaConta) {
  const site = new URL(urlDoSite).origin;

  async function semDerrubar(contexto: string, tarefa: () => Promise<void>) {
    try {
      await tarefa();
    } catch (erro) {
      registrarFalha(erro, contexto);
    }
  }

  const enviar = (email: EmailDaConta) => semDerrubar(email.tipo, () => carteiro.enviar(email));

  /** Só entra na lista quem pediu e já confirmou o email (opt-in confirmado). */
  const sincronizarNewsletter = (usuario: UsuarioDaConta) =>
    semDerrubar('newsletter', async () => {
      if (!newsletter) return;

      if (usuario.newsletter && usuario.emailVerified) {
        await newsletter.inscrever(usuario.email, apelidoDe(usuario));
      } else if (!usuario.newsletter) {
        await newsletter.desinscrever(usuario.email);
      }
    });

  return betterAuth({
    appName: 'DRS',
    database: banco,
    secret: segredo,
    baseURL: `${site}${CAMINHO_DA_CONTA}`,
    basePath: CAMINHO_DA_CONTA,
    trustedOrigins: [site],
    user: {
      modelName: 'usuarios',
      additionalFields: {
        newsletter: { type: 'boolean', defaultValue: false, input: true, required: false },
        // Só muda por /conta/god-mode, que confere se a conta pode.
        godModeLigado: { type: 'boolean', defaultValue: false, input: false, required: false },
      },
      deleteUser: {
        enabled: true,
        afterDelete: (usuario) =>
          semDerrubar('newsletter', async () => {
            await newsletter?.esquecer(usuario.email);
          }),
      },
    },
    session: {
      modelName: 'sessoes',
      expiresIn: 60 * 60 * 24 * 30,
      updateAge: 60 * 60 * 24,
    },
    account: { modelName: 'acessos' },
    verification: { modelName: 'verificacoes' },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: SENHA.minimo,
      maxPasswordLength: SENHA.maximo,
      autoSignIn: true,
      resetPasswordTokenExpiresIn: 60 * 60,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: ({ user, url }) =>
        enviar({ tipo: 'trocar-senha', para: user.email, apelido: user.name, link: url }),
    },
    emailVerification: {
      sendOnSignUp: true,
      autoSignInAfterVerification: true,
      expiresIn: 60 * 60 * 24,
      sendVerificationEmail: ({ user, url }) =>
        enviar({ tipo: 'confirmar-email', para: user.email, apelido: user.name, link: url }),
    },
    databaseHooks: {
      user: {
        create: { after: (usuario) => sincronizarNewsletter(usuario as UsuarioDaConta) },
        update: { after: (usuario) => sincronizarNewsletter(usuario as UsuarioDaConta) },
      },
    },
    plugins: [
      username({
        minUsernameLength: APELIDO.minimo,
        maxUsernameLength: APELIDO.maximo,
        usernameValidator: (apelido) => APELIDO.formato.test(apelido) && apelidoPermitido(apelido),
      }),
    ],
    rateLimit: {
      enabled: limitarTentativas,
      window: 60,
      max: 100,
      customRules: {
        '/sign-in/email': { window: 60, max: 5 },
        '/sign-in/username': { window: 60, max: 5 },
        '/sign-up/email': { window: 60, max: 3 },
        '/request-password-reset': { window: 60 * 15, max: 3 },
        '/send-verification-email': { window: 60 * 15, max: 3 },
        '/change-password': { window: 60, max: 5 },
        '/delete-user': { window: 60, max: 5 },
      },
    },
    advanced: {
      cookiePrefix: 'drs',
      // A biblioteca desliga a checagem de origem nos testes; aqui ela vale sempre.
      disableOriginCheck: false,
      useSecureCookies: site.startsWith('https://'),
      // O IP que a API já resolveu (rotas-conta.ts), e não o X-Forwarded-For cru,
      // que o visitante pode inventar para escapar dos limites.
      ipAddress: { ipAddressHeaders: [CABECALHO_DO_IP] },
    },
    telemetry: { enabled: false },
    logger: { disabled: true },
  });
}

export type Autenticacao = ReturnType<typeof criarAutenticacao>;
