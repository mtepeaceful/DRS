import type { Foto } from '../../domain/foto.js';
import type { DadosPiloto, Piloto } from '../../domain/piloto.js';

export interface FiltroDePilotos {
  busca?: string | undefined;
  pagina: number;
  porPagina: number;
}

export interface FotoParaConferir {
  id: string;
  nome: string;
  fotoUrl: string | null;
}

export interface PilotoRepository {
  listar(filtro: FiltroDePilotos): Promise<{ itens: Piloto[]; total: number }>;
  buscarPorId(id: string): Promise<Piloto | null>;
  buscarPorNumero(numero: number): Promise<Piloto | null>;
  buscarPorNome(nome: string): Promise<Piloto | null>;
  criar(dados: DadosPiloto): Promise<Piloto>;
  atualizar(id: string, dados: DadosPiloto): Promise<Piloto | null>;
  excluir(id: string): Promise<boolean>;
  /** Pilotos sem foto ou com a foto conferida pela última vez antes da data. */
  listarFotosParaConferir(conferidasAntesDe: Date): Promise<FotoParaConferir[]>;
  guardarFoto(id: string, foto: Foto, conferidaEm?: Date): Promise<void>;
}
