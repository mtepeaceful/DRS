import type { CorridaContadaDTO, EventoDaCorridaDTO, MotivoDeIncidente } from '@drs/contracts';
import type { Idioma } from '../../shared/i18n/idioma';

type Incidente = Extract<EventoDaCorridaDTO, { tipo: 'incidente' }>;
type Punicao = NonNullable<Incidente['punicao']>;

const MOTIVOS: Record<Idioma, Record<Exclude<MotivoDeIncidente, 'outro'>, string>> = {
  pt: {
    toque: 'toque',
    'limites-de-pista': 'limites de pista',
    'vantagem-fora-da-pista': 'vantagem ao sair da pista',
    'forcar-para-fora': 'forçar outro piloto para fora',
    'velocidade-no-box': 'excesso de velocidade no pit lane',
    'saida-insegura': 'saída insegura do box',
    'queima-de-largada': 'queima de largada',
    'bandeira-amarela': 'desrespeito à bandeira amarela',
    atrapalhar: 'atrapalhar outro piloto',
    procedimento: 'procedimento da direção de prova',
  },
  en: {
    toque: 'collision',
    'limites-de-pista': 'track limits',
    'vantagem-fora-da-pista': 'gaining an advantage off track',
    'forcar-para-fora': 'forcing another driver off',
    'velocidade-no-box': 'speeding in the pit lane',
    'saida-insegura': 'unsafe release',
    'queima-de-largada': 'jump start',
    'bandeira-amarela': 'yellow flag infringement',
    atrapalhar: 'impeding another driver',
    procedimento: 'race director’s procedure',
  },
};

const FRASES = {
  pt: {
    'safety-car': 'Safety car',
    'safety-car-virtual': 'Safety car virtual',
    'bandeira-vermelha': 'Bandeira vermelha',
    ate: (volta: number) => `até a volta ${volta}`,
    advertencia: 'Bandeira preta e branca (última advertência)',
    curva: (n: number) => `na curva ${n}`,
    desfechos: {
      anotado: 'Só anotado pela direção de prova',
      'em-investigacao': 'Ficou em investigação',
      'sem-punicao': 'Investigado, sem punição',
      'depois-da-corrida': 'Investigação depois da corrida',
    },
    punicoes: {
      tempo: (s: number | null) => `${s ?? ''} s de punição`,
      'drive-through': () => 'Passagem pelo pit lane',
      'stop-go': (s: number | null) => `Parada de punição${s ? ` de ${s} s` : ''}`,
      outra: () => 'Punição',
    } satisfies Record<Punicao['tipo'], (segundos: number | null) => string>,
    para: (nome: string) => ` para ${nome}`,
    cumprida: (volta: number) => `, cumprida na volta ${volta}`,
    incidente: 'incidente',
  },
  en: {
    'safety-car': 'Safety car',
    'safety-car-virtual': 'Virtual safety car',
    'bandeira-vermelha': 'Red flag',
    ate: (volta: number) => `until lap ${volta}`,
    advertencia: 'Black and white flag (final warning)',
    curva: (n: number) => `at turn ${n}`,
    desfechos: {
      anotado: 'Only noted by race control',
      'em-investigacao': 'Left under investigation',
      'sem-punicao': 'Investigated, no penalty',
      'depois-da-corrida': 'Investigated after the race',
    },
    punicoes: {
      tempo: (s: number | null) => `${s ?? ''}s penalty`,
      'drive-through': () => 'Drive-through penalty',
      'stop-go': (s: number | null) => `Stop-go penalty${s ? ` of ${s}s` : ''}`,
      outra: () => 'Penalty',
    } satisfies Record<Punicao['tipo'], (segundos: number | null) => string>,
    para: (nome: string) => ` for ${nome}`,
    cumprida: (volta: number) => `, served on lap ${volta}`,
    incidente: 'incident',
  },
};

export interface EventoContado {
  marca: 'interrupcao' | 'vermelha' | 'advertencia' | 'punicao' | 'caso';
  volta: number | null;
  titulo: string;
  detalhe: string | null;
}

function maiuscula(texto: string) {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/** O texto de cada acontecimento, no idioma da página. */
export function contarEvento(
  evento: EventoDaCorridaDTO,
  pilotos: CorridaContadaDTO['pilotos'],
  idioma: Idioma,
): EventoContado {
  const f = FRASES[idioma];
  const nome = (numero: number) =>
    pilotos.find((piloto) => piloto.numero === numero)?.nome ?? `#${numero}`;

  if (evento.tipo === 'advertencia') {
    return {
      marca: 'advertencia',
      volta: evento.volta,
      titulo: nome(evento.numero),
      detalhe: f.advertencia,
    };
  }

  if (evento.tipo !== 'incidente') {
    return {
      marca: evento.tipo === 'bandeira-vermelha' ? 'vermelha' : 'interrupcao',
      volta: evento.volta,
      titulo: f[evento.tipo],
      detalhe: evento.ate !== null && evento.ate > evento.volta ? f.ate(evento.ate) : null,
    };
  }

  const motivo =
    evento.motivo === 'outro'
      ? (evento.original?.toLowerCase() ?? f.incidente)
      : evento.motivo
        ? MOTIVOS[idioma][evento.motivo]
        : f.incidente;
  const { punicao } = evento;

  return {
    marca: punicao ? 'punicao' : 'caso',
    volta: evento.volta,
    titulo: `${new Intl.ListFormat(idioma, { type: 'conjunction' }).format(evento.carros.map(nome))}: ${motivo}${
      evento.curva ? ` ${f.curva(evento.curva)}` : ''
    }`,
    detalhe: punicao
      ? maiuscula(f.punicoes[punicao.tipo](punicao.segundos)) +
        (evento.carros.length > 1 ? f.para(nome(punicao.numero)) : '') +
        (punicao.cumpridaNaVolta ? f.cumprida(punicao.cumpridaNaVolta) : '')
      : evento.desfecho === 'punicao'
        ? null
        : f.desfechos[evento.desfecho],
  };
}
