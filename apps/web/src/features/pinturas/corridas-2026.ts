/**
 * As 23 corridas de 2026, na ordem em que aconteceram. Bahrein e Arábia
 * Saudita foram canceladas por causa da guerra no Oriente Médio, e a etapa
 * de outubro foi para Sepang, na Malásia (no papel, ainda "GP do Bahrein").
 * Fica fixa aqui: a temporada acabou e a página não depende da API.
 */
export interface Corrida {
  rodada: number;
  /** Dia da corrida (AAAA-MM-DD), o mesmo de `data` em tintas.ts. */
  data: string;
  pais: string;
  nome: { pt: string; en: string };
  circuito: string;
}

export const CORRIDAS_2026: readonly Corrida[] = [
  {
    rodada: 1,
    data: '2026-03-08',
    pais: 'AU',
    nome: { pt: 'GP da Austrália', en: 'Australian GP' },
    circuito: 'Melbourne',
  },
  {
    rodada: 2,
    data: '2026-03-15',
    pais: 'CN',
    nome: { pt: 'GP da China', en: 'Chinese GP' },
    circuito: 'Xangai',
  },
  {
    rodada: 3,
    data: '2026-03-29',
    pais: 'JP',
    nome: { pt: 'GP do Japão', en: 'Japanese GP' },
    circuito: 'Suzuka',
  },
  {
    rodada: 4,
    data: '2026-05-03',
    pais: 'US',
    nome: { pt: 'GP de Miami', en: 'Miami GP' },
    circuito: 'Miami',
  },
  {
    rodada: 5,
    data: '2026-05-24',
    pais: 'CA',
    nome: { pt: 'GP do Canadá', en: 'Canadian GP' },
    circuito: 'Montreal',
  },
  {
    rodada: 6,
    data: '2026-06-07',
    pais: 'MC',
    nome: { pt: 'GP de Mônaco', en: 'Monaco GP' },
    circuito: 'Monte Carlo',
  },
  {
    rodada: 7,
    data: '2026-06-14',
    pais: 'ES',
    nome: { pt: 'GP de Barcelona', en: 'Barcelona GP' },
    circuito: 'Barcelona',
  },
  {
    rodada: 8,
    data: '2026-06-28',
    pais: 'AT',
    nome: { pt: 'GP da Áustria', en: 'Austrian GP' },
    circuito: 'Spielberg',
  },
  {
    rodada: 9,
    data: '2026-07-05',
    pais: 'GB',
    nome: { pt: 'GP da Inglaterra', en: 'British GP' },
    circuito: 'Silverstone',
  },
  {
    rodada: 10,
    data: '2026-07-19',
    pais: 'BE',
    nome: { pt: 'GP da Bélgica', en: 'Belgian GP' },
    circuito: 'Spa-Francorchamps',
  },
  {
    rodada: 11,
    data: '2026-07-26',
    pais: 'HU',
    nome: { pt: 'GP da Hungria', en: 'Hungarian GP' },
    circuito: 'Budapeste',
  },
  {
    rodada: 12,
    data: '2026-08-23',
    pais: 'NL',
    nome: { pt: 'GP da Holanda', en: 'Dutch GP' },
    circuito: 'Zandvoort',
  },
  {
    rodada: 13,
    data: '2026-09-06',
    pais: 'IT',
    nome: { pt: 'GP da Itália', en: 'Italian GP' },
    circuito: 'Monza',
  },
  {
    rodada: 14,
    data: '2026-09-13',
    pais: 'ES',
    nome: { pt: 'GP da Espanha', en: 'Spanish GP' },
    circuito: 'Madri',
  },
  {
    rodada: 15,
    data: '2026-09-26',
    pais: 'AZ',
    nome: { pt: 'GP do Azerbaijão', en: 'Azerbaijan GP' },
    circuito: 'Baku',
  },
  {
    rodada: 16,
    data: '2026-10-04',
    pais: 'MY',
    nome: { pt: 'GP da Malásia', en: 'Malaysian GP' },
    circuito: 'Sepang',
  },
  {
    rodada: 17,
    data: '2026-10-11',
    pais: 'SG',
    nome: { pt: 'GP de Singapura', en: 'Singapore GP' },
    circuito: 'Marina Bay',
  },
  {
    rodada: 18,
    data: '2026-10-25',
    pais: 'US',
    nome: { pt: 'GP dos Estados Unidos', en: 'United States GP' },
    circuito: 'Austin',
  },
  {
    rodada: 19,
    data: '2026-11-01',
    pais: 'MX',
    nome: { pt: 'GP do México', en: 'Mexico City GP' },
    circuito: 'Cidade do México',
  },
  {
    rodada: 20,
    data: '2026-11-08',
    pais: 'BR',
    nome: { pt: 'GP de São Paulo', en: 'São Paulo GP' },
    circuito: 'Interlagos',
  },
  {
    rodada: 21,
    data: '2026-11-21',
    pais: 'US',
    nome: { pt: 'GP de Las Vegas', en: 'Las Vegas GP' },
    circuito: 'Las Vegas',
  },
  {
    rodada: 22,
    data: '2026-11-29',
    pais: 'QA',
    nome: { pt: 'GP do Catar', en: 'Qatar GP' },
    circuito: 'Lusail',
  },
  {
    rodada: 23,
    data: '2026-12-06',
    pais: 'AE',
    nome: { pt: 'GP de Abu Dhabi', en: 'Abu Dhabi GP' },
    circuito: 'Yas Marina',
  },
];
