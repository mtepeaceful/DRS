import type { GaragemDoUsuarioDTO } from '@drs/contracts';
import { randomUUID } from 'node:crypto';
import type { EquipeRepository } from '../../application/ports/equipe-repository.js';
import type { CampeoesRepository } from '../../application/ports/campeoes-repository.js';
import type { Carteira, CarteiraRepository } from '../../application/ports/carteira-repository.js';
import type {
  FiltroDaVitrine,
  GaragemRepository,
} from '../../application/ports/garagem-repository.js';
import type { ReservaRepository } from '../../application/ports/reserva-repository.js';
import type { Campeao } from '../../application/ports/fonte-da-historia.js';
import type { ImportacaoRepository } from '../../application/ports/importacao-repository.js';
import type {
  FiltroDePilotos,
  PilotoRepository,
} from '../../application/ports/piloto-repository.js';
import type { DadosEquipe, Equipe } from '../../domain/equipe.js';
import type { Foto } from '../../domain/foto.js';
import type { DadosPiloto, Piloto } from '../../domain/piloto.js';

export class EquipeRepositoryEmMemoria implements EquipeRepository {
  readonly equipes = new Map<string, Equipe>();

  async listar() {
    return [...this.equipes.values()].sort((a, b) => a.nome.localeCompare(b.nome));
  }

  async buscarPorId(id: string) {
    return this.equipes.get(id) ?? null;
  }

  async buscarPorNome(nome: string) {
    const procurado = nome.toLowerCase();

    return [...this.equipes.values()].find((e) => e.nome.toLowerCase() === procurado) ?? null;
  }

  async criar(dados: DadosEquipe) {
    const equipe = { id: randomUUID(), ...dados };
    this.equipes.set(equipe.id, equipe);

    return equipe;
  }

  async atualizar(id: string, dados: DadosEquipe) {
    if (!this.equipes.has(id)) {
      return null;
    }

    const equipe = { id, ...dados };
    this.equipes.set(id, equipe);

    return equipe;
  }
}

export class PilotoRepositoryEmMemoria implements PilotoRepository {
  private readonly pilotos = new Map<string, Piloto>();
  private readonly fotosConferidas = new Map<string, Date>();

  constructor(private readonly equipes: EquipeRepositoryEmMemoria) {}

  async listar({ busca, pagina, porPagina }: FiltroDePilotos) {
    const termo = busca?.toLowerCase();
    const encontrados = [...this.pilotos.values()]
      .filter(
        (p) =>
          !termo ||
          p.nome.toLowerCase().includes(termo) ||
          p.equipe.nome.toLowerCase().includes(termo),
      )
      .sort((a, b) => a.nome.localeCompare(b.nome));
    const inicio = (pagina - 1) * porPagina;

    return { itens: encontrados.slice(inicio, inicio + porPagina), total: encontrados.length };
  }

  async buscarPorId(id: string) {
    return this.pilotos.get(id) ?? null;
  }

  async buscarPorNumero(numero: number) {
    return [...this.pilotos.values()].find((p) => p.numero === numero) ?? null;
  }

  async buscarPorNome(nome: string) {
    const procurado = nome.toLowerCase();

    return [...this.pilotos.values()].find((p) => p.nome.toLowerCase() === procurado) ?? null;
  }

  async criar(dados: DadosPiloto) {
    const agora = new Date();
    const piloto = this.montar(randomUUID(), dados, agora, agora);
    this.pilotos.set(piloto.id, piloto);

    return piloto;
  }

  async atualizar(id: string, dados: DadosPiloto) {
    const atual = this.pilotos.get(id);

    if (!atual) {
      return null;
    }

    const piloto = { ...this.montar(id, dados, atual.criadoEm, new Date()), foto: atual.foto };
    this.pilotos.set(id, piloto);

    return piloto;
  }

  async excluir(id: string) {
    return this.pilotos.delete(id);
  }

  async listarFotosParaConferir(conferidasAntesDe: Date) {
    return [...this.pilotos.values()]
      .filter((piloto) => {
        const conferida = this.fotosConferidas.get(piloto.id);

        return !piloto.foto || !conferida || conferida < conferidasAntesDe;
      })
      .sort((a, b) => a.nome.localeCompare(b.nome))
      .map(({ id, nome, foto }) => ({ id, nome, fotoUrl: foto?.url ?? null }));
  }

  async guardarFoto(id: string, foto: Foto, conferidaEm = new Date()) {
    const atual = this.pilotos.get(id);

    if (atual) {
      this.pilotos.set(id, { ...atual, foto });
      this.fotosConferidas.set(id, conferidaEm);
    }
  }

