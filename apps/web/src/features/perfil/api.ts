import { APELIDO, perfilPublicoSchema, vitrineSchema } from '@drs/contracts';
import { queryOptions } from '@tanstack/react-query';
import { buscar } from '../../shared/api/http';

/** O apelido do endereço (/perfil/@mello), sem a arroba; null se não for um apelido possível. */
export function apelidoDoEndereco(parametro: string | undefined) {
  const apelido = (parametro ?? '').replace(/^@/, '');
  const valido =
    apelido.length >= APELIDO.minimo &&
    apelido.length <= APELIDO.maximo &&
    APELIDO.formato.test(apelido);

  return valido ? apelido : null;
}

export function perfilPublico(apelido: string) {
  return queryOptions({
    queryKey: ['perfis', apelido.toLowerCase()],
    queryFn: ({ signal }) =>
      buscar(`/perfis/${encodeURIComponent(apelido)}`, perfilPublicoSchema, { signal }),
    staleTime: 30_000,
  });
}

export function vitrine(equipe: string | null) {
  return queryOptions({
    queryKey: ['garagens', equipe ?? 'todas'],
    queryFn: ({ signal }) =>
      buscar(`/garagens${equipe ? `?equipe=${encodeURIComponent(equipe)}` : ''}`, vitrineSchema, {
        signal,
      }),
    staleTime: 30_000,
  });
}

/** O caminho do perfil aberto de um apelido. */
export function caminhoDoPerfil(apelido: string) {
  return `/perfil/@${apelido}`;
}
