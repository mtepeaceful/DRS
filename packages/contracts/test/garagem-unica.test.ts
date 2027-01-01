import { describe, expect, it } from 'vitest';
import {
  carroPorId,
  CARROS,
  ehCarroDeBau,
  fichaDoCarro,
  garagemVazia,
  montarDaColecao,
  organizarGaragem,
  usarAntigo,
  type CarroMontadoDTO,
} from '../src/index.js';

const carro = (nome: string, pecas: Record<string, string> = {}): CarroMontadoDTO => ({
  versao: 1,
  nome,
  base: { ano: 2026, equipe: 'mclaren' },
  pecas,
  pintura: null,
  volante: null,
});

describe('garagem de um cartão por carro', () => {
  it('escolhe o do perfil, depois o que corre, e guarda os outros como antigos', () => {
    const garagem = garagemVazia();
    garagem.vagas.splice(0, 3, carro('a'), carro('b'), carro('c'));
    expect(organizarGaragem(garagem).antigos).toHaveLength(2);
    garagem.exposto = 2;
    garagem.escalados = { F1: 1 };
    expect([...organizarGaragem(garagem).doCartao.values()]).toEqual([2]);
    garagem.exposto = null;
    expect([...organizarGaragem(garagem).doCartao.values()]).toEqual([1]);
  });

  it('usar um antigo passa o perfil e a escala para ele, sem apagar nada', () => {
    const garagem = garagemVazia();
    garagem.vagas.splice(0, 2, carro('a'), carro('b'));
    garagem.exposto = 0;
    garagem.escalados = { F1: 0 };
    const depois = usarAntigo(garagem, 1);
    expect(depois.exposto).toBe(1);
    expect(depois.escalados).toEqual({ F1: 1 });
    expect(depois.vagas.filter(Boolean)).toHaveLength(2);
    expect(organizarGaragem(depois).antigos).toEqual([0]);
  });

  it('só os carros de baú aceitam qualquer peça', () => {
    for (const { id, origem } of CARROS) expect(ehCarroDeBau(id)).toBe(origem === 'bau');
    const doSenna = carroPorId('carro:senna-mp4-4');
    const williams = carroPorId('carro:historico-fw35');
    if (!doSenna || !williams) throw new Error('carro sumiu');
    const pecas = { motor: 'fabrica', 'asa-dianteira': 'evolucao' };
    const livre = fichaDoCarro({ ...montarDaColecao(williams), pecas });
    const presa = fichaDoCarro({ ...carro('x', pecas), base: { ano: 2026, equipe: 'williams' } });
    expect(livre?.montagem['asa-dianteira']).toBe('evolucao');
    expect(presa?.montagem['asa-dianteira']).not.toBe('evolucao');
    expect(fichaDoCarro({ ...montarDaColecao(doSenna), pecas })?.montagem['asa-dianteira']).toBe(
      'evolucao',
    );
  });
});
