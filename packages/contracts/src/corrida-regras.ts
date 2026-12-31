import { type VeiculoId, VEICULOS } from './veiculos.js';
import type { Clima } from './corrida-clima.js';
import type { CarroNaLargada } from './corrida-formatos.js';
import {
  CHUVA_NOS_PESOS,
  limitarAcerto,
  type Neutralizacao,
  type PesosDeRitmo,
} from './corrida-interno.js';
import type { CircuitoDaCorrida, ModoDoMotor } from './corrida.js';
import {
  type AcertoDoCarro,
  type Atributo,
  type Montagem,
  REGRAS_DAS_CATEGORIAS,
} from './garagem.js';
import { ATRIBUTOS_DE_RITMO } from './grid-oficial.js';

/**
 * As regras e os números da corrida ao vivo: voltas por pista, pneus, bateria,
 * Overtake, box, disputa e risco. Mudar um número daqui muda as corridas
 * guardadas: precisa de uma versão nova do motor.
 */

export const COMPOSTOS_DA_CORRIDA = ['macio', 'medio', 'duro', 'intermediario', 'chuva'] as const;

export type Composto = (typeof COMPOSTOS_DA_CORRIDA)[number];

/** Os pneus lisos (slick), para pista seca. */
export const COMPOSTOS_DE_PISTA_SECA = ['macio', 'medio', 'duro'] as const;

/**
 * Os tamanhos da corrida: a curta (um terço) e a padrão, de 30 a 50 voltas
 * conforme a pista. "longa" é das corridas e links antigos e vale como a padrão.
 */
export const TAMANHOS_DA_CORRIDA = { curta: 1 / 3, normal: 1, longa: 1 } as const;

export type TamanhoDaCorrida = keyof typeof TAMANHOS_DA_CORRIDA;

/** Os tamanhos que aparecem para escolher. */
export const TAMANHOS_PARA_ESCOLHER = [
  'curta',
  'normal',
] as const satisfies readonly TamanhoDaCorrida[];

/** As voltas da corrida de verdade em cada pista (cerca de 305 km). */
const VOLTAS_DE_VERDADE: Record<string, number> = {
  albert_park: 58,
  shanghai: 56,
  suzuka: 53,
  bahrain: 57,
  jeddah: 50,
  miami: 57,
  villeneuve: 70,
  monaco: 78,
  catalunya: 66,
  red_bull_ring: 71,
  silverstone: 52,
  spa: 44,
  hungaroring: 70,
  zandvoort: 72,
  monza: 53,
  madring: 57,
  baku: 51,
  marina_bay: 62,
  americas: 56,
  rodriguez: 71,
  interlagos: 71,
  vegas: 50,
  losail: 57,
  yas_marina: 58,
};

/**
 * As voltas da corrida: na padrão, de 30 (pista longa, como Spa) a 50 (pista
 * curta, como Mônaco), na proporção da corrida de verdade; a curta tem um terço.
 */
export function voltasDaCorrida(circuito: string, tamanho: TamanhoDaCorrida = 'normal') {
  const deVerdade = VOLTAS_DE_VERDADE[circuito] ?? 57;
  const padrao = Math.round(30 + ((Math.min(78, Math.max(44, deVerdade)) - 44) * 20) / 34);
  return Math.max(10, Math.round(padrao * TAMANHOS_DA_CORRIDA[tamanho]));
}

/**
 * Boost de ultrapassagem: uma carga, que recarrega em algumas voltas depois de
 * usada; janela até o carro da frente e gasto. As corridas guardadas antes da
 * recarga (versões 3, 4 e 5) tinham 3 cargas, sem recarga.
 */
export const CARGAS_DE_BOOST = 1;

export const CARGAS_DE_BOOST_SEM_RECARGA = 3;

export const VOLTAS_PARA_RECARREGAR_O_BOOST = 4;

export const JANELA_DO_BOOST = 1;

export const GASTO_DO_BOOST = 5;

/**
 * Regras da temporada (versões 10 e 11): o Duelo de DRS no lugar do boost, a
 * bateria que recarrega nas frenagens e gasta nas retas, o pneu que fura
 * depois de 100% e o acerto do carro (asa, altura e suspensão) para a pista.
 *
 * Duelo de DRS: a asa abre para quem cruza a detecção a menos de 1 s do carro
 * da frente, a partir da 3ª volta, fora de bandeiras e da chuva e só 2 voltas
 * depois de uma relargada. Na F1 de 2026 o DRS saiu (asa ativa e Overtake
 * Mode); o jogo mantém o nome.
 */
