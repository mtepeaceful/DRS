import type { Olhar } from './PalcoDosAdesivos';

/** De onde a câmera mostra cada peça do kit (distâncias na escala de um F1). */
export const OLHAR_DA_PECA: Record<string, Olhar> = {
  bico: { angulo: 'tres-quartos', distancia: 6.4 },
  traseira: { angulo: 'traseira', distancia: 6.6 },
  volante: { angulo: 'banco', distancia: 4.2 },
  rodas: { angulo: 'lado', distancia: 5.4 },
};

/** De perto, no piloto (a distância é em metros: ele não muda de tamanho com o carro). */
export const OLHAR_DO_CAPACETE: Olhar = { angulo: 'capacete', distancia: 1.7 };

/** Os nomes das peças do kit (contracts/kit.ts) para quem joga. */
export const TEXTOS_DO_KIT = {
  pt: {
    pecas: 'Peças',
    nomes: { bico: 'Bico', traseira: 'Traseira', volante: 'Volante', rodas: 'Rodas' },
    opcoes: {
      'bico-largo': 'Largo',
      'bico-flecha': 'Flecha',
      'bico-asa': 'Com asa',
      'traseira-cheia': 'Cheia',
      'traseira-barra': 'Barra',
      'traseira-asa': 'Aerofólio',
      'volante-redondo': 'Redondo',
      'volante-borboleta': 'Borboleta',
      'volante-formula': 'Fórmula',
      'rodas-lisas': 'Lisas',
      'rodas-raios': '5 raios',
      'rodas-palitos': 'Raios finos',
    },
  },
  en: {
    pecas: 'Parts',
    nomes: { bico: 'Nose', traseira: 'Rear', volante: 'Wheel', rodas: 'Rims' },
    opcoes: {
      'bico-largo': 'Wide',
      'bico-flecha': 'Arrow',
      'bico-asa': 'Winged',
      'traseira-cheia': 'Full',
      'traseira-barra': 'Bar',
      'traseira-asa': 'Rear wing',
      'volante-redondo': 'Round',
      'volante-borboleta': 'Butterfly',
      'volante-formula': 'Formula',
      'rodas-lisas': 'Plain',
      'rodas-raios': '5-spoke',
      'rodas-palitos': 'Thin spokes',
    },
  },
} satisfies Record<
  string,
  { pecas: string; nomes: Record<string, string>; opcoes: Record<string, string> }
>;
