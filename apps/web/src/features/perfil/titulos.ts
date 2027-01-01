import type { Feito, IdDaBorda, IdDoTitulo } from '@drs/contracts';
import type { Idioma } from '../../shared/i18n/idioma';

export const NOMES_DOS_TITULOS: Record<Idioma, Record<IdDoTitulo, string>> = {
  pt: {
    novato: 'Novato',
    promessa: 'Promessa',
    titular: 'Titular',
    estrela: 'Estrela',
    campeao: 'Campeão',
    lenda: 'Lenda',
    vip: 'VIP',
    'vip-lenda': 'VIP Lendário',
    colecionador: 'Colecionador',
    mecanico: 'Mestre das peças',
    'rei-da-chuva': 'Rei da chuva',
  },
  en: {
    novato: 'Rookie',
    promessa: 'Prospect',
    titular: 'Race driver',
    estrela: 'Star',
    campeao: 'Champion',
    lenda: 'Legend',
    vip: 'VIP',
    'vip-lenda': 'Legendary VIP',
    colecionador: 'Collector',
    mecanico: 'Parts master',
    'rei-da-chuva': 'Rain king',
  },
};

export const NOMES_DAS_BORDAS: Record<Idioma, Record<IdDaBorda, string>> = {
  pt: {
    simples: 'Simples',
    bronze: 'Bronze',
    prata: 'Prata',
    ouro: 'Ouro',
    diamante: 'Diamante',
    vip: 'VIP',
    'vip-animada': 'VIP animada',
    'vip-lenda': 'VIP lendária',
    senna: 'Senna',
  },
  en: {
    simples: 'Plain',
    bronze: 'Bronze',
    prata: 'Silver',
    ouro: 'Gold',
    diamante: 'Diamond',
    vip: 'VIP',
    'vip-animada': 'Animated VIP',
    'vip-lenda': 'Legendary VIP',
    senna: 'Senna',
  },
};

/** Como ganhar o que vem de um feito, em poucas palavras. */
export const COMO_GANHAR: Record<Idioma, Record<Feito, string>> = {
  pt: {
    'dez-visuais': 'Junte 10 visuais',
    'peca-no-maximo': 'Leve 1 peça ao máximo',
    'token-do-senna': 'Ganhe o piloto Senna',
    'pintura-do-senna': 'Ganhe o carro do Senna',
    vip: 'VIP nível 1',
    'vip-3': 'VIP nível 3',
    'vip-6': 'VIP nível 6',
  },
  en: {
    'dez-visuais': 'Collect 10 looks',
    'peca-no-maximo': 'Max out 1 part',
    'token-do-senna': 'Win the Senna driver',
    'pintura-do-senna': 'Win the Senna car',
    vip: 'VIP level 1',
    'vip-3': 'VIP level 3',
    'vip-6': 'VIP level 6',
  },
};
