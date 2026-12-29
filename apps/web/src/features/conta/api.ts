import type { GaragemDoUsuarioDTO } from '@drs/contracts';
import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

/**
 * A conta é atendida em /api/conta no próprio domínio do site (no Render, uma
 * regra repassa para a API). Assim o cookie da sessão é do site, e o
 * navegador não o trata como de terceiros.
 */
const BASE = '/api/conta';

/** Sem esta marca o site nem pergunta pela sessão: visitantes não acordam a API. */
const CHAVE_DA_MARCA = 'drs:conectado';

export interface Usuario {
  id: string;
  email: string;
  emailVerified: boolean;
  username: string;
  displayUsername?: string | null;
  newsletter: boolean;
  createdAt: string;
}

export class ErroDaConta extends Error {
  constructor(
    readonly status: number,
    readonly codigo: string,
  ) {
    super(codigo);
    this.name = 'ErroDaConta';
  }
}

function marcarConectado(conectado: boolean) {
  try {
    if (conectado) {
      localStorage.setItem(CHAVE_DA_MARCA, '1');
    } else {
      localStorage.removeItem(CHAVE_DA_MARCA);
    }
  } catch {
    // Sem armazenamento: o site pergunta pela sessão a cada visita.
  }
}

function talvezConectado() {
  try {
    return localStorage.getItem(CHAVE_DA_MARCA) === '1';
  } catch {
    return true;
  }
}

/** Um pedido à conta (/api/conta...), com o cookie da sessão. */
export async function pedir<T>(caminho: string, corpo?: object, metodo?: 'PUT'): Promise<T> {
  let resposta: Response;

  try {
    resposta = await fetch(`${BASE}${caminho}`, {
      method: metodo ?? (corpo ? 'POST' : 'GET'),
      credentials: 'same-origin',
      headers: corpo ? { 'content-type': 'application/json' } : {},
      body: corpo ? JSON.stringify(corpo) : null,
    });
  } catch {
    throw new ErroDaConta(0, 'SEM_CONEXAO');
  }

  const dados = (await resposta.json().catch(() => null)) as {
    code?: string;
    codigo?: string;
  } | null;

  if (!resposta.ok) {
    throw new ErroDaConta(
      resposta.status,
      resposta.status === 429
        ? 'MUITAS_TENTATIVAS'
        : (dados?.code ?? dados?.codigo ?? 'ERRO_INESPERADO'),
    );
  }

  return dados as T;
}

const CHAVE = ['conta', 'usuario'] as const;
export const CHAVE_DA_GARAGEM = ['conta', 'garagem'] as const;

const usuarioConectado = queryOptions({
  queryKey: CHAVE,
  queryFn: async () => {
    if (!talvezConectado()) {
      return null;
    }

    const sessao = await pedir<{ user: Usuario } | null>('/get-session');

    marcarConectado(sessao !== null);

    return sessao?.user ?? null;
  },
  // Confere de novo ao voltar para a aba: o email pode ter sido confirmado em outra.
  staleTime: 30_000,
  retry: false,
});

/** O usuário conectado; `undefined` enquanto a sessão está sendo conferida. */
export function useUsuario() {
  return useQuery(usuarioConectado);
}

function useAoConectar() {
  const queryClient = useQueryClient();

  return (usuario: Usuario) => {
    marcarConectado(true);
    queryClient.setQueryData(CHAVE, usuario);
  };
}

function useAoDesconectar() {
  const queryClient = useQueryClient();

  return () => {
    marcarConectado(false);
    queryClient.setQueryData(CHAVE, null);
    queryClient.removeQueries({ queryKey: CHAVE_DA_GARAGEM });
    queryClient.removeQueries({ queryKey: ['conta', 'god-mode'] });
  };
}

export interface DadosDoCadastro {
  apelido: string;
  email: string;
  senha: string;
  newsletter: boolean;
}

export function useCriarConta() {
  const aoConectar = useAoConectar();

  return useMutation({
    mutationFn: ({ apelido, email, senha, newsletter }: DadosDoCadastro) =>
      pedir<{ user: Usuario }>('/sign-up/email', {
        name: apelido.trim(),
        username: apelido.trim(),
        email: email.trim(),
        password: senha,
        newsletter,
        callbackURL: '/conta?email=confirmado',
      }),
    onSuccess: ({ user }) => aoConectar(user),
  });
}