export const JANELA_DO_DRS = 1;

/** A 1ª volta com DRS (e quantas voltas depois de uma relargada ele volta). */
export const VOLTA_DO_DRS = 3;

export const VOLTAS_SEM_DRS_NA_RELARGADA = 2;

export const LADOS_DO_DUELO = ['dentro', 'fora'] as const;

export type LadoDoDuelo = (typeof LADOS_DO_DUELO)[number];

/**
 * A qualidade do apertar do DRS: 1 no começo da zona (até 2% da volta),
 * caindo até 0,3 no fim da janela (10% da volta); antes da zona, nada.
 * `ponto` é onde na volta o jogador apertou, de 0 (linha da detecção já
 * passada, começo da zona) a 0,1; negativo é antes da zona.
 */
export const ZONA_DO_DRS = { deteccao: 0.93, perfeita: 0.02, fim: 0.1 } as const;

export function qualidadeDoDrs(ponto: number) {
  if (ponto < 0) return 0;
  if (ponto <= ZONA_DO_DRS.perfeita) return 1;
  if (ponto >= ZONA_DO_DRS.fim) return 0.3;
  const parte = (ponto - ZONA_DO_DRS.perfeita) / (ZONA_DO_DRS.fim - ZONA_DO_DRS.perfeita);
  return Math.round((1 - parte * 0.7) * 100) / 100;
}

/** Desgaste a partir do qual o pneu pode furar (%). */
export const DESGASTE_DO_FURO = 100;

/** A volta lenta até o box com o pneu furado (s). */
export const VOLTA_COM_FURO = 14;

/** A chance de furar numa volta que começa com este desgaste. */
export function chanceDeFuro(desgaste: number) {
  if (desgaste <= DESGASTE_DO_FURO) return 0;
  return Math.min(0.5, 0.06 + (desgaste - DESGASTE_DO_FURO) * 0.025);
}

/**
 * A bateria por volta (unidades; a bateria tem 80 a 110): recarrega nas
 * frenagens e gasta nas retas. Pistas de reta (Monza, Baku) esvaziam; pistas
 * travadas (Mônaco, Singapura) sobram. Econômico sobra, normal empata na pista
 * média, ataque gasta.
 */
export function recargaDaBateria(circuito: CircuitoDaCorrida) {
  return 2 + 40 * circuito.pesos.frenagem;
}

export function gastoDaBateria(circuito: CircuitoDaCorrida, motor: ModoDoMotor) {
  const base = 40 * circuito.pesos.reta;
  return motor === 'economico' ? base * 0.6 : motor === 'ataque' ? base * 1.6 + 3 : base;
}

/** Sem bateria (clipping): perde até 0,8 s por volta, até recarregar. */
export const PERDA_SEM_BATERIA = 0.8;

/**
 * Motor realista (versões 12 a 15). A bateria é um orçamento por volta, como
 * na F1 de 2026: 100 ≈ 4 MJ. Recarrega nas frenagens (com a eficiência do
 * atributo energia) e gasta nas retas. Econômico recarrega (lift and coast,
 * super clipping) e perde ~0,3 s; normal empata na pista média, esvazia nas
 * de reta e enche nas travadas; ataque gasta ~15 a mais e ganha ~0,5 s. Sem
 * carga, o carro corta o motor elétrico (clipping) e perde de 1 a 2 s.
 */
export const MOTOR_REALISTA: Record<ModoDoMotor, { ritmo: number }> = {
  economico: { ritmo: -0.3 },
  normal: { ritmo: 0 },
  ataque: { ritmo: 0.5 },
};

const energiaLimitada = (energia: number) => Math.min(100, Math.max(0, energia));

/** Capacidade da bateria no motor realista: 85 a 115 (100 ≈ 4 MJ), pelo atributo energia. */
export function capacidadeRealista(energia: number) {
  return 85 + energiaLimitada(energia) * 0.3;
}

/** Eficiência da recarga: 0,7 a 1,3 pelo atributo energia (1 no 50). */
export function eficienciaDaRecarga(energia: number) {
  return 0.7 + (energiaLimitada(energia) * 0.6) / 100;
}

/** Quanto da velocidade de reta vem do motor elétrico (atributo energia) no motor realista. */
export const PARTE_ELETRICA = 0.45;

