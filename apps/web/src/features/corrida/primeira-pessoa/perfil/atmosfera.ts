// O perfil da atmosfera: céu, sol, luz do céu, reflexos e o ar.
import { comAjustes } from './juntar';
import type { Ajuste, AjustesPorCircuito, CeuDeFoto, Condicao, PerfilDaAtmosfera } from './tipos';

/** Sem chuva, cada pista tem o seu céu (sorteio fixo pelo nome dela). */
function ceuDoDia({ id, hora, chuva, marca }: Condicao): CeuDeFoto {
  if (chuva) return 'tempestade';
  if (hora !== 'dia') return hora;
  let h = 3;
  for (const c of id) h = (h * 37 + c.charCodeAt(0)) % 1009;
  return marca === 'floresta' || h % 10 < 3 ? 'nublado' : 'sol';
}

/** Nuvens por pista: o mesmo céu sempre que voltar à pista. */
function nuvensDe({ id, hora, chuva }: Condicao): PerfilDaAtmosfera['nuvens'] {
  let h = 7;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 9973;
  const acaso = (h % 1000) / 1000;
  if (chuva) return { cobertura: 0.85, densidade: 0.75, altura: 0.35, inicio: h };
  if (hora === 'noite') return { cobertura: 0.25, densidade: 0.2, altura: 0.6, inicio: h };
  if (hora === 'entardecer')
    return { cobertura: 0.35 + acaso * 0.2, densidade: 0.45, altura: 0.55, inicio: h };
  return { cobertura: 0.22 + acaso * 0.28, densidade: 0.35 + acaso * 0.2, altura: 0.5, inicio: h };
}

function fabrica(condicao: Condicao): PerfilDaAtmosfera {
  const { hora, chuva, marca } = condicao;
  const noite = hora === 'noite';
  const entardecer = hora === 'entardecer';
  return {
    ceu: ceuDoDia(condicao),
    ceuDaChuva: 'tempestade',
    giroDoCeu: 0,
    sol: { elevacao: entardecer ? 6 : noite ? -8 : chuva ? 30 : 38, azimute: 215 },
    nuvens: nuvensDe(condicao),
    ar: {
      turbidez: chuva ? 18 : entardecer ? 8 : 4.5,
      rayleigh: chuva ? 0.6 : entardecer ? 2.6 : 1.6,
      mie: chuva ? 0.03 : 0.005,
    },
    nevoa: {
      densidade: entardecer ? 0.0014 : 0.0011,
      densidadeNaChuva: 0.0032,
      cor: noite
        ? chuva
          ? '#1b2230'
          : '#0c1220'
        : chuva
          ? '#9aa3ab'
          : entardecer
            ? '#e0b08a'
            : '#b4cce6',
      corNaChuva: noite ? '#1b2230' : '#9aa3ab',
      tom: '#ffffff',
      // Floresta (Spa) e chuva: névoa baixa entre as árvores.
      baixa: marca === 'floresta' ? 0.5 : chuva ? 0.15 : 0.1,
      corDoSol: noite ? '#1a2236' : entardecer ? '#ffb57a' : chuva ? '#c4c8cc' : '#fff1d6',
      forcaDoSol: noite ? 0 : entardecer ? 0.45 : chuva ? 0.05 : 0.2,
    },
    // Na chuva o céu gerado é cinza e sem sol: reflete com o brilho que tem no fundo.
    reflexos: noite ? 0.12 : chuva ? 0.9 : 0.3,
    ajuste: { sol: 1, ceu: 1, reflexos: 1, exposicao: 1 },
    tempestade: { sol: 1, ceu: 1, brilho: noite ? 0.25 : entardecer ? 0.6 : 1 },
  };
}

type Acerto = Ajuste<PerfilDaAtmosfera>;
/** Um céu para o tempo seco: na chuva continua o de tempestade, com o ar dela. */
const seco = (ceu: CeuDeFoto, resto: Acerto = {}): Acerto => ({
  ...resto,
  ceu,
  chuva: { ceu: 'tempestade', ...resto.chuva },
});

/**
 * O que cada circuito tem de seu (só o que muda da fábrica): o céu típico do fim de semana de
 * corrida, de que lado vem o sol e o ar do lugar.
 */
