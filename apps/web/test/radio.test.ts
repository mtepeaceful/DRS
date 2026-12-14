import {
  CorridaAoVivo,
  carroOficial,
  circuitoDaCorrida,
  ESTRATEGIA_PADRAO,
  paraLargada,
  REGRAS_DAS_EQUIPES,
} from '@drs/contracts';
import { describe, expect, it } from 'vitest';
import { mensagensDoRadio, type TextosDoRadio } from '../src/features/corrida/ao-vivo/radio';

const circuito = circuitoDaCorrida('interlagos');
const carros = REGRAS_DAS_EQUIPES.map((equipe) => {
  const carro = carroOficial(equipe.id, ESTRATEGIA_PADRAO);
  if (!carro) throw new Error('dados de teste');
  return paraLargada(carro, 'macio', 'normal');
});

const textos: TextosDoRadio = {
  evento: (evento) => `evento:${evento.tipo}`,
  passou: (quem, posicao) => `passou ${quem} P${posicao}`,
  foiPassado: (quem, posicao) => `passado por ${quem} P${posicao}`,
  box: (composto) => `box ${composto}`,
  pneuGasto: (desgaste) => `pneu ${desgaste}`,
  bateriaBaixa: (bateria) => `bateria ${bateria}`,
  boostLiberado: (distancia) => `boost ${distancia}`,
  dano: 'dano',
  semBateria: 'sem bateria',
  chuva: 'chuva',
  chuvaForte: 'chuva forte',
  toque: (quem) => `toque ${quem}`,
  queimou: 'queimou',
  punicao: (tempo) => `punição ${tempo}`,
  composto: (composto) => composto,
  segundos: (valor) => `${valor.toFixed(1)} s`,
  drsLiberado: (distancia) => `drs ${distancia}`,
  atacado: (quem) => `atacado ${quem}`,
  furo: 'furo',
  pneuNoLimite: (desgaste) => `limite ${desgaste}`,
  paradaDeOutro: (quem, composto, parado) => `parou ${quem} ${composto} ${parado}`,
  chefe: (objetivo) => `chefe ${objetivo}`,
};

describe('rádio da corrida', () => {
  it('a FIA avisa a largada queimada e a punição; a equipe fala do seu carro', () => {
    if (!circuito) throw new Error('dados de teste');
    const corrida = new CorridaAoVivo({
      semente: 11,
      circuito,
      voltas: 12,
      carros,
      luzes: { reacoes: { 0: -1 } },
    });
    corrida.largada();
    const voltas = [corrida.historico[0], ...corrida.terminar()].filter(
      (volta) => volta !== undefined,
    );

    const mensagens = mensagensDoRadio(voltas, 12, 0, (i) => `carro${i}`, textos, true);
    const daFia = mensagens.filter((m) => m.quem === 'fia').map((m) => m.texto);
    const daEquipe = mensagens.filter((m) => m.quem === 'equipe').map((m) => m.texto);

    expect(daFia).toContain('evento:largada-queimada');
    expect(daFia).toContain('evento:punicao');
    expect(daFia).toContain('evento:volta-mais-rapida');
    expect(daEquipe).toContain('queimou');
    // Cada aviso de pneu gasto aparece uma vez só, quando passa de 70%.
    const desgastes = voltas.map((volta) => volta.carros[0]?.desgaste ?? 0);
    const cruzou = desgastes.filter(
      (valor, i) => i > 0 && valor >= 70 && (desgastes[i - 1] ?? 0) < 70,
    );
    expect(daEquipe.filter((texto) => texto.startsWith('pneu ')).length).toBeLessThanOrEqual(
      cruzou.length,
    );
    // Ninguém mais (os outros carros) aparece nas mensagens da equipe.
    expect(mensagens.every((m) => m.quem === 'fia' || !m.texto.includes('carro0 '))).toBe(true);

    // Até a volta 3, nada da última volta.
    const cedo = mensagensDoRadio(voltas, 3, 0, (i) => `carro${i}`, textos);
    expect(cedo.every((m) => m.volta <= 3)).toBe(true);
    expect(cedo.some((m) => m.texto === 'evento:volta-mais-rapida')).toBe(false);
  });
});
