import { describe, expect, it } from 'vitest';
import { ListarEquipes } from '../../src/application/equipes/listar-equipes.js';
import { EquipeRepositoryEmMemoria } from '../../src/infra/memoria/repositorios-em-memoria.js';
import { dadosDaEquipe } from '../support/dados.js';

describe('ListarEquipes', () => {
  it('lista as equipes em ordem alfabética', async () => {
    const equipes = new EquipeRepositoryEmMemoria();
    await equipes.criar(dadosDaEquipe('Williams'));
    await equipes.criar(dadosDaEquipe('Ferrari'));

    const lista = await new ListarEquipes(equipes).executar();

    expect(lista.map((e) => e.nome)).toEqual(['Ferrari', 'Williams']);
  });
});
