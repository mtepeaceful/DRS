import { campeoesDaTemporada } from '../campeonato/campeoes-da-temporada.js';
import type { CampeoesRepository } from '../ports/campeoes-repository.js';
import type { FonteDoCampeonato } from '../ports/fonte-do-campeonato.js';
import type { Campeao, FonteDaHistoria } from '../ports/fonte-da-historia.js';

/** Sigla e nacionalidade do campeão mudam pouco: basta buscar de novo a cada hora. */
const VALIDADE_DOS_DADOS_DO_PILOTO_EM_MS = 60 * 60_000;

/**
 * Os campeões guardados mais o da temporada atual, assim que o título dele
 * está decidido. A história não precisa esperar o ano virar para registrar o
 * campeão. O banco continua só com temporadas encerradas: quem grava é o
 * CampeoesDaHistoria, com o repositório de verdade.
 */
export class CampeoesComTemporadaDecidida implements CampeoesRepository {
  private dadosDoPiloto: {
    chave: string;
    ate: number;
    sigla: string | null;
    pais: string | null;
  } | null = null;

  constructor(
    private readonly repositorio: CampeoesRepository,
    private readonly campeonato: Pick<FonteDoCampeonato, 'buscarCampeonato'>,
    private readonly historia: Pick<FonteDaHistoria, 'buscarCampeoes'>,
    private readonly relogio: () => Date = () => new Date(),
  ) {}

  guardar(campeoes: Campeao[]) {
    return this.repositorio.guardar(campeoes);
  }

  async listar(): Promise<Campeao[]> {
    const guardados = await this.repositorio.listar();
    const doAno = await this.campeaoDaTemporada().catch(() => null);

    if (!doAno || guardados.some((campeao) => campeao.ano === doAno.ano)) {
      return guardados;
    }

    return [...guardados, doAno];
  }

  private async campeaoDaTemporada(): Promise<Campeao | null> {
    const agora = this.relogio();
    const campeonato = await this.campeonato.buscarCampeonato(agora);
    const { piloto, construtor } = campeoesDaTemporada(campeonato);

    if (!piloto) {
      return null;
    }

    const { sigla, pais } = await this.siglaEPais(campeonato.ano, piloto.nome, agora);

    return {
      ano: campeonato.ano,
      sigla,
      piloto: piloto.nome,
      pais,
      equipe: piloto.equipe,
      pontos: piloto.pontos,
      vitorias: piloto.vitorias,
      construtor: construtor && {
        nome: construtor.nome,
        pontos: construtor.pontos,
        vitorias: construtor.vitorias,
      },
    };
  }

  /** A classificação do campeonato não traz sigla nem país; a fonte da história traz. */
  private async siglaEPais(ano: number, nome: string, agora: Date) {
    const chave = `${ano}:${nome}`;

    if (this.dadosDoPiloto?.chave === chave && this.dadosDoPiloto.ate > agora.getTime()) {
      return this.dadosDoPiloto;
    }

    const [daFonte] = await this.historia.buscarCampeoes([ano]).catch(() => []);
    const mesmoPiloto = daFonte?.piloto === nome;
    const dados = {
      chave,
      ate: agora.getTime() + VALIDADE_DOS_DADOS_DO_PILOTO_EM_MS,
      sigla: mesmoPiloto ? daFonte.sigla : null,
      pais: mesmoPiloto ? daFonte.pais : null,
    };

    if (daFonte) {
      this.dadosDoPiloto = dados;
    }

    return dados;
  }
}
