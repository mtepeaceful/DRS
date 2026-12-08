import { APELIDO, SENHA } from '@drs/contracts';
import { betterAuth } from 'better-auth';
import type { DBAdapterInstance } from 'better-auth/types';
import { username } from 'better-auth/plugins/username';
import type { Carteiro } from '../../application/ports/carteiro.js';

export const CAMINHO_DA_CONTA = '/api/conta';

export interface ConfiguracaoDaConta {
  /** Segredo que assina os cookies e os links dos emails. */
  segredo: string;
  /** Endereço do site; a API atende a conta em /api/conta do mesmo domínio. */
  urlDoSite: string;
  banco: DBAdapterInstance;
  carteiro: Carteiro;
  /** Nos testes as tentativas não são limitadas, salvo quando o teste pede. */
  limitarTentativas?: boolean;
}

export function criarAutenticacao({
  segredo,
  urlDoSite,
  banco,
  carteiro,
  limitarTentativas = true,
}: ConfiguracaoDaConta) {
  const site = new URL(urlDoSite).origin;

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
      },
      deleteUser: { enabled: true },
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
        carteiro.enviar({ tipo: 'trocar-senha', para: user.email, apelido: user.name, link: url }),
    },
    emailVerification: {
      sendOnSignUp: true,
      autoSignInAfterVerification: true,
      expiresIn: 60 * 60 * 24,
      sendVerificationEmail: ({ user, url }) =>
        carteiro.enviar({
          tipo: 'confirmar-email',
          para: user.email,
          apelido: user.name,
          link: url,
        }),
    },
    plugins: [
      username({
        minUsernameLength: APELIDO.minimo,
        maxUsernameLength: APELIDO.maximo,
        usernameValidator: (apelido) => APELIDO.formato.test(apelido),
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
      ipAddress: { ipAddressHeaders: ['x-forwarded-for'] },
    },
    telemetry: { enabled: false },
    logger: { disabled: true },
  });
}

export type Autenticacao = ReturnType<typeof criarAutenticacao>;
