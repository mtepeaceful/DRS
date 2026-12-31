import { compararTentativas, completarVagas, type GaragemDoUsuarioDTO } from '@drs/contracts';
import { randomUUID } from 'node:crypto';
import type { EquipeRepository } from '../../application/ports/equipe-repository.js';
import type { CampeoesRepository } from '../../application/ports/campeoes-repository.js';
import type { Carteira, CarteiraRepository } from '../../application/ports/carteira-repository.js';
import type { NovaTroca, TrocaRepository } from '../../application/ports/troca-repository.js';
import type {
  Candidato,
  CarreiraGuardada,
  JornadaGuardada,
  CorridaRepository,
  FiltroDeCandidatos,
  NovaCarreira,
  NovaCorrida,
  NovoDesafio,
  ProgressoGuardado,
  TentativaDaSemana,
} from '../../application/ports/corrida-repository.js';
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

  /** `quem:dono` e quando. */
  private readonly curtidas = new Map<string, { quemId: string; donoId: string; em: Date }>();

  private contar(donoId: string, desde?: Date) {
    return [...this.curtidas.values()].filter(
      (curtida) => curtida.donoId === donoId && (!desde || curtida.em >= desde),
    ).length;
  }

  async curtir(quemId: string, apelido: string, curtir: boolean) {
    const dono = this.usuarios().find(
      (item) => item.emailVerified && item.username === apelido.toLowerCase(),
    );

    if (!dono) return null;
    if (dono.id === quemId) return 'propria';

    const chave = `${quemId}:${dono.id}`;
    if (!curtir) {
      this.curtidas.delete(chave);
    } else {
      if (!this.exposto(dono.id)) return null;
      if (!this.curtidas.has(chave)) {
        this.curtidas.set(chave, { quemId, donoId: dono.id, em: new Date() });
      }
    }

    return this.contar(dono.id);
  }

  async curtidasDe(quemId: string) {
    const donos = new Set(
      [...this.curtidas.values()].filter((c) => c.quemId === quemId).map((c) => c.donoId),
    );

    return this.usuarios().flatMap((u) => (donos.has(u.id) && u.username ? [u.username] : []));
  }

  async buscar(usuarioId: string) {
    const garagem = this.garagens.get(usuarioId)?.garagem;

    return garagem ? completarVagas(structuredClone(garagem)) : null;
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
      curtidas: this.contar(usuario.id),
    };
  }

  async vitrine({ equipe, curtidasDesde, limite }: FiltroDaVitrine) {
    const verificados = new Map(
      this.usuarios()
        .filter((usuario) => usuario.emailVerified)
        .map((usuario) => [usuario.id, usuario]),
    );

    return (
      [...this.garagens.entries()]
        .sort(([, a], [, b]) => b.atualizadaEm.getTime() - a.atualizadaEm.getTime())
        .flatMap(([usuarioId, { atualizadaEm }]) => {
          const usuario = verificados.get(usuarioId);
          const carro = this.exposto(usuarioId);
          const apelido = usuario?.displayUsername ?? usuario?.username;

          const curtidas = this.contar(usuarioId, curtidasDesde);

          if (
            !carro ||
            !apelido ||
            (equipe && carro.base.equipe !== equipe) ||
            (curtidasDesde && curtidas === 0)
          ) {
            return [];
          }

          return [
            {
              apelido,
              carro: structuredClone(carro),
              atualizadoEm: atualizadaEm.toISOString(),
              curtidas,
            },
          ];
        })
        // A ordenação é estável: no empate continua valendo o mais recente.
        .sort((a, b) => (curtidasDesde ? b.curtidas - a.curtidas : 0))
        .slice(0, limite)
    );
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

export class TrocaRepositoryEmMemoria implements TrocaRepository {
  readonly trocas: (NovaTroca & { id: string; feitaEm: Date | null })[] = [];

  constructor(
    private readonly usuarios: () => UsuarioEmMemoria[],
    private readonly carteiras: CarteiraRepositoryEmMemoria,
  ) {}

  private apelido(id: string) {
    const usuario = this.usuarios().find((item) => item.id === id);
    return usuario?.displayUsername ?? usuario?.username ?? '';
  }

  private aberta(id: string) {
    return this.trocas.find((troca) => troca.id === id && troca.feitaEm === null);
  }

  async pessoa(apelido: string) {
    const usuario = this.usuarios().find(
      (item) => item.emailVerified && item.username === apelido.toLowerCase(),
    );
    return usuario ? { id: usuario.id, apelido: this.apelido(usuario.id) } : null;
  }

  async abertas(usuarioId: string) {
    return this.trocas
      .filter(
        ({ deId, paraId, feitaEm }) =>
          feitaEm === null && (deId === usuarioId || paraId === usuarioId),
      )
      .map(({ id, deId, paraId, da, quer }) => ({
        id,
        deId,
        paraId,
        da,
        quer,
        de: this.apelido(deId),
        para: this.apelido(paraId),
      }))
      .reverse();
  }

  private contarFeitas(usuarioId: string, desde: Date) {
    return this.trocas.filter(
      ({ deId, paraId, feitaEm }) =>
        feitaEm !== null && feitaEm >= desde && (deId === usuarioId || paraId === usuarioId),
    ).length;
  }

  async feitas(usuarioId: string, desde: Date) {
    return this.contarFeitas(usuarioId, desde);
  }

  async criar(troca: NovaTroca) {
    this.trocas.push({ ...troca, id: randomUUID(), feitaEm: null });
  }

  async apagar(id: string) {
    const aberta = this.aberta(id);
    if (aberta) this.trocas.splice(this.trocas.indexOf(aberta), 1);
  }

  async fechar(id: string, desde: Date, mudar: Parameters<TrocaRepository['fechar']>[2]) {
    const troca = this.aberta(id);
    const de = troca && this.carteiras.carteiras.get(troca.deId);
    const para = troca && this.carteiras.carteiras.get(troca.paraId);
    if (!troca || !de || !para) return null;

    const nova = mudar(troca, {
      de: structuredClone(de),
      para: structuredClone(para),
      feitasDe: this.contarFeitas(troca.deId, desde),
      feitasPara: this.contarFeitas(troca.paraId, desde),
    });
    this.carteiras.carteiras.set(troca.deId, structuredClone(nova.de));
    this.carteiras.carteiras.set(troca.paraId, structuredClone(nova.para));
    troca.feitaEm = new Date();

    return structuredClone(nova.para);
  }
}

export class CorridaRepositoryEmMemoria implements CorridaRepository {
  readonly corridas: (NovaCorrida & { id: string; criadaEm: Date })[] = [];
  readonly desafios = new Map<string, NovoDesafio & { criadoEm: Date }>();
  readonly tentativasDaSemana: (TentativaDaSemana & { criadaEm: Date })[] = [];
  readonly semanasPremiadas = new Set<string>();
  readonly carreiras: CarreiraGuardada[] = [];
  private readonly jornadas = new Map<string, JornadaGuardada>();
  readonly emAndamentoPorUsuario = new Map<string, { id: string; dados: unknown }>();
  readonly progressos = new Map<string, ProgressoGuardado>();

  constructor(
    private readonly usuarios: () => UsuarioEmMemoria[],
    private readonly garagens: GaragemRepositoryEmMemoria,
    private readonly carteiras: CarteiraRepositoryEmMemoria,
  ) {}

  private apelido(id: string | null) {
    const usuario = this.usuarios().find((item) => item.id === id);
    return usuario ? (usuario.displayUsername ?? usuario.username ?? null) : null;
  }

  async guardar(corrida: NovaCorrida) {
    const guardada = { ...structuredClone(corrida), id: randomUUID(), criadaEm: new Date() };
    this.corridas.push(guardada);
    return { id: guardada.id, criadaEm: guardada.criadaEm };
  }

  async buscar(id: string) {
    const corrida = this.corridas.find((item) => item.id === id);

    return corrida
      ? {
          ...structuredClone(corrida),
          piloto: this.apelido(corrida.pilotoId),
          adversario: this.apelido(corrida.adversarioId),
        }
      : null;
  }

  async candidatos({ excluir, pontosMinimos, pontosMaximos, limite }: FiltroDeCandidatos) {
    return this.usuarios()
      .filter((usuario) => usuario.emailVerified && usuario.id !== excluir)
      .flatMap((usuario): Candidato[] => {
        const garagem = this.garagens.garagens.get(usuario.id)?.garagem;
        const carteira = this.carteiras.carteiras.get(usuario.id);
        const pontos = carteira?.pontos ?? 0;
        const apelido = usuario.displayUsername ?? usuario.username;

        return garagem &&
          garagem.exposto !== null &&
          apelido &&
          pontos >= pontosMinimos &&
          pontos <= pontosMaximos
          ? [
              {
                usuarioId: usuario.id,
                apelido,
                pontos,
                garagem: structuredClone(garagem),
                inventario: structuredClone(carteira?.inventario ?? null),
              },
            ]
          : [];
      })
      .slice(0, limite);
  }

  async ranking(limite: number) {
    return this.usuarios()
      .filter((usuario) => usuario.emailVerified)
      .flatMap((usuario) => {
        const carteira = this.carteiras.carteiras.get(usuario.id);
        const apelido = usuario.displayUsername ?? usuario.username;

        return carteira && apelido && carteira.corridasValendo > 0
          ? [
              {
                apelido,
                pontos: carteira.pontos,
                vitorias: carteira.vitorias,
                corridas: carteira.corridasValendo,
              },
            ]
          : [];
      })
      .sort((a, b) => b.pontos - a.pontos || b.vitorias - a.vitorias)
      .slice(0, limite);
  }

  async perfil(apelido: string, limite: number) {
    const dono = this.usuarios().find(
      (usuario) => usuario.emailVerified && usuario.username === apelido.toLowerCase(),
    );

    if (!dono) {
      return null;
    }

    const carteira = this.carteiras.carteiras.get(dono.id);
    const historico = this.corridas
      .filter((corrida) => corrida.pilotoId === dono.id || corrida.adversarioId === dono.id)
      .sort((a, b) => b.criadaEm.getTime() - a.criadaEm.getTime())
      .slice(0, limite)
      .map((corrida) => {
        const largou = corrida.pilotoId === dono.id;
        return {
          id: corrida.id,
          tipo: corrida.tipo,
          criadaEm: corrida.criadaEm.toISOString(),
          circuito: corrida.circuito,
          contra: this.apelido(largou ? corrida.adversarioId : corrida.pilotoId),
          venceu: largou ? corrida.vencedor === 0 : corrida.vencedor !== 0,
          largou,
          pontos: corrida.pontos,
        };
      });

    return {
      pontos: carteira?.pontos ?? 0,
      vitorias: carteira?.vitorias ?? 0,
      corridas: carteira?.corridasValendo ?? 0,
      historico,
    };
  }

  async candidatoDoPerfil(apelido: string) {
    const dono = this.usuarios().find((usuario) => usuario.username === apelido.toLowerCase());

    if (!dono) {
      return null;
    }

    const todos = await this.candidatos({
      excluir: '',
      pontosMinimos: 0,
      pontosMaximos: Number.MAX_SAFE_INTEGER,
      limite: Number.MAX_SAFE_INTEGER,
    });

    return todos.find((item) => item.usuarioId === dono.id) ?? null;
  }

  async dupla(a: string, b: string, desde: Date) {
    const daDupla = this.corridas.filter(
      (corrida) =>
        corrida.tipo === 'desafio' &&
        ((corrida.pilotoId === a && corrida.adversarioId === b) ||
          (corrida.pilotoId === b && corrida.adversarioId === a)),
    );
    const vitoriasDeA = daDupla.filter(
      (corrida) => (corrida.pilotoId === a) === (corrida.vencedor === 0),
    ).length;

    return {
      vitoriasDeA,
      vitoriasDeB: daDupla.length - vitoriasDeA,
      recentes: daDupla.filter((corrida) => corrida.criadaEm >= desde).length,
    };
  }

  async guardarTentativa(tentativa: TentativaDaSemana) {
    this.tentativasDaSemana.push({ ...tentativa, criadaEm: new Date() });
  }

  async tentativas(semana: string, usuarioId: string) {
    return this.tentativasDaSemana
      .filter((item) => item.semana === semana && item.usuarioId === usuarioId)
      .map(({ criadaEm: _, ...item }) => item);
  }

  async rankingDaSemana(semana: string, limite: number) {
    const melhores = new Map<string, TentativaDaSemana>();
    for (const item of this.tentativasDaSemana.filter((t) => t.semana === semana)) {
      const atual = melhores.get(item.usuarioId);
      if (!atual || compararTentativas(item, atual) < 0) melhores.set(item.usuarioId, item);
    }
    return [...melhores.values()]
      .flatMap((item) => {
        const apelido = this.apelido(item.usuarioId);
        return apelido
          ? [
              {
                usuarioId: item.usuarioId,
                apelido,
                posicao: item.posicao,
                diferenca: item.diferenca,
                carro: item.carro,
              },
            ]
          : [];
      })
      .sort(compararTentativas)
      .slice(0, limite);
  }

  async premiarSemana(semana: string) {
    if (this.semanasPremiadas.has(semana)) return false;
    this.semanasPremiadas.add(semana);
    return true;
  }

  async carreiraAtiva(usuarioId: string) {
    const carreira = this.carreiras.find((item) => item.usuarioId === usuarioId && !item.terminada);
    return carreira ? structuredClone(carreira) : null;
  }

  async criarCarreira(nova: NovaCarreira) {
    const carreira: CarreiraGuardada = {
      ...structuredClone(nova),
      id: randomUUID(),
      gp: 0,
      pontos: {},
      nomes: {},
      resultados: [],
      objetivo: null,
      terminada: false,
      posicaoFinal: null,
      divisao: nova.divisao ?? 'f1',
      promocao: 'nenhuma',
      criadaEm: new Date(),
      terminadaEm: null,
    };
    this.carreiras.push(carreira);
    return structuredClone(carreira);
  }

  async atualizarCarreira(carreira: CarreiraGuardada) {
    const indice = this.carreiras.findIndex((item) => item.id === carreira.id);
    if (indice >= 0) this.carreiras[indice] = structuredClone(carreira);
  }

  async jornada(usuarioId: string) {
    const guardada = this.jornadas.get(usuarioId);
    return guardada ? structuredClone(guardada) : null;
  }

  async guardarJornada(usuarioId: string, jornada: JornadaGuardada) {
    this.jornadas.set(usuarioId, structuredClone(jornada));
  }

  async rivalDoApelido(apelido: string) {
    const dono = this.usuarios().find(
      (usuario) => usuario.emailVerified && usuario.username === apelido.toLowerCase(),
    );
    return (dono && structuredClone(this.jornadas.get(dono.id)?.rival)) ?? null;
  }

  async xpDoApelido(apelido: string) {
    const dono = this.usuarios().find(
      (usuario) => usuario.emailVerified && usuario.username === apelido.toLowerCase(),
    );
    return (dono && (await this.progresso(dono.id))?.xp) ?? 0;
  }

  async guardarEmAndamento(usuarioId: string, id: string, dados: unknown) {
    this.emAndamentoPorUsuario.set(usuarioId, { id, dados: structuredClone(dados) });
  }

  async emAndamento(usuarioId: string) {
    const guardada = this.emAndamentoPorUsuario.get(usuarioId);
    return guardada ? structuredClone(guardada) : null;
  }

  async apagarEmAndamento(usuarioId: string, id: string) {
    if (this.emAndamentoPorUsuario.get(usuarioId)?.id === id) {
      this.emAndamentoPorUsuario.delete(usuarioId);
    }
  }

  async progresso(usuarioId: string) {
    const guardado = this.progressos.get(usuarioId);
    return guardado ? structuredClone(guardado) : null;
  }

  async guardarProgresso(usuarioId: string, progresso: ProgressoGuardado) {
    this.progressos.set(usuarioId, structuredClone(progresso));
  }

  async campeoes(limite: number) {
    return this.carreiras
      .filter((item) => item.terminada && item.posicaoFinal !== null && item.terminadaEm)
      .flatMap((item) => {
        const apelido = this.apelido(item.usuarioId);
        return apelido
          ? [
              {
                apelido,
                carro: item.carro,
                pontos: item.pontos.voce ?? 0,
                posicao: item.posicaoFinal ?? 0,
                vitorias: item.resultados.filter((gp) => gp.posicao === 1).length,
                terminadaEm: item.terminadaEm as Date,
              },
            ]
          : [];
      })
      .sort(
        (a, b) =>
          a.posicao - b.posicao ||
          b.pontos - a.pontos ||
          b.terminadaEm.getTime() - a.terminadaEm.getTime(),
      )
      .slice(0, limite);
  }

  async criarDesafio(desafio: NovoDesafio) {
    this.desafios.set(desafio.codigo, { ...structuredClone(desafio), criadoEm: new Date() });
  }

  async buscarDesafio(codigo: string) {
    const desafio = this.desafios.get(codigo);

    return desafio
      ? { ...structuredClone(desafio), criador: this.apelido(desafio.criadorId) }
      : null;
  }
}