/** O saldo da bateria numa volta (unidades de 100): recarga × eficiência − gasto do modo. */
export function saldoRealista(
  circuito: CircuitoDaCorrida,
  motor: ModoDoMotor,
  energia: number,
  cuidado = 1,
) {
  const { reta, frenagem } = circuito.pesos;
  const recarga = 6 + 40 * frenagem;
  const normal = 2.2 + 20 * frenagem + 40 * reta;
  const gasto = motor === 'economico' ? normal - 10 : motor === 'ataque' ? normal + 15 : normal;
  return recarga * eficienciaDaRecarga(energia) - gasto * cuidado;
}

/**
 * O tanque (versões 34 e 35): um só para a corrida toda, sem reabastecer. No
 * Normal ele chega ao fim com uma sobra pequena (maior no kart); no Ataque
 * gasta mais e no Econômico menos. Sem combustível, o carro perde ritmo.
 */
export const COMBUSTIVEL = {
  /** Quanto a mais o tanque tem, além de uma corrida inteira no Normal. */
  sobra: { kart: 0.15, outros: 0.05 },
  gasto: { economico: 0.8, normal: 1, ataque: 1.25 } satisfies Record<ModoDoMotor, number>,
  /** Atrás do safety car e no VSC gasta menos. */
  neutralizado: { sc: 0.4, vsc: 0.5 },
  /** Uma volta inteira sem combustível perde isto (s). */
  perda: 2.5,
  /** Sem Overtake, o kart passa com a ajuda do vácuo (s a menos para passar). */
  vacuoDoKart: 0.2,
} as const;

/** O kart não tem bateria nem Overtake (nas corridas com combustível). */
export const semEletrico = (veiculo: VeiculoId | undefined) =>
  veiculo !== undefined && VEICULOS[veiculo].categoria === 'KART';

/** Quanto (em % do tanque) uma volta neste modo gasta. */
export function gastoDeCombustivel(voltas: number, motor: ModoDoMotor, kart: boolean) {
  const { gasto, sobra } = COMBUSTIVEL;
  return (100 / (voltas * (1 + (kart ? sobra.kart : sobra.outros)))) * gasto[motor];
}

/**
 * Quantas voltas sobram (ou faltam, se negativo) no tanque se a pessoa seguir
 * neste modo até o fim.
 */
export function sobraDeCombustivel(
  { combustivel, motor }: { combustivel: number; motor: ModoDoMotor },
  { voltas, faltam, kart }: { voltas: number; faltam: number; kart: boolean },
) {
  return combustivel / gastoDeCombustivel(voltas, motor, kart) - faltam;
}

/** Clipping: perde de 1 a 2 s na volta, pelo tanto que faltou de carga. */
export function perdaDoClipping(falta: number) {
  return 1 + Math.min(1, falta / 15);
}

/**
 * Overtake Mode (motor realista, no lugar do boost antigo): a menos de 1 s do
 * carro da frente, mais potência elétrica por 1 volta. Gasta bateria, ganha
 * tempo na reta e diminui o que precisa para passar.
 */
export const OVERTAKE_MODE = { janela: 1, gasto: 8, ganho: 0.35, ajuda: 0.3 } as const;

/**
 * Overtake de 11 s (versões 20 e 21): o motor elétrico anda a 50% e o
 * Overtake sobe para 100% por 11 s, a partir da hora em que você aperta (não
 * mais a volta inteira). Vale a menos de 1 s do carro da frente no começo do
 * setor em que apertou; cada segundo ligado ganha `ganhoPorSegundo` e, a
 * partir de `ajudaCheia` segundos ligados num setor, ajuda tudo a passar ali.
 * O que sobra no fim da volta continua na seguinte.
 */
export const OVERTAKE_NA_HORA = { duracao: 11, ganhoPorSegundo: 0.07, ajudaCheia: 4 } as const;

/**
 * Com o motor elétrico em 100%, a tração conta: o Overtake ganha de 0,7 a 1,3
 * vezes (1 na tração 50).
 */
export function tracaoDoOvertake(carro: { atributos: { tracao: number } }) {
  return 0.7 + (Math.min(100, Math.max(0, carro.atributos.tracao)) * 0.6) / 100;
}

/** O comprimento da pista em km (sem o dado: uma pista média). */
/**
 * Asa ativa de 2026 (versões 14 e 15): na reta as asas abrem sozinhas e o
 * arrasto cai, então quem tem asa de muita carga perde menos ali. A reta do
 * carro recupera esta parte do que falta para 100. Sem DRS, o Overtake Mode
 * ajuda mais a passar e os bots usam mais (mesmo assim, uns 20% menos ultrapassagens que com DRS).
 */