  private montar(id: string, dados: DadosPiloto, criadoEm: Date, atualizadoEm: Date): Piloto {
    const equipe = this.equipes.equipes.get(dados.equipeId);

    if (!equipe) {
      throw new Error(`Equipe ${dados.equipeId} não existe no repositório em memória`);
    }

    const { nome, numero, pais, titulos } = dados;

    return { id, nome, numero, pais, titulos, equipe, foto: null, criadoEm, atualizadoEm };
  }
}

export class ImportacaoRepositoryEmMemoria implements ImportacaoRepository {
  private ultima: Date | null = null;

  async ultimaImportacao(): Promise<Date | null> {
    return this.ultima;
  }

  async registrarImportacao(executadaEm: Date): Promise<void> {
    if (!this.ultima || executadaEm > this.ultima) {
      this.ultima = executadaEm;
    }
  }
}

export class CampeoesRepositoryEmMemoria implements CampeoesRepository {
  private readonly porAno = new Map<number, Campeao>();

  async listar(): Promise<Campeao[]> {
    return [...this.porAno.values()];
  }

  async guardar(novos: Campeao[]): Promise<void> {
    for (const campeao of novos) {
      if (!this.porAno.has(campeao.ano)) {
        this.porAno.set(campeao.ano, campeao);
      }
    }
  }
}

export class ReservaRepositoryEmMemoria implements ReservaRepository {
  private readonly porChave = new Map<string, unknown>();

  async ler(chave: string): Promise<unknown> {
    return structuredClone(this.porChave.get(chave) ?? null);
  }

  async guardar(chave: string, dados: unknown): Promise<void> {
    this.porChave.set(chave, structuredClone(dados));
  }
}

/** Os campos do usuário que a biblioteca de login guarda no banco em memória. */
export interface UsuarioEmMemoria {
  id: string;
  username?: string | null;
  displayUsername?: string | null;
  emailVerified: boolean;
  createdAt: Date;
}

export class GaragemRepositoryEmMemoria implements GaragemRepository {
  readonly garagens = new Map<string, { garagem: GaragemDoUsuarioDTO; atualizadaEm: Date }>();

  /** @param usuarios os usuários da conta, para perfil e vitrine (lista viva do banco em memória). */
  constructor(private readonly usuarios: () => UsuarioEmMemoria[] = () => []) {}

  async buscar(usuarioId: string) {
    return structuredClone(this.garagens.get(usuarioId)?.garagem ?? null);
  }

  async guardar(usuarioId: string, garagem: GaragemDoUsuarioDTO) {
    this.garagens.set(usuarioId, { garagem: structuredClone(garagem), atualizadaEm: new Date() });
  }

  private exposto(usuarioId: string) {
    const garagem = this.garagens.get(usuarioId)?.garagem;

    return garagem && garagem.exposto !== null ? (garagem.vagas[garagem.exposto] ?? null) : null;
  }

  async perfil(apelido: string) {
    const usuario = this.usuarios().find(
      (item) => item.emailVerified && item.username === apelido.toLowerCase(),
    );

    if (!usuario) {
      return null;
    }

    return {
      apelido: usuario.displayUsername ?? usuario.username ?? apelido,
      desde: new Date(usuario.createdAt).toISOString(),
      carro: structuredClone(this.exposto(usuario.id)),
    };
  }

  async vitrine({ equipe, limite }: FiltroDaVitrine) {
    const verificados = new Map(
      this.usuarios()
        .filter((usuario) => usuario.emailVerified)
        .map((usuario) => [usuario.id, usuario]),
    );

    return [...this.garagens.entries()]
      .sort(([, a], [, b]) => b.atualizadaEm.getTime() - a.atualizadaEm.getTime())
      .flatMap(([usuarioId, { atualizadaEm }]) => {
        const usuario = verificados.get(usuarioId);
        const carro = this.exposto(usuarioId);
        const apelido = usuario?.displayUsername ?? usuario?.username;

        if (!carro || !apelido || (equipe && carro.base.equipe !== equipe)) {
          return [];
        }

        return [
          { apelido, carro: structuredClone(carro), atualizadoEm: atualizadaEm.toISOString() },
        ];
      })
      .slice(0, limite);
  }
}

export class CarteiraRepositoryEmMemoria implements CarteiraRepository {
  readonly carteiras = new Map<string, Carteira>();

  async buscar(usuarioId: string) {
    return structuredClone(this.carteiras.get(usuarioId) ?? null);
  }

  async alterar<T>(
    usuarioId: string,
    inicial: () => Promise<Carteira>,
    mudar: (atual: Carteira) => { carteira: Carteira; resultado: T },
  ) {
    const atual = this.carteiras.get(usuarioId) ?? (await inicial());
    // Relê depois do await: outra mudança pode ter criado a carteira nesse meio-tempo.
    const { carteira, resultado } = mudar(structuredClone(this.carteiras.get(usuarioId) ?? atual));
    this.carteiras.set(usuarioId, structuredClone(carteira));

    return structuredClone(resultado);
  }
}
