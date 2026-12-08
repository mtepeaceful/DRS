import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { ListarPilotos } from '../../src/application/pilotos/listar-pilotos.js';
import { ObterPiloto } from '../../src/application/pilotos/obter-piloto.js';
import type { Equipe } from '../../src/domain/equipe.js';
import { PilotoNaoEncontrado } from '../../src/domain/erros.js';
import type { DadosPiloto } from '../../src/domain/piloto.js';
import {
  EquipeRepositoryEmMemoria,
  PilotoRepositoryEmMemoria,
} from '../../src/infra/memoria/repositorios-em-memoria.js';
import { dadosDaEquipe } from '../support/dados.js';

let equipes: EquipeRepositoryEmMemoria;
let pilotos: PilotoRepositoryEmMemoria;
let mclaren: Equipe;
let ferrari: Equipe;

function dados(sobrescrita: Partial<DadosPiloto> = {}): DadosPiloto {
  return {
    nome: 'Ayrton Senna',
    numero: 12,
    pais: 'BR',
    equipeId: mclaren.id,
    titulos: 3,
    ...sobrescrita,
  };
}

beforeEach(async () => {
  equipes = new EquipeRepositoryEmMemoria();
  pilotos = new PilotoRepositoryEmMemoria(equipes);
  mclaren = await equipes.criar(dadosDaEquipe('McLaren'));
  ferrari = await equipes.criar(dadosDaEquipe('Ferrari'));
});

describe('ListarPilotos', () => {
  beforeEach(async () => {
    await pilotos.criar(dados());
    await pilotos.criar(dados({ nome: 'Alain Prost', numero: 2 }));
    await pilotos.criar(dados({ nome: 'Charles Leclerc', numero: 16, equipeId: ferrari.id }));
  });

  it('pagina o resultado e informa o total', async () => {
    const pagina = await new ListarPilotos(pilotos).executar({ pagina: 2, porPagina: 2 });

    expect(pagina).toMatchObject({ total: 3, pagina: 2, porPagina: 2 });
    expect(pagina.itens.map((p) => p.nome)).toEqual(['Charles Leclerc']);
  });

  it('busca por nome do piloto ou da equipe', async () => {
    const listar = new ListarPilotos(pilotos);

    const porNome = await listar.executar({ busca: 'prost', pagina: 1, porPagina: 10 });
    const porEquipe = await listar.executar({ busca: 'ferrari', pagina: 1, porPagina: 10 });

    expect(porNome.itens.map((p) => p.nome)).toEqual(['Alain Prost']);
    expect(porEquipe.itens.map((p) => p.nome)).toEqual(['Charles Leclerc']);
  });

  it('trata busca só com espaços como busca vazia', async () => {
    const pagina = await new ListarPilotos(pilotos).executar({
      busca: '   ',
      pagina: 1,
      porPagina: 10,
    });

    expect(pagina.total).toBe(3);
  });
});

describe('ObterPiloto', () => {
  it('obtém um piloto pelo id', async () => {
    const criado = await pilotos.criar(dados());

    await expect(new ObterPiloto(pilotos).executar(criado.id)).resolves.toEqual(criado);
  });

  it('falha ao obter um piloto que não existe', async () => {
    await expect(new ObterPiloto(pilotos).executar(randomUUID())).rejects.toThrow(
      PilotoNaoEncontrado,
    );
  });
});