export const ASA_ATIVA = { recupera: 0.08, ajudaDoOvertake: 0.75, usoDosBots: 0.8 } as const;

/**
 * Peças com custo (versões 16 e 17). Peça que tira confiabilidade deixa o
 * carro frágil de verdade: cada ponto que as peças tiram multiplica a chance
 * de quebra (−4 ≈ +55%), até 3 vezes. Peça que dá confiabilidade faz o
 * contrário. E o Overtake Mode ajuda mais a passar e os bots usam mais.
 */
export const PECAS_COM_CUSTO = {
  passoDaQuebra: 9,
  quebraMaxima: 3,
  ajudaDoOvertake: 0.95,
  usoDosBots: 0.9,
  /** O que o carro de trás precisa ganhar para passar (era 0,9): o vácuo sem DRS ajuda. */
  precisaParaPassar: 0.78,
} as const;

/** Quanto as peças da montagem somam (ou tiram) de confiabilidade. */
export function confiabilidadeDasPecas(montagem: Partial<Montagem> | undefined) {
  if (!montagem) return 0;
  let soma = 0;
  for (const { id, pecas } of REGRAS_DAS_CATEGORIAS) {
    soma += pecas.find((peca) => peca.id === montagem[id])?.efeito.confiabilidade ?? 0;
  }
  return soma;
}

/** O peso da quebra por volta (versões até 15: só a curva da confiabilidade). */
export function fragilidadeDaQuebra(carro: CarroNaLargada, comCusto: boolean) {
  const base = Math.max(0, 100 - carro.atributos.confiabilidade) / 40;
  if (!comCusto) return base * base;
  const pecas = confiabilidadeDasPecas(carro.montagem);
  const c = PECAS_COM_CUSTO;
  return base * base * Math.min(c.quebraMaxima, Math.exp(-pecas / c.passoDaQuebra));
}

/** A nota de reta com a asa ativa (sem ela, igual). */
export function retaComAsaAtiva(reta: number, asaAtiva: boolean) {
  return asaAtiva ? reta + (100 - reta) * ASA_ATIVA.recupera : reta;
}

export function comprimentoDaPista(circuito: CircuitoDaCorrida) {
  return circuito.comprimento ?? 5.3;
}

/** A velocidade média de uma volta (km/h) pelo comprimento real e pelo tempo. */
export function velocidadeMedia(circuito: CircuitoDaCorrida, tempo: number) {
  return tempo > 0 ? Math.round((comprimentoDaPista(circuito) * 3600) / tempo) : 0;
}

/** O acerto ideal de cada pista (sem arredondar), pelo peso das retas, curvas e tração. */
export function acertoIdeal(circuito: CircuitoDaCorrida) {
  const { reta, curva, tracao, frenagem } = circuito.pesos;
  const soma = reta + curva + tracao + frenagem || 1;
  return {
    asa: limitarAcerto(3 + ((curva - reta) / soma) * 8),
    altura: circuito.acerto.altura === 'baixa' ? 1.5 : circuito.acerto.altura === 'media' ? 3 : 4.5,
    suspensao: limitarAcerto(3 - (tracao / soma - 0.2) * 10),
  };
}

/**
 * O que o acerto faz nesta pista: segundos ganhos na volta (até 0,5, até
 * −0,6 com tudo errado), km/h na reta e segundos nas curvas (para mostrar), o
 * fator de desgaste do pneu e o fator do DRS (asa alta ganha mais ao abrir).
 */
export function efeitoDoAcerto(acerto: AcertoDoCarro, circuito: CircuitoDaCorrida) {
  const ideal = acertoIdeal(circuito);
  const perda =
    0.06 * (acerto.asa - ideal.asa) ** 2 +
    0.05 * (acerto.altura - ideal.altura) ** 2 +
    0.04 * (acerto.suspensao - ideal.suspensao) ** 2;
  const arredondar = (valor: number, casas = 100) => Math.round(valor * casas) / casas;
  return {
    ganho: arredondar(Math.min(0.5, Math.max(-0.6, 0.5 - perda))),
    /** km/h a mais na reta (asa baixa). */
    reta: (3 - acerto.asa) * 4,
    /** Segundos a mais nas curvas (negativo = mais rápido): asa alta, altura e suspensão certas. */
    curvas: arredondar(
      -(acerto.asa - 3) * 0.1 +
        Math.abs(acerto.altura - ideal.altura) * 0.05 +
        Math.abs(acerto.suspensao - ideal.suspensao) * 0.04,
    ),
    desgaste: 1 + (acerto.suspensao - 3) * 0.03,
    drs: 1 + (acerto.asa - 3) * 0.08,
  };
}

