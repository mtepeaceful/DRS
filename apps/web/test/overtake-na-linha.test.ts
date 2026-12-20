import { describe, expect, it } from 'vitest';
import {
  ATRIBUTOS_DO_CARRO,
  type Atributo,
  CIRCUITOS_DA_CORRIDA,
  carrosOficiais,
  type DecisaoDaVolta,
  ESTRATEGIA_PADRAO,
  gridDeReserva,
  montagemPadrao,
  OVERTAKE_MODE,
  paraLargada,
  refazerCorridaAoVivo,
  voltasDaCorrida,
} from '@drs/contracts';
import { bandeiraSemOvertake, distanciaNaLinha } from '../src/features/corrida/ao-vivo/overtake';

const reserva = gridDeReserva();
const voce = () =>
  paraLargada(
    {
      id: 'voce',
      nome: 'Você',
      equipe: 'mclaren',
      atributos: Object.fromEntries(ATRIBUTOS_DO_CARRO.map((id) => [id, 73])) as Record<
        Atributo,
        number
      >,
      montagem: montagemPadrao(),
      estrategia: ESTRATEGIA_PADRAO,
    },
    'medio',
    'normal',
  );
const normal: DecisaoDaVolta = { box: null, motor: 'normal', boost: false };

describe('Overtake na tela x servidor (motor 22 e 23)', () => {
  // O botão só acende quando o servidor liga mesmo, e acende sempre que ele ligaria.
  it('o botão do Overtake bate com o servidor, em qualquer setor', () => {
    let acendeuELigou = 0;
    let acendeuENaoLigou = 0;
    let apagadoMasLigaria = 0;
    for (const id of ['bahrain', 'silverstone']) {
      const circuito = CIRCUITOS_DA_CORRIDA.find((pista) => pista.id === id);
      if (!circuito) throw new Error('sem pista');
      for (const semente of [3, 11]) {
        const pedido = {
          semente,
          circuito,
          voltas: voltasDaCorrida(id, 'normal'),
          carros: [voce(), ...carrosOficiais(reserva, circuito, semente, 'seco', 1)],
          clima: 'seco' as const,
          overtakeNaHora: true,
          overtakeNaPista: true,
          // O motor 22 e 23 (por setores); o em tempo real usa a mesma regra da linha.
          tempoReal: false,
          regras2026: true,
          realista: true,
          asaAtiva: true,
          pecasComCusto: true,
          desgasteDasPecas: true,
          incidentes: true,
          bandeirasPeloRegulamento: true,
          boostQueRecarrega: true,
        };
        const decisoes = Array.from({ length: pedido.voltas }, () => normal);
        const base = refazerCorridaAoVivo(pedido, 0, decisoes, pedido.voltas).historico;
        for (let volta = 2; volta < pedido.voltas; volta += 1) {
          const antes = base[volta - 1]?.carros[0];
          const agora = base[volta]?.carros[0];
          if (!antes || !agora?.parciais || antes.tempo === null) continue;
          if (antes.bateria < OVERTAKE_MODE.gasto) continue;
          const distancia = distanciaNaLinha(base, 0, volta, circuito.tempoDaVolta);
          const acende =
            distancia !== null &&
            distancia <= OVERTAKE_MODE.janela &&
            !bandeiraSemOvertake(base, volta) &&
            agora.box === null;
          for (const setor of [0, 1, 2]) {
            const comeco = setor === 0 ? antes.tempo : (agora.parciais[setor - 1] ?? 0);
            const overtakeEm = comeco + 1 - antes.tempo - (agora.box ?? 0);
            const comAperto = decisoes.map((decisao, indice) =>
              indice === volta - 1 ? { ...decisao, boost: true, overtakeEm } : decisao,
            );
            const refeita = refazerCorridaAoVivo(pedido, 0, comAperto, volta).historico[volta];
            const ligou = Boolean(
              refeita?.eventos.some((evento) => evento.tipo === 'overtake' && evento.carro === 0),
            );
            if (acende && ligou) acendeuELigou += 1;
            else if (acende) acendeuENaoLigou += 1;
            else if (ligou) apagadoMasLigaria += 1;
          }
        }
      }
    }
    expect(acendeuENaoLigou).toBe(0);
    expect(apagadoMasLigaria).toBe(0);
    expect(acendeuELigou).toBeGreaterThan(50);
  });
});