export const ATMOSFERA_POR_CIRCUITO: AjustesPorCircuito<PerfilDaAtmosfera> = {
  // ---------- dia ----------
  // Outono à beira do lago: sol limpo.
  albert_park: seco('sol', { nevoa: { densidade: 0.0009 } }),
  // Primavera em Xangai: ar cinza e pesado.
  shanghai: seco('nublado', { nevoa: { densidade: 0.0019, tom: '#f2efe6' } }),
  suzuka: seco('sol', { giroDoCeu: 60, nevoa: { densidade: 0.001 } }),
  // Calor úmido: sol forte e o horizonte branco.
  miami: seco('sol', { giroDoCeu: 120, nevoa: { densidade: 0.0013, tom: '#fffaf0' } }),
  villeneuve: seco('sol', { giroDoCeu: -60 }),
  // Maresia: o ar claro por cima do porto.
  monaco: seco('sol', { giroDoCeu: 40, nevoa: { densidade: 0.0014, tom: '#f4f9ff' } }),
  catalunya: seco('sol', { giroDoCeu: 150, nevoa: { densidade: 0.00045 } }),
  // Alpes: ar fino, a serra nítida e sem névoa baixa.
  red_bull_ring: seco('sol', { giroDoCeu: 90, nevoa: { densidade: 0.0007, baixa: 0.15 } }),
  // Verão inglês: céu fechado e luz macia.
  silverstone: seco('nublado', { giroDoCeu: 180, nevoa: { densidade: 0.0012 } }),
  // Ardenas: céu fechado e a névoa presa entre as árvores.
  spa: seco('nublado', { nevoa: { densidade: 0.0013, baixa: 0.7 } }),
  // Calor de agosto: ar parado e empoeirado.
  hungaroring: seco('sol', { giroDoCeu: 30, nevoa: { densidade: 0.0014, tom: '#fff6e6' } }),
  // Mar do Norte: vento, nuvem e areia no ar.
  zandvoort: seco('nublado', { giroDoCeu: 120, nevoa: { densidade: 0.0014, tom: '#fff8ea' } }),
  // Parque de Monza: bruma da manhã entre as árvores.
  monza: seco('sol', { giroDoCeu: -90, nevoa: { densidade: 0.0014, baixa: 0.35 } }),
  madring: seco('sol', { giroDoCeu: 75, nevoa: { densidade: 0.0009, tom: '#fff8ec' } }),
  baku: seco('sol', { giroDoCeu: -120, nevoa: { densidade: 0.0015, tom: '#fff4e2' } }),
  americas: seco('sol', { giroDoCeu: 200, nevoa: { densidade: 0.0008 } }),
  // 2.200 m de altitude com a poluição da cidade.
  rodriguez: seco('sol', { giroDoCeu: 45, nevoa: { densidade: 0.0019, tom: '#f7ead6' } }),
  // São Paulo: o tempo que vira a qualquer hora.
  interlagos: seco('nublado', { giroDoCeu: 90, nevoa: { densidade: 0.0012 } }),
  // ---------- noite ----------
  // Deserto: poeira que os refletores acendem.
  bahrain: { nevoa: { densidade: 0.0014, tom: '#ffe6c4' } },
  losail: { nevoa: { densidade: 0.0012, tom: '#ffecd2' } },
  // Mar Vermelho e Singapura: noite úmida, halo em volta das luzes.
  jeddah: { nevoa: { densidade: 0.0015, tom: '#e2f0ff' } },
  marina_bay: { nevoa: { densidade: 0.0018, tom: '#e6f2ff' } },
  // Deserto frio: ar seco, os prédios nítidos até longe.
  vegas: { ajuste: { sol: 1.25, ceu: 1.15 }, nevoa: { densidade: 0.0007, tom: '#ffeedd' } },
  // ---------- entardecer ----------
  yas_marina: { nevoa: { densidade: 0.0013, tom: '#fff0e2' } },
};

export const atmosferaDe = (condicao: Condicao) =>
  comAjustes(fabrica(condicao), ATMOSFERA_POR_CIRCUITO, condicao);