/**
 * Tempo perdido no pit lane em cada pista, numa corrida de verdade (s,
 * aproximado: entrar, andar a 80 km/h e sair, com a parada). Madring é pista
 * nova: valor estimado.
 */
export const PERDA_NO_BOX: Record<string, number> = {
  albert_park: 19.5,
  shanghai: 22.5,
  suzuka: 22.5,
  bahrain: 23,
  jeddah: 20,
  miami: 19.5,
  villeneuve: 18.5,
  monaco: 19.5,
  catalunya: 21.5,
  red_bull_ring: 20.5,
  silverstone: 20.5,
  spa: 19.5,
  hungaroring: 21,
  zandvoort: 21,
  monza: 24,
  madring: 21,
  baku: 20.5,
  marina_bay: 28.5,
  americas: 20.5,
  rodriguez: 22,
  interlagos: 21,
  vegas: 20.5,
  losail: 25,
  yas_marina: 21.5,
};

/**
 * A corrida do jogo é curta (12 ou 24 voltas, com o pneu gastando na mesma
 * proporção de uma corrida inteira), então o pit lane conta só uma parte,
 * para a parada continuar valendo a pena como numa corrida de verdade.
 */
export const PARTE_DO_PIT_LANE = 0.65;

/** Das versões 32 e 33 em diante: a parada inteira custa uns 20 s na média das pistas. */
export const PARTE_DO_PIT_COMPLETO = 0.9;

/** Parada parado: de 2,0 s (mecânicos 100) a 3,2 s (mecânicos 0). */
export function tempoParado(mecanicos: number) {
  return 2 + ((100 - Math.min(100, Math.max(0, mecanicos))) / 100) * 1.2;
}

/** Chance de a parada dar errado (pneu preso): de 2% a 5%. */
export function chanceDeErroNoBox(mecanicos: number) {
  return 0.02 + ((100 - Math.min(100, Math.max(0, mecanicos))) / 100) * 0.03;
}

/** Espera do 2º carro da equipe quando os dois param na mesma volta (além da parada do 1º). */
export const ESPERA_DA_FILA = 1;

/** A perda no box desta pista no jogo (sem a parada parado), com um fator (SC/VSC). */
export function travessiaDoBox(circuito: string, fator = 1, completo = false) {
  const perda = PERDA_NO_BOX[circuito] ?? 21;
  return (perda - 2.4) * (completo ? PARTE_DO_PIT_COMPLETO : PARTE_DO_PIT_LANE) * fator;
}

/** Pneus: vida (parte da corrida até gastar tudo, na condição certa). */
export const PNEUS: Record<Composto, { vida: number; molhado: boolean }> = {
  macio: { vida: 0.38, molhado: false },
  medio: { vida: 0.6, molhado: false },
  duro: { vida: 0.85, molhado: false },
  intermediario: { vida: 0.7, molhado: true },
  chuva: { vida: 0.8, molhado: true },
};

/**
 * Segundos a mais por volta de cada pneu em cada clima (negativo = mais
 * rápido). Slick na chuva é muito lento; pneu de chuva no seco, também.
 */
export const RITMO_DO_PNEU: Record<Clima, Record<Composto, number>> = {
  seco: { macio: -0.9, medio: -0.45, duro: 0, intermediario: 3.5, chuva: 6.5 },
  leve: { macio: 6.5, medio: 6.8, duro: 7.1, intermediario: 2.5, chuva: 3.8 },
  forte: { macio: 13, medio: 13.3, duro: 13.6, intermediario: 7.5, chuva: 5.5 },
};

/** O pneu certo para o clima (o slick depende de quantas voltas faltam). */
export function pneuDoClima(clima: Clima): Composto | null {
  return clima === 'leve' ? 'intermediario' : clima === 'forte' ? 'chuva' : null;
}

/**
 * Quanto o pneu aumenta o risco de erro (para os incidentes): slick na chuva
 * escorrega muito, intermediário na chuva forte um pouco.
 */
export function riscoDoPneu(composto: Composto, clima: Clima) {
  if (clima === 'seco') return 1;
  if (!PNEUS[composto].molhado) return clima === 'forte' ? 6 : 3;
  return composto === 'intermediario' && clima === 'forte' ? 2 : 1;
}

