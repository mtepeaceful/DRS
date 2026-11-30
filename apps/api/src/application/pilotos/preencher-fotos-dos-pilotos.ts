import type { FonteDaHistoria } from '../ports/fonte-da-historia.js';
import type { GaleriaDeFotos } from '../ports/fonte-das-equipes.js';
import type { PilotoRepository } from '../ports/piloto-repository.js';
import { nomeComparavel } from './nome-comparavel.js';

// A foto do artigo muda quando a Wikipédia troca a imagem; conferir uma vez por dia basta.
export const CONFERIR_FOTOS_A_CADA_MS = 24 * 60 * 60_000;

export class PreencherFotosDosPilotos {
  constructor(
    private readonly pilotos: PilotoRepository,
    private readonly fonte: FonteDaHistoria,
    private readonly galeria: GaleriaDeFotos,
  ) {}

  async executar(agora = new Date()) {
    const paraConferir = await this.pilotos.listarFotosParaConferir(
      new Date(agora.getTime() - CONFERIR_FOTOS_A_CADA_MS),
    );

    if (paraConferir.length === 0) {
      return { guardadas: 0, semFoto: 0 };
    }

    const artigos = new Map(
      (await this.fonte.listarPilotos()).flatMap((piloto) =>
        piloto.wikipedia ? [[nomeComparavel(piloto.nome), piloto.wikipedia] as const] : [],
      ),
    );
    let guardadas = 0;
    let semFoto = 0;

    for (const piloto of paraConferir) {
      const artigo = artigos.get(nomeComparavel(piloto.nome));
      const foto = artigo ? await this.galeria.foto(artigo).catch(() => null) : null;

      if (foto?.licenca) {
        // Guarda mesmo sem mudança, para marcar a foto como conferida.
        await this.pilotos.guardarFoto(piloto.id, foto, agora);
        guardadas += foto.url === piloto.fotoUrl ? 0 : 1;
      } else if (!piloto.fotoUrl) {
        semFoto += 1;
      }
    }

    return { guardadas, semFoto };
  }
}
