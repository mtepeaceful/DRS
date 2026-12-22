import {
  type ComoFoiDTO,
  type CorridaContadaDTO,
  corridaContadaSchema,
  type ParadaDaTemporadaDTO,
  PRIMEIRO_ANO_DO_COMO_FOI,
} from '@drs/contracts';
import { EtapaNaoEncontrada } from '../../domain/erros.js';
import type { FonteDaCorridaContada } from '../ports/fonte-da-corrida-contada.js';
import type { FonteDaHistoria } from '../ports/fonte-da-historia.js';
import type { FonteDoCampeonato } from '../ports/fonte-do-campeonato.js';
import type { ReservaRepository } from '../ports/reserva-repository.js';
import { contarCorrida } from './contar-corrida.js';

const MINUTO = 60_000;
/** Uma corrida pode durar 3 h com interrupções; a fonte fecha os dados meia hora depois. */
const PRONTA_DEPOIS_DE_MS = 210 * MINUTO;
const DESCANSO_APOS_FALHA_MS = 10 * MINUTO;
const PARADAS_GUARDADAS_POR_GP = 5;
const PARADAS_NO_RANKING = 10;

interface EtapaDoAno {
  rodada: number;
  nome: string;
  data: Date;
}

type ParadasPorRodada = Record<string, ParadaDaTemporadaDTO[]>;

function chaveDaCorrida(ano: number, rodada: number) {
  return `corrida:v1:${ano}:${rodada}`;
}

function chaveDasParadas(ano: number) {
  return `corrida-paradas:v1:${ano}`;
}

function melhoresParadas(corrida: CorridaContadaDTO, { rodada, nome: gp }: EtapaDoAno) {
  return corrida.pilotos
    .flatMap(({ nome, equipe, cor, paradas }) =>
      paradas.flatMap(({ volta, parado }) =>
        parado === null ? [] : [{ rodada, gp, nome, equipe, cor, volta, parado }],
      ),
    )
    .toSorted((a, b) => a.parado - b.parado)
    .slice(0, PARADAS_GUARDADAS_POR_GP);
}

/**
 * Conta como foi cada corrida desde 2023. A fonte é lenta e limita as chamadas,
 * então cada GP é importado uma vez só, um por vez, e guardado no banco.
 */
export class ConsultarComoFoi {
  private fila: Promise<unknown> = Promise.resolve();
  private readonly importando = new Map<string, Promise<boolean>>();
  private readonly falhas = new Map<string, number>();

  constructor(
    private readonly campeonato: FonteDoCampeonato,
    private readonly historia: FonteDaHistoria,
    private readonly fonte: FonteDaCorridaContada | null,
    private readonly reserva: ReservaRepository | null,
    private readonly registrarFalha: (erro: unknown) => void = () => undefined,
  ) {}

  async consultar(ano: number, rodada: number, agora: Date): Promise<ComoFoiDTO> {
    if (!this.fonte || !this.reserva || ano < PRIMEIRO_ANO_DO_COMO_FOI) {
      return { situacao: 'indisponivel', corrida: null, temporada: null };
    }

    const etapas = await this.etapasDoAno(ano);
    const etapa = etapas.find((candidata) => candidata.rodada === rodada);

    if (!etapa) {
      throw new EtapaNaoEncontrada();
    }

    const corrida = await this.guardada(ano, rodada);

    if (corrida) {
      return {
        situacao: 'pronta',
        corrida,
        temporada: await this.temporada(ano, etapas, agora),
      };
    }

    const chave = chaveDaCorrida(ano, rodada);
    const emDescanso = agora.getTime() < (this.falhas.get(chave) ?? 0);

    if (emDescanso || !this.terminou(etapa, agora)) {
      return { situacao: 'indisponivel', corrida: null, temporada: null };
    }

    void this.importar(ano, etapa, agora);

    return { situacao: 'importando', corrida: null, temporada: null };
  }