/** Modos do motor: ritmo, bateria gasta por volta (numa corrida de 12) e risco de quebra. */
export const MOTOR: Record<ModoDoMotor, { ritmo: number; gasto: number; risco: number }> = {
  economico: { ritmo: -0.3, gasto: 4, risco: 0.5 },
  normal: { ritmo: 0, gasto: 7, risco: 1 },
  ataque: { ritmo: 0.4, gasto: 11, risco: 1.8 },
};

export const SEGUNDOS_POR_PONTO = 0.09;

const PESOS_NA_CHUVA: PesosDeRitmo = { reta: 0.05, curva: 0.25, tracao: 0.5, frenagem: 0.2 };

/**
 * Motor em tempo real (versões 24 e 25): o passo da simulação (s), a que
 * distância (s) o carro de trás está colado e tenta, quanto o vácuo leva o
 * atacante mais rápido que o defensor, quando a ultrapassagem acaba (s de
 * vantagem), os lados de ataque e defesa (−1 a 1 na pista), a velocidade de
 * lado e a chance de o bot defender.
 */
export const TEMPO_REAL = {
  passo: 0.1,
  colado: 0.6,
  vacuo: 0.06,
  abriu: 0.15,
  ladoDoAtaque: 0.6,
  ladoDaDefesa: 0.35,
  ladoPorSegundo: 0.8,
  chanceDeDefender: 0.75,
  /**
   * Segundos em que quem acabou de ser passado não ataca de volta o mesmo
   * carro (só para não trocar duas vezes na mesma curva). Em 2026 o troco vem
   * na reta seguinte, com vácuo e Overtake (o "yo-yo").
   */
  arSujo: 2,
} as const;

/**
 * A corrida pela volta real de cada pista (telemetria): o que muda ao andar
 * colado (a menos de `janela` s do carro da frente) e numa disputa.
 * - vácuo: ritmo a mais no fim das retas (cresce com o quadrado da velocidade);
 * - arSujo: ritmo a menos nas curvas rápidas (de 45% a 80% da máxima);
 * - overtake: o Overtake rende no fim das retas (peso 0 a 200 km/h, cheio na máxima);
 * - defesa: quem fecha a porta sai pior da curva (ritmo a menos por `saidaRuim` s)
 *   e gasta bateria para segurar na reta;
 * - porFora: s a mais que o atacante precisa para passar por fora;
 * - cruzamento: s a menos na próxima zona para quem ficou lado a lado e não passou
 *   (cruza na saída), por `ateCruzar` s.
 */
export const PILOTAGEM_REAL = {
  janela: 1,
  vacuo: 0.03,
  arSujo: 0.015,
  overtake: 1.6,
  custoDaDefesa: 0.04,
  saidaRuim: 1.5,
  bateriaDaDefesa: 2,
  porFora: 0.2,
  quasePassou: 0.25,
  cruzamento: 0.15,
  ateCruzar: 12,
} as const;

/**
 * Quanto custa passar em cada pista no motor em tempo real (soma no que o
 * carro de trás precisa ganhar, em s). Calibrado com 3 corridas por pista
 * para as ultrapassagens de verdade de 2026 (OpenF1 overtakes, sem as trocas
 * de box e da largada), proporcional às voltas simuladas: Monza ~260 na
 * corrida real, Las Vegas ~280, Mônaco ~55, Madri ~67. Bahrein e Jidá (sem
 * GP em 2026) usam 2025 × 1,56, o aumento da temporada. Pista sem valor: 0,5.
 */
export const DIFICULDADE_DA_PISTA: Readonly<Record<string, number>> = {
  albert_park: 0.56,
  shanghai: 0.28,
  suzuka: 0.29,
  bahrain: 0.63,
  jeddah: 0.57,
  miami: 0.31,
  villeneuve: 0.45,
  monaco: 1.9,
  catalunya: 0.54,
  red_bull_ring: 0.6,
  silverstone: 0.2,
  spa: 0.32,
  hungaroring: 0.85,
  zandvoort: 0.41,
  monza: -0.32,
  madring: 0.79,
  baku: 0.2,
  marina_bay: 1.03,
  americas: 0.55,
  rodriguez: 0.25,
  interlagos: 0.4,
  vegas: -0.42,
  losail: 0.36,
  yas_marina: 0.39,
};

/**
 * A disputa em etapas (versões 26 e 27): o piloto ousado freia mais tarde e às
 * vezes abre demais (e leva o troco na saída); o cauteloso, depois de duas
 * tentativas sem passar, desiste por um tempo e deixa o pneu esfriar.
 */
