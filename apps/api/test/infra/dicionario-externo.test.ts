import { afterEach, describe, expect, it, vi } from 'vitest';
import { FonteCircuitosJolpica } from '../../src/infra/f1/fonte-circuitos-jolpica.js';
import { FonteEquipesJolpica } from '../../src/infra/f1/fonte-equipes-jolpica.js';
import { buscarJsonSeExistir, FonteIndisponivel } from '../../src/infra/http-externo.js';
import { EnciclopediaWikimedia } from '../../src/infra/wiki/enciclopedia-wikimedia.js';
import { z } from 'zod';

vi.mock('node:timers/promises', () => ({ setTimeout: async () => undefined }));

afterEach(() => vi.restoreAllMocks());

function responder(resposta: (url: URL) => Response) {
  const pedidos: URL[] = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (entrada) => {
    const url = new URL(String(entrada));
    pedidos.push(url);

    return resposta(url);
  });

  return pedidos;
}

describe('buscarJsonSeExistir', () => {
  it('devolve nulo só quando a página não existe', async () => {
    responder((url) =>
      url.pathname === '/ausente'
        ? new Response(null, { status: 404 })
        : new Response(null, { status: 500 }),
    );

    await expect(
      buscarJsonSeExistir('https://exemplo.org/ausente', z.object({})),
    ).resolves.toBeNull();
    await expect(buscarJsonSeExistir('https://exemplo.org/quebrada', z.object({}))).rejects.toThrow(
      FonteIndisponivel,
    );
  });
});

describe('FonteEquipesJolpica', () => {
  it('percorre todas as páginas e guarda o artigo da Wikipédia de cada equipe', async () => {
    const pedidos = responder((url) => {
      const offset = Number(url.searchParams.get('offset'));
      const equipes =
        offset === 0
          ? [
              {
                constructorId: 'team_lotus',
                name: 'Team Lotus',
                nationality: 'British',
                url: 'http://en.wikipedia.org/wiki/Team_Lotus',
              },
            ]
          : [{ constructorId: 'emw', name: 'EMW', nationality: 'East German' }];

      return Response.json({
        MRData: { total: '101', ConstructorTable: { Constructors: equipes } },
      });
    });

    const equipes = await new FonteEquipesJolpica().listar();

    expect(equipes).toEqual([
      { id: 'team_lotus', nome: 'Team Lotus', pais: 'GB', wikipedia: 'Team Lotus' },
      { id: 'emw', nome: 'EMW', pais: null, wikipedia: null },
    ]);
    expect(pedidos).toHaveLength(2);
  });

  it('soma os pódios e lista as temporadas da equipe', async () => {
    const totais: Record<string, string> = {
      'races.json': '395',
      '1.json': '45',
      '2.json': '35',
      '3.json': '27',
      'results.json': '107',
    };
    responder((url) => {
      if (url.pathname.endsWith('/seasons.json')) {
        return Response.json({
          MRData: { SeasonTable: { Seasons: [{ season: '1958' }, { season: '1994' }] } },
        });
      }

      const arquivo = url.pathname.includes('/grid/1/')
        ? 'results.json'
        : (url.pathname.split('/').pop() ?? '');

      return Response.json({ MRData: { total: totais[arquivo] } });
    });

    expect(await new FonteEquipesJolpica().numeros('team_lotus')).toEqual({
      temporadas: [1958, 1994],
      corridas: 395,
      vitorias: 45,
      podios: 107,
      poles: 107,
    });
  });
});

