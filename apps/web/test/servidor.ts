import { gridDeReserva } from '@drs/contracts';
import type { EquipeDTO, PilotoDTO } from '@drs/contracts';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';

export const ferrari: EquipeDTO = {
  id: '6f1b0a3e-1c1f-4b7e-9a51-5c2b8f0e0001',
  nome: 'Ferrari',
  cor: '#ed1131',
  corSecundaria: '#ffffff',
};

export const mclaren: EquipeDTO = {
  id: '6f1b0a3e-1c1f-4b7e-9a51-5c2b8f0e0002',
  nome: 'McLaren',
  cor: '#f47600',
  corSecundaria: '#ffffff',
};

function piloto(numero: number, nome: string, equipe: EquipeDTO, titulos = 0): PilotoDTO {
  return {
    id: `0a7c3d52-8e4b-4f0a-b1c2-${String(numero).padStart(12, '0')}`,
    nome,
    numero,
    pais: 'GB',
    titulos,
    equipe,
    foto: null,
    criadoEm: '2026-11-01T12:00:00.000Z',
    atualizadoEm: '2026-11-01T12:00:00.000Z',
  };
}

const gridInicial = [
  piloto(44, 'Lewis Hamilton', ferrari, 7),
  piloto(16, 'Charles Leclerc', ferrari),
  piloto(1, 'Lando Norris', mclaren, 1),
  piloto(81, 'Oscar Piastri', mclaren),
];

export const banco = {
  equipes: [ferrari, mclaren],
  pilotos: [...gridInicial],
  reiniciar() {
    this.equipes = [ferrari, mclaren];
    this.pilotos = [...gridInicial];
  },
};

export const servidor = setupServer(
  http.get('*/api/equipes', () => HttpResponse.json(banco.equipes)),

  // O grid oficial da corrida: a reserva (todos os pilotos na média).
  http.get('*/api/corridas/grid', () => HttpResponse.json(gridDeReserva())),

  http.get('*/api/pilotos', ({ request }) => {
    const url = new URL(request.url);
    const busca = (url.searchParams.get('busca') ?? '').toLowerCase();
    const pagina = Number(url.searchParams.get('pagina') ?? 1);
    const porPagina = Number(url.searchParams.get('porPagina') ?? 10);
    const encontrados = banco.pilotos.filter(
      (p) => p.nome.toLowerCase().includes(busca) || p.equipe.nome.toLowerCase().includes(busca),
    );

    return HttpResponse.json({
      itens: encontrados.slice((pagina - 1) * porPagina, pagina * porPagina),
      total: encontrados.length,
      pagina,
      porPagina,
    });
  }),

  http.get('*/api/pilotos/:id/carreira', () => HttpResponse.json(null)),

  http.get('*/api/temporada/pilotos', () =>
    HttpResponse.json({ ano: 2026, rodadasDisputadas: 0, pilotos: [] }),
  ),

  http.get('*/api/calendario', () => HttpResponse.json([])),

  http.get('*/api/historia/equipes', () => HttpResponse.json([])),

  http.get('*/api/historia/:ano/:rodada/como-foi', () =>
    HttpResponse.json({ situacao: 'indisponivel', corrida: null, temporada: null }),
  ),

  http.get('*/api/circuitos', () => HttpResponse.json([])),

  http.get('*/api/historia/pilotos', () => HttpResponse.json([])),

  http.get('*/api/pilotos/:id', ({ params }) => {
    const encontrado = banco.pilotos.find((p) => p.id === params.id);

    return encontrado
      ? HttpResponse.json(encontrado)
      : HttpResponse.json(
          { codigo: 'PILOTO_NAO_ENCONTRADO', mensagem: 'Piloto não encontrado.' },
          { status: 404 },
        );
  }),
);
