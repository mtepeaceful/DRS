import { useQuery } from '@tanstack/react-query';
import { semAcento } from '../../shared/lib/texto';
import { painel } from '../home/api';

export interface Campeoes {
  ano: number;
  piloto: { id?: string | undefined; nome: string; equipe: string } | null;
  construtor: { id?: string | undefined; nome: string } | null;
}

/**
 * Os campeões da temporada atual, quando o título já está decidido. Vem do
 * painel, que a home e a classificação já carregam, então não pesa nas outras
 * páginas.
 */
export function useCampeoes(): Campeoes | null {
  const { data } = useQuery({
    ...painel,
    select: ({ campeonato }) =>
      campeonato && (campeonato.campeoes.piloto || campeonato.campeoes.construtor)
        ? { ano: campeonato.ano, ...campeonato.campeoes }
        : null,
  });

  return data ?? null;
}

function mesmo(
  campeao: { id?: string | undefined; nome: string } | null,
  nome: string,
  id?: string,
) {
  if (!campeao) {
    return false;
  }

  if (id && campeao.id) {
    return id === campeao.id;
  }

  return semAcento(nome) === semAcento(campeao.nome);
}

export function ehOCampeao(campeoes: Campeoes | null, nome: string, id?: string) {
  return mesmo(campeoes?.piloto ?? null, nome, id);
}

export function ehACampea(campeoes: Campeoes | null, nome: string, id?: string) {
  return mesmo(campeoes?.construtor ?? null, nome, id);
}