export function useEntrar() {
  const aoConectar = useAoConectar();

  return useMutation({
    mutationFn: ({ email, senha }: { email: string; senha: string }) =>
      pedir<{ user: Usuario }>('/sign-in/email', { email: email.trim(), password: senha }),
    onSuccess: ({ user }) => aoConectar(user),
  });
}

export function useSair() {
  const aoDesconectar = useAoDesconectar();

  return useMutation({
    mutationFn: () => pedir('/sign-out', {}),
    onSettled: aoDesconectar,
  });
}

export function useSairDosOutrosAparelhos() {
  return useMutation({ mutationFn: () => pedir('/revoke-other-sessions', {}) });
}

export function usePedirNovaSenha() {
  return useMutation({
    mutationFn: (email: string) =>
      pedir('/request-password-reset', { email: email.trim(), redirectTo: '/nova-senha' }),
  });
}

export function useTrocarSenhaPeloLink() {
  return useMutation({
    mutationFn: ({ token, senha }: { token: string; senha: string }) =>
      pedir('/reset-password', { token, newPassword: senha }),
  });
}

export function useReenviarConfirmacao() {
  return useMutation({
    mutationFn: (email: string) =>
      pedir('/send-verification-email', { email, callbackURL: '/conta?email=confirmado' }),
  });
}

export function useExcluirConta() {
  const aoDesconectar = useAoDesconectar();

  return useMutation({
    mutationFn: (senha: string) => pedir('/delete-user', { password: senha }),
    onSuccess: aoDesconectar,
  });
}

export function useTrocarSenha() {
  return useMutation({
    mutationFn: ({ atual, nova }: { atual: string; nova: string }) =>
      pedir('/change-password', {
        currentPassword: atual,
        newPassword: nova,
        revokeOtherSessions: true,
      }),
  });
}

export function useTrocarNewsletter() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (newsletter: boolean) =>
      pedir<{ status: boolean }>('/update-user', { newsletter }).then(() => newsletter),
    onSuccess: (newsletter) =>
      queryClient.setQueryData<Usuario | null>(CHAVE, (atual) =>
        atual ? { ...atual, newsletter } : atual,
      ),
  });
}

/** A garagem guardada na conta (vagas e carro exposto). */
export function lerGaragemDaConta() {
  return pedir<GaragemDoUsuarioDTO>('/garagem');
}

export function gravarGaragemNaConta(garagem: GaragemDoUsuarioDTO) {
  return pedir<GaragemDoUsuarioDTO>('/garagem', garagem, 'PUT');
}

const CHAVE_DO_GOD_MODE = ['conta', 'god-mode'] as const;

export interface EstadoDoGodMode {
  pode: boolean;
  ligado: boolean;
}

const SEM_GOD_MODE: EstadoDoGodMode = { pode: false, ligado: false };

/** O god mode da conta: se ela pode ligar e se está ligado. Sem conta, desligado. */
export function useGodMode() {
  const conectado = Boolean(useUsuario().data);
  const queryClient = useQueryClient();
  const estado = useQuery({
    queryKey: CHAVE_DO_GOD_MODE,
    queryFn: () => pedir<EstadoDoGodMode>('/god-mode'),
    enabled: conectado,
    staleTime: 5 * 60_000,
    retry: false,
  });
  const trocar = useMutation({
    mutationFn: (ligado: boolean) => pedir<EstadoDoGodMode>('/god-mode', { ligado }, 'PUT'),
    onSuccess: async (novo) => {
      queryClient.setQueryData(CHAVE_DO_GOD_MODE, novo);
      // O god mode tem a carteira e os prêmios dele: busca os dois antes de liberar a chave.
      await Promise.all(
        ['carteira', 'diario'].map((parte) =>
          queryClient.invalidateQueries({ queryKey: ['conta', parte] }),
        ),
      );
    },
  });

  return {
    ...(conectado ? (estado.data ?? SEM_GOD_MODE) : SEM_GOD_MODE),
    trocar,
  };
}

/** O apelido de quem entrou (como escreveu, com maiúsculas), ou null sem conta. */
export function useApelido() {
  const usuario = useUsuario().data;
  return usuario ? (usuario.displayUsername ?? usuario.username) : null;
}