describe('EnciclopediaWikimedia', () => {
  function wikidata(entidades: Record<string, unknown>) {
    return Response.json({ entities: entidades });
  }

  it('usa fundador e sede da empresa-mãe quando a equipe não tem', async () => {
    responder((url) => {
      if (url.hostname === 'www.wikidata.org') {
        const ids = url.searchParams.get('ids');

        if (url.searchParams.get('titles')) {
          return wikidata({
            Q169898: {
              claims: {
                P749: [{ mainsnak: { datavalue: { value: { id: 'Q27586' } } } }],
                P571: [{ mainsnak: { datavalue: { value: { time: '+1929-01-01T00:00:00Z' } } } }],
              },
              sitelinks: { ptwiki: { title: 'Scuderia Ferrari' } },
            },
          });
        }

        if (ids === 'Q27586') {
          return wikidata({
            Q27586: {
              claims: {
                P112: [{ mainsnak: { datavalue: { value: { id: 'Q181282' } } } }],
                P159: [{ mainsnak: { datavalue: { value: { id: 'Q100060' } } } }],
              },
            },
          });
        }

        return wikidata({
          Q181282: { labels: { pt: { value: 'Enzo Ferrari' } } },
          Q100060: { labels: { en: { value: 'Maranello' } } },
        });
      }

      return Response.json({
        extract: 'A Scuderia Ferrari é a equipe mais antiga em atividade.',
        content_urls: { desktop: { page: 'https://pt.wikipedia.org/wiki/Scuderia_Ferrari' } },
      });
    });

    expect(await new EnciclopediaWikimedia().verbete('Scuderia Ferrari')).toEqual({
      resumo: 'A Scuderia Ferrari é a equipe mais antiga em atividade.',
      fonte: 'https://pt.wikipedia.org/wiki/Scuderia_Ferrari',
      foto: null,
      fundacao: 1929,
      fundadores: ['Enzo Ferrari'],
      sede: 'Maranello',
    });
  });

  it('cai para a Wikipédia em inglês quando não há artigo em português', async () => {
    const pedidos = responder((url) => {
      if (url.hostname === 'www.wikidata.org') {
        return wikidata({
          Q1: {
            claims: {
              P1619: [{ mainsnak: { datavalue: { value: { time: '+1922-00-00T00:00:00Z' } } } }],
            },
            sitelinks: {},
          },
        });
      }

      return Response.json({
        extract: 'EMW was an East German team.',
        content_urls: { desktop: { page: 'https://en.wikipedia.org/wiki/EMW' } },
      });
    });

    const verbete = await new EnciclopediaWikimedia().verbete('EMW');

    expect(verbete).toMatchObject({
      resumo: 'EMW was an East German team.',
      fundacao: 1922,
      fundadores: [],
      sede: null,
    });
    expect(pedidos.map((url) => url.hostname)).toEqual(['www.wikidata.org', 'en.wikipedia.org']);
  });

  it('em inglês, usa a Wikipédia em inglês mesmo havendo artigo em português', async () => {
    const pedidos = responder((url) => {
      if (url.hostname === 'www.wikidata.org') {
        return wikidata({ Q1: { sitelinks: { ptwiki: { title: 'Ayrton Senna' } } } });
      }

      return Response.json({
        extract: `Texto de ${url.hostname}`,
        content_urls: { desktop: { page: `https://${url.hostname}/wiki/Ayrton_Senna` } },
      });
    });

    const verbete = await new EnciclopediaWikimedia().verbete('Ayrton Senna', 'en');

    expect(verbete?.resumo).toBe('Texto de en.wikipedia.org');
    expect(pedidos.map((url) => url.hostname)).toEqual(['www.wikidata.org', 'en.wikipedia.org']);
  });

  it('em inglês, cai para a Wikipédia em português quando não há artigo em inglês', async () => {
    const pedidos = responder((url) => {
      if (url.hostname === 'www.wikidata.org') {
        return wikidata({ Q1: { sitelinks: { ptwiki: { title: 'Piloto' } } } });
      }

      if (url.hostname === 'en.wikipedia.org') {
        return new Response(null, { status: 404 });
      }

      return Response.json({
        extract: 'Texto em português.',
        content_urls: { desktop: { page: 'https://pt.wikipedia.org/wiki/Piloto' } },
      });
    });

    const verbete = await new EnciclopediaWikimedia().verbete('Piloto', 'en');

    expect(verbete?.resumo).toBe('Texto em português.');
    expect(pedidos.map((url) => url.hostname)).toEqual([
      'www.wikidata.org',
      'en.wikipedia.org',
      'pt.wikipedia.org',
    ]);
  });
});