  /** Importa os GPs já disputados do ano que ainda não estão no banco. */
  async importarPendentes(agora: Date): Promise<number> {
    if (!this.fonte || !this.reserva) {
      return 0;
    }

    let importadas = 0;
    const ano = agora.getUTCFullYear();

    for (const etapa of await this.etapasDoAno(ano)) {
      const descansando =
        agora.getTime() < (this.falhas.get(chaveDaCorrida(ano, etapa.rodada)) ?? 0);

      if (
        !descansando &&
        this.terminou(etapa, agora) &&
        !(await this.guardada(ano, etapa.rodada)) &&
        (await this.importar(ano, etapa, agora))
      ) {
        importadas++;
      }
    }

    return importadas;
  }

  private terminou(etapa: EtapaDoAno, agora: Date) {
    return agora.getTime() >= etapa.data.getTime() + PRONTA_DEPOIS_DE_MS;
  }

  private async etapasDoAno(ano: number): Promise<EtapaDoAno[]> {
    const calendario = await this.campeonato.buscarCalendario().catch(() => []);

    if (calendario.some(({ inicio }) => inicio.getUTCFullYear() === ano)) {
      return calendario.map(({ rodada, nome, inicio }) => ({ rodada, nome, data: inicio }));
    }

    const { corridas } = await this.historia.buscarTemporada(ano);

    return corridas.map(({ rodada, nome, data }) => ({ rodada, nome, data: new Date(data) }));
  }

  private async guardada(ano: number, rodada: number) {
    const lida = corridaContadaSchema.safeParse(
      await this.reserva?.ler(chaveDaCorrida(ano, rodada)),
    );

    return lida.success ? lida.data : null;
  }

  private async temporada(ano: number, etapas: EtapaDoAno[], agora: Date) {
    const porRodada = await this.paradasDoAno(ano);

    return {
      importadas: Object.keys(porRodada).length,
      disputadas: etapas.filter((etapa) => this.terminou(etapa, agora)).length,
      paradas: Object.values(porRodada)
        .flat()
        .toSorted((a, b) => a.parado - b.parado || a.rodada - b.rodada)
        .slice(0, PARADAS_NO_RANKING),
    };
  }

  private async paradasDoAno(ano: number): Promise<ParadasPorRodada> {
    return ((await this.reserva?.ler(chaveDasParadas(ano))) ?? {}) as ParadasPorRodada;
  }

  /** Entra na fila (uma corrida por vez); o mesmo GP nunca entra duas vezes. */
  private importar(ano: number, etapa: EtapaDoAno, agora: Date): Promise<boolean> {
    const chave = chaveDaCorrida(ano, etapa.rodada);
    const emAndamento = this.importando.get(chave);

    if (emAndamento) {
      return emAndamento;
    }

    const tarefa = this.fila
      .then(() => this.buscarEGuardar(ano, etapa))
      .catch((erro: unknown) => {
        this.registrarFalha(erro);

        return false;
      })
      .then((deuCerto) => {
        if (!deuCerto) {
          this.falhas.set(chave, agora.getTime() + DESCANSO_APOS_FALHA_MS);
        }

        this.importando.delete(chave);

        return deuCerto;
      });

    this.importando.set(chave, tarefa);
    this.fila = tarefa;

    return tarefa;
  }

  private async buscarEGuardar(ano: number, etapa: EtapaDoAno) {
    const bruta = await this.fonte?.buscar(ano, etapa.data);

    if (!bruta || bruta.resultado.length === 0 || !this.reserva) {
      return false;
    }

    const corrida = contarCorrida(bruta);
    // As paradas vão primeiro: com a corrida guardada, ninguém importa de novo.
    await this.reserva.guardar(chaveDasParadas(ano), {
      ...(await this.paradasDoAno(ano)),
      [etapa.rodada]: melhoresParadas(corrida, etapa),
    });
    await this.reserva.guardar(chaveDaCorrida(ano, etapa.rodada), corrida);

    return true;
  }
}
