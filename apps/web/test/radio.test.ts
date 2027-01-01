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
  semCombustivel: 'sem combustível',
  combustivelCurto: 'combustível curto',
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
  boxNaVermelha: (composto) => `vermelha ${composto}`,
  paradaNaVermelha: (quem, composto) => `vermelha ${quem} ${composto}`,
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
  it('a posição no rádio é a do momento da ultrapassagem, não a do fim da volta', () => {
    const volta = (ordem: number[], eventos: object[]) =>
      ({ numero: 1, ordem, eventos, carros: [] }) as never;
    const voltas = [
      volta([1, 2, 0, 3, 4], []),
      volta(
        [1, 0, 4, 2, 3],
        [
          { volta: 1, tipo: 'ultrapassagem', carro: 3, alvo: 0 },
          { volta: 1, tipo: 'ultrapassagem', carro: 4, alvo: 0 },
          { volta: 1, tipo: 'ultrapassagem', carro: 0, alvo: 4 },
          { volta: 1, tipo: 'ultrapassagem', carro: 0, alvo: 3 },
          { volta: 1, tipo: 'ultrapassagem', carro: 0, alvo: 2 },
        ],
      ),
    ];
    const textosDaEquipe = mensagensDoRadio(voltas, 1, 0, (i) => `c${i}`, textos)
      .filter((m) => m.quem === 'equipe')
      .map((m) => m.texto);
    expect(textosDaEquipe).toEqual([
      'passado por c3 P4',
      'passado por c4 P5',
      'passou c4 P4',
      'passou c3 P3',
      'passou c2 P2',
    ]);
  });

  it('a sua ultrapassagem só vai ao rádio quando o seu carro termina o setor dela', () => {
    const volta = (ordem: number[], eventos: object[]) =>
      ({ numero: 1, ordem, eventos, carros: [] }) as never;
    const voltas = [
      volta([1, 0, 2], []),
      volta([0, 1, 2], [{ volta: 1, tipo: 'ultrapassagem', carro: 0, alvo: 1, setor: 2 }]),
    ];
    const daEquipe = (progresso: number) =>
      mensagensDoRadio(voltas, 1, 0, (i) => `c${i}`, textos, false, { progresso })
        .filter((m) => m.quem === 'equipe')
        .map((m) => m.texto);
    expect(daEquipe(0.5)).toEqual([]);
    expect(daEquipe(0.7)).toEqual(['passou c1 P1']);
  });

  it('o narrador comenta ultrapassagens e tentativas dos outros, até 2 por volta, no top 10', () => {
    if (!circuito) throw new Error('dados de teste');
    const corrida = new CorridaAoVivo({ semente: 5, circuito, voltas: 12, carros });
    corrida.largada();
    const voltas = [corrida.historico[0], ...corrida.terminar()].filter(
      (volta) => volta !== undefined,
    );
    const nome = (i?: number) => `carro${i}`;
    const sem = mensagensDoRadio(voltas, 12, null, nome, textos, true);
    expect(sem.some((m) => m.quem === 'narrador')).toBe(false);

    const comNomes: TextosDoRadio = {
      ...textos,
      evento: (e, n) => `${n(e.carro)} ${e.tipo} ${n(e.alvo)}`,
    };
    const com = mensagensDoRadio(voltas, 12, 0, nome, comNomes, true, { narracao: true });
    const narracoes = com.filter((m) => m.quem === 'narrador');
    expect(narracoes.length).toBeGreaterThan(0);
    const porVolta = new Map<number, number>();
    for (const m of narracoes) porVolta.set(m.volta, (porVolta.get(m.volta) ?? 0) + 1);
    expect(Math.max(...porVolta.values())).toBeLessThanOrEqual(2);
    // Nada do seu carro: a equipe já cuida dele.
    expect(narracoes.every((m) => !/carro0(?!\d)/.test(m.texto))).toBe(true);
  });
});