describe('FonteCircuitosJolpica', () => {
  it('lista os circuitos com coordenadas e o artigo da Wikipédia', async () => {
    responder(() =>
      Response.json({
        MRData: {
          total: '1',
          CircuitTable: {
            Circuits: [
              {
                circuitId: 'monza',
                circuitName: 'Autodromo Nazionale di Monza',
                url: 'https://en.wikipedia.org/wiki/Monza_Circuit',
                Location: { lat: '45.6156', long: '9.28111', locality: 'Monza', country: 'Italy' },
              },
            ],
          },
        },
      }),
    );

    expect(await new FonteCircuitosJolpica().listar()).toEqual([
      {
        id: 'monza',
        nome: 'Autodromo Nazionale di Monza',
        cidade: 'Monza',
        pais: 'Italy',
        latitude: 45.6156,
        longitude: 9.28111,
        wikipedia: 'Monza Circuit',
      },
    ]);
  });

  it('junta os vencedores de todas as páginas', async () => {
    const pedidos = responder((url) => {
      const offset = Number(url.searchParams.get('offset'));

      return Response.json({
        MRData: {
          total: '101',
          RaceTable: {
            Races: [
              {
                season: String(offset === 0 ? 1950 : 2025),
                round: '14',
                raceName: 'Italian Grand Prix',
                Results: [
                  {
                    Driver: { givenName: 'Nino', familyName: offset === 0 ? 'Farina' : 'Norris' },
                    Constructor: { name: offset === 0 ? 'Alfa Romeo' : 'McLaren' },
                  },
                ],
              },
            ],
          },
        },
      });
    });

    const vitorias = await new FonteCircuitosJolpica().vencedores('monza');

    expect(vitorias.map((v) => [v.ano, v.piloto, v.equipe])).toEqual([
      [1950, 'Nino Farina', 'Alfa Romeo'],
      [2025, 'Nino Norris', 'McLaren'],
    ]);
    expect(pedidos.map((url) => url.pathname)).toEqual([
      '/ergast/f1/circuits/monza/results/1.json',
      '/ergast/f1/circuits/monza/results/1.json',
    ]);
  });
});