export const DISPUTA = {
  /** Quanto falta (s) para a freada tardia ainda valer a pena, com ousadia máxima. */
  freadaTardia: 0.045,
  /** A chance de tentar (sem ousadia e com toda) e a de abrir demais depois. */
  chanceDeTentar: [0.15, 0.65],
  abreDemais: 0.45,
  perdeAoAbrir: [0.4, 1.1],
  /** O lado na chegada: põe o carro de lado antes de frear. */
  mostraOCarro: 0.4,
  ladoPorSegundo: 0.5,
  /** Tentativas sem passar até desistir, por quanto tempo e a que distância (s). */
  desisteDepoisDe: 2,
  desistePor: 12,
  distanciaDeQuemDesiste: 0.75,
  /** Os erros já dão posições de graça: a disputa limpa pede um pouco mais (s). */
  maisDificil: 0.14,
} as const;

/**
 * A disputa sem botão de defesa (versões 28 e 29): o carro da frente fecha a
 * linha de dentro sozinho, e passar depende só da diferença de velocidade
 * (motor, desgaste do pneu, bateria e Overtake). Não há sorte nem nota de piloto.
 */
export const DEFESA_AUTOMATICA = {
  /** Onde é difícil passar (Mônaco), a linha interna vale mais. */
  pistaDificil: 1.3,
  /** O que a linha de dentro fechada pede a mais de quem ataca (s). */
  segura: 0.12,
} as const;

/**
 * Carro de jogador sem ordens (versões 28 e 29): depois de `folga` voltas sem
 * mudar o motor, usar o Overtake ou chamar o box, o piloto só leva o carro e
 * perde posições. Até onde cai depende do carro: o que não é melhor que os
 * outros vai para o fundo; quanto mais perto da nota 100, mais na frente fica.
 */
export const SEM_ORDENS = {
  folga: 2,
  /** Em quantas voltas o ritmo cai. */
  queda: 2,
  /** O ritmo do fundo: o do carro nesta posição, de trás para a frente. */
  carroDoFundo: 3,
  /** O lugar em que a queda para: do carro comum e do carro nota 100. */
  lugar: [20, 8],
  /** Acima desse lugar, anda ainda mais devagar: estes pontos de ritmo a menos. */
  caindo: 50,
} as const;

/** Pontos do lado na pista em cada volta (versões 26 e 27): um a cada ~0,9 s. */
export const LADOS_DA_VOLTA = 96;

/** Marcos de cada volta no motor em tempo real (a tela liga os carros por eles). */
export const MARCOS_DA_VOLTA = 24;

/**
 * As zonas de ataque, em fração da volta: a reta principal (depois da linha)
 * e as freadas do fim do 2º e do 3º setor.
 */
export const ZONAS_DE_ATAQUE: readonly (readonly [number, number])[] = [
  [0.02, 0.16],
  [0.38, 0.47],
  [0.71, 0.8],
];

/** A bandeira de cada volta (a mais grave que valeu nela). */
export const BANDEIRAS_DA_CORRIDA = ['verde', 'amarela', 'vsc', 'sc', 'vermelha'] as const;

export type BandeiraDaCorrida = (typeof BANDEIRAS_DA_CORRIDA)[number];

/**
 * Como ficou o carro do incidente, para a direção de prova decidir a bandeira
 * (Regulamento Esportivo da F1, art. 55 e 56: o safety car entra quando há
 * perigo imediato na pista, como um carro parado em lugar perigoso ou destroços;
 * o VSC neutraliza quando os comissários precisam trabalhar sem perigo imediato).
 * - rodada: errou e seguiu (amarela no trecho);
 * - asa: perdeu a asa e seguiu (amarela);
 * - destrocos: deixou destroços na pista;
 * - box: quebrou e levou o carro até a garagem (sem bandeira);
 * - escape: parou numa área de escape, fora da pista;
 * - pista: parou na pista, num lugar perigoso;
 * - barreira: bateu forte na barreira (pode precisar de conserto).
 */
export const SITUACOES_DO_INCIDENTE = [
  'rodada',
  'asa',
  'destrocos',
  'box',
  'escape',
  'pista',
  'barreira',
] as const;

export type SituacaoDoIncidente = (typeof SITUACOES_DO_INCIDENTE)[number];

/** Quanto do pit lane conta com a pista neutralizada (o pelotão anda devagar). */
export const FATOR_DO_BOX_NEUTRALIZADO: Record<Neutralizacao, number> = { vsc: 0.65, sc: 0.5 };

