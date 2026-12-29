import { CARROS, categoriaNaPista } from './carros.js';
import { categoriaDaDivisao } from './categorias.js';
import { CIRCUITOS_DA_CORRIDA, type CircuitoDaCorrida } from './corrida.js';
import { type Clima } from './corrida-clima.js';
import { type CarroNaLargada, type CarroNaTela, carroNaTela } from './corrida-formatos.js';
import { carrosOficiais } from './corrida-da-garagem.js';
import { type Dificuldade, resolverRival } from './dificuldade.js';
import { type DivisaoDaCarreira, gridDaDivisao } from './divisoes.js';
import type { GridOficialDTO } from './grid-oficial.js';
import { temporadaDoRival } from './jornada.js';
import { ehVeiculo, veiculoPronto } from './veiculos.js';

/** Os pilotos das ligas de base mudam uma vez por mês, junto com o rival. */
export function sementeDoGridDoMes(agora: Date) {
  return Number(temporadaDoRival(agora).replace('-', ''));
}

/** Os pilotos do grid na liga: os da F1 de verdade ou os da liga de base, no carro dela. */
export function pilotosDaLiga(
  { divisao, grid, sementeDoGrid, dificuldade }: PedidoDoGrid,
  {
    circuito,
    semente,
    clima,
    jaNaPista,
  }: { circuito: CircuitoDaCorrida; semente: number; clima: Clima; jaNaPista: number },
  pronto = veiculoPronto,
): { carro: CarroNaLargada; tela: CarroNaTela }[] {
  const daDivisao = divisao === 'f1' ? null : gridDaDivisao(divisao, sementeDoGrid);
  const categoria = categoriaNaPista(categoriaDaDivisao(divisao), pronto);
  const daLiga = CARROS.find((item) => item.origem === 'liga' && item.categoria === categoria);

  return carrosOficiais(daDivisao?.grid ?? grid, circuito, semente, clima, jaNaPista).map(
    (oficial) => {
      const nomeDaEquipe = daDivisao?.nomesDasEquipes[oficial.equipe];
      const carro = {
        ...oficial,
        ...(daDivisao ? { equipe: daDivisao.pinturas[oficial.equipe] ?? oficial.equipe } : {}),
        ...(daLiga && ehVeiculo(daLiga.veiculo) ? { veiculo: daLiga.veiculo } : {}),
        modificadores: resolverRival(oficial.piloto, divisao, dificuldade),
      };
      return {
        carro,
        tela: { ...carroNaTela(carro, null), ...(nomeDaEquipe ? { nomeDaEquipe } : {}) },
      };
    },
  );
}

interface PedidoDoGrid {
  divisao: DivisaoDaCarreira;
  /** O grid da F1 (só entra na divisão F1). */
  grid: GridOficialDTO;
  sementeDoGrid: number;
  /** Só no treino: a força dos rivais (sem: a da liga). */
  dificuldade?: Dificuldade | undefined;
}

/** A pista da corrida rápida: uma por dia (`dia` em AAAA-MM-DD), passando por todas. */
export function pistaDoDia(dia: string) {
  const numero = Math.floor(Date.parse(`${dia}T00:00:00Z`) / (24 * 60 * 60 * 1000));
  // 7 não divide as 24 pistas: a de amanhã nunca é a vizinha na lista.
  return CIRCUITOS_DA_CORRIDA[(numero * 7) % CIRCUITOS_DA_CORRIDA.length]?.id ?? 'interlagos';
}