describe('EnciclopediaWikimedia · fotos', () => {
  function simular(miniatura: string) {
    return responder((url) => {
      if (url.hostname === 'www.wikidata.org') {
        return Response.json({ entities: { Q1: { claims: {}, sitelinks: {} } } });
      }

      if (url.hostname === 'commons.wikimedia.org') {
        return Response.json({
          query: {
            pages: {
              '1': {
                imageinfo: [
                  {
                    extmetadata: {
                      Artist: { value: '<a href="//flickr.com/x">Martin Lee</a> from London' },
                      LicenseShortName: { value: 'CC BY-SA 2.0' },
                    },
                  },
                ],
              },
            },
          },
        });
      }

      return Response.json({
        extract: 'Piloto brasileiro.',
        content_urls: { desktop: { page: 'https://en.wikipedia.org/wiki/Ayrton_Senna' } },
        thumbnail: { source: miniatura },
      });
    });
  }

  it('usa a miniatura que a Wikipédia devolve, com autor e licença', async () => {
    const pedidos = simular(
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/13/Senna_1993.jpg/330px-Senna_1993.jpg?utm_source=pt.wikipedia.org',
    );

    const verbete = await new EnciclopediaWikimedia().verbete('Ayrton Senna');

    expect(verbete?.foto).toEqual({
      url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/13/Senna_1993.jpg/330px-Senna_1993.jpg',
      pagina: 'https://commons.wikimedia.org/wiki/File:Senna_1993.jpg',
      autor: 'Martin Lee from London',
      licenca: 'CC BY-SA 2.0',
    });
    expect(
      pedidos.find((url) => url.hostname === 'commons.wikimedia.org')?.searchParams.get('titles'),
    ).toBe('File:Senna_1993.jpg');
  });

  it('mantém os mapas em SVG com o idioma no nome', async () => {
    simular(
      'https://upload.wikimedia.org/wikipedia/commons/thumb/f/f8/Monza_track_map.svg/langpt-330px-Monza_track_map.svg.png',
    );

    const verbete = await new EnciclopediaWikimedia().verbete('Monza');

    expect(verbete?.foto?.url).toBe(
      'https://upload.wikimedia.org/wikipedia/commons/thumb/f/f8/Monza_track_map.svg/langpt-330px-Monza_track_map.svg.png',
    );
  });

  it('busca só a foto com o resumo em inglês, sem consultar o Wikidata', async () => {
    const pedidos = simular(
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/13/Senna_1993.jpg/330px-Senna_1993.jpg',
    );

    const foto = await new EnciclopediaWikimedia().foto('Ayrton Senna');

    expect(foto?.url).toBe(
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/13/Senna_1993.jpg/330px-Senna_1993.jpg',
    );
    expect(pedidos.map((url) => url.hostname)).toEqual([
      'en.wikipedia.org',
      'commons.wikimedia.org',
    ]);
  });

  it('usa a foto escolhida à mão no lugar da do artigo, no grid e na história', async () => {
    const pedidos = simular(
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/11/Hamilton_antiga.jpg/330px-Hamilton_antiga.jpg',
    );
    const enciclopedia = new EnciclopediaWikimedia();

    const foto = await enciclopedia.foto('Lewis_Hamilton');
    const verbete = await enciclopedia.verbete('Lewis Hamilton');

    expect(foto?.pagina).toBe(
      'https://commons.wikimedia.org/wiki/File:2025_Japan_GP_-_Ferrari_-_Lewis_Hamilton_-_Fanzone_Stage_(cropped).jpg',
    );
    expect(verbete?.foto).toEqual(foto);
    expect(pedidos.filter((url) => url.hostname === 'en.wikipedia.org')).toHaveLength(1);
  });

  it('usa a mesma foto do artigo em inglês nos dois idiomas', async () => {
    responder((url) => {
      if (url.hostname === 'www.wikidata.org') {
        return Response.json({
          entities: { Q1: { claims: {}, sitelinks: { ptwiki: { title: 'Ayrton Senna' } } } },
        });
      }

      if (url.hostname === 'commons.wikimedia.org') {
        return Response.json({ query: { pages: {} } });
      }

      const arquivo = url.hostname === 'pt.wikipedia.org' ? 'Senna_1989.jpg' : 'Senna_1993.jpg';

      return Response.json({
        extract: `Texto de ${url.hostname}`,
        content_urls: { desktop: { page: `https://${url.hostname}/wiki/Ayrton_Senna` } },
        thumbnail: {
          source: `https://upload.wikimedia.org/wikipedia/commons/thumb/1/13/${arquivo}/330px-${arquivo}`,
        },
      });
    });

    const enciclopedia = new EnciclopediaWikimedia();
    const [emPortugues, emIngles] = [
      await enciclopedia.verbete('Ayrton Senna', 'pt'),
      await enciclopedia.verbete('Ayrton Senna', 'en'),
    ];

    expect(emPortugues?.resumo).toBe('Texto de pt.wikipedia.org');
    expect(emPortugues?.foto?.pagina).toBe(
      'https://commons.wikimedia.org/wiki/File:Senna_1993.jpg',
    );
    expect(emIngles?.foto).toEqual(emPortugues?.foto);
  });

  it('mantém o texto em português quando o artigo em inglês falha', async () => {
    responder((url) => {
      if (url.hostname === 'www.wikidata.org') {
        return Response.json({
          entities: { Q1: { claims: {}, sitelinks: { ptwiki: { title: 'Piloto' } } } },
        });
      }

      if (url.hostname === 'en.wikipedia.org') {
        return new Response(null, { status: 500 });
      }

      return Response.json({
        extract: 'Texto em português.',
        content_urls: { desktop: { page: 'https://pt.wikipedia.org/wiki/Piloto' } },
      });
    });

    const verbete = await new EnciclopediaWikimedia().verbete('Piloto', 'pt');

    expect(verbete).toMatchObject({ resumo: 'Texto em português.', foto: null });
  });

  it('recusa imagem que não está no Commons, como as de uso justo', async () => {
    const pedidos = simular(
      'https://upload.wikimedia.org/wikipedia/en/thumb/a/ab/Logo.png/330px-Logo.png',
    );

    const verbete = await new EnciclopediaWikimedia().verbete('Equipe');

    expect(verbete?.foto).toBeNull();
    expect(pedidos.some((url) => url.hostname === 'commons.wikimedia.org')).toBe(false);
  });
});