/** Chance de incidente por carro e volta, numa corrida de 12, com tudo neutro. */
export const CHANCE_DE_INCIDENTE = 0.0045;

/** O que pesa na chance de um carro errar ou bater numa volta. */
export interface FatoresDeRisco {
  consistencia: number;
  clima: Clima;
  composto: Composto;
  desgaste: number;
  /** Distância até o carro da frente no começo da volta (null: líder). */
  distancia: number | null;
  /** Carros a menos de 1 s, na frente ou atrás. */
  perto: number;
  motor: ModoDoMotor;
  boost: boolean;
  /** Largada (e relargada parada), relargada lançada, pista neutralizada ou normal. */
  momento: 'largada' | 'relargada' | 'neutralizada' | 'normal';
  tracao: number;
  dano: boolean;
}

/** Quantas vezes a chance de incidente do carro está acima da de um carro neutro. */
export function multiplicadorDeRisco(f: FatoresDeRisco) {
  const nota = Math.min(100, Math.max(0, f.consistencia));
  const consistencia = 1.6 - (1.2 * nota) / 100;
  const chuva = f.clima === 'seco' ? 1 : f.clima === 'leve' ? 2 : 3;
  const briga =
    (f.distancia !== null && f.distancia < 0.5 ? 1.6 : 1) * Math.min(2, 1 + 0.15 * f.perto);
  const momento =
    f.momento === 'largada'
      ? 2
      : f.momento === 'relargada'
        ? 1.5
        : f.momento === 'neutralizada'
          ? 0.2
          : 1;
  const tracao =
    f.clima === 'seco' ? 1 : 1 + (Math.max(0, 50 - Math.min(100, f.tracao)) / 50) * 0.3;
  return (
    (f.clima === 'seco' ? consistencia : consistencia * consistencia) *
    chuva *
    riscoDoPneu(f.composto, f.clima) *
    (1 + Math.max(0, f.desgaste - 75) / 25) *
    briga *
    (f.motor === 'ataque' ? 1.3 : f.motor === 'economico' ? 0.85 : 1) *
    (f.boost ? 1.2 : 1) *
    momento *
    tracao *
    (f.dano ? 1.3 : 1)
  );
}

/** O risco para mostrar ao jogador: baixo, médio ou alto. */
export function nivelDeRisco(multiplicador: number): 'baixo' | 'medio' | 'alto' {
  return multiplicador < 1.6 ? 'baixo' : multiplicador < 3.5 ? 'medio' : 'alto';
}

/** Os pesos de ritmo da pista (só reta, curva, tração e frenagem, somando 1). */
export function pesosDeRitmo(circuito: CircuitoDaCorrida, clima: Clima = 'seco'): PesosDeRitmo {
  const soma = ATRIBUTOS_DE_RITMO.reduce((total, id) => total + circuito.pesos[id], 0) || 1;
  const parte = CHUVA_NOS_PESOS[clima];
  return Object.fromEntries(
    ATRIBUTOS_DE_RITMO.map((id) => [
      id,
      (circuito.pesos[id] / soma) * (1 - parte) + PESOS_NA_CHUVA[id] * parte,
    ]),
  ) as PesosDeRitmo;
}

/** O ritmo do carro (0 a 100) numa pista: atributos de ritmo × pesos. */
export function ritmoDoCarro(atributos: Record<Atributo, number>, pesos: PesosDeRitmo) {
  return ATRIBUTOS_DE_RITMO.reduce((soma, id) => soma + (atributos[id] ?? 0) * pesos[id], 0);
}

/** Quanto o acerto do carro combina com a pista (segundos ganhos por volta, até 0,5 s). */
export function ganhoDoAcerto(montagem: Montagem | undefined, circuito: CircuitoDaCorrida) {
  if (!montagem) return 0;
  const altura = montagem.altura === circuito.acerto.altura ? 0.2 : 0;
  const asa = montagem['asa-traseira'];
  const asas =
    (circuito.acerto.asas === 'carga' && (asa === 'carga' || asa === 'evolucao')) ||
    (circuito.acerto.asas === 'arrasto' && asa === 'arrasto') ||
    (circuito.acerto.asas === 'equilibrio' && (asa === 'padrao' || asa === 'evolucao'))
      ? 0.3
      : 0;
  return altura + asas;
}

/** Segundos perdidos por volta com o pneu gasto: pouco até 75%, muito depois. */
export function perdaDoDesgaste(desgaste: number, penhasco = 1) {
  return desgaste * 0.012 + Math.max(0, desgaste - 75) * 0.09 * penhasco;
}
