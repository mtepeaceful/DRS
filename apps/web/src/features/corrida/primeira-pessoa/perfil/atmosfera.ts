// O perfil da atmosfera: céu, sol, luz do céu, reflexos e o ar.
import { comAjustes } from './juntar';
import type { AjustesPorCircuito, CeuDeFoto, Condicao, PerfilDaAtmosfera } from './tipos';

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
      cor: noite ? '#0c1220' : chuva ? '#9aa3ab' : entardecer ? '#e0b08a' : '#b4cce6',
      corNaChuva: '#9aa3ab',
      // Floresta (Spa) e chuva: névoa baixa entre as árvores.
      baixa: marca === 'floresta' ? 0.5 : chuva ? 0.15 : 0.1,
      corDoSol: noite ? '#1a2236' : entardecer ? '#ffb57a' : chuva ? '#c4c8cc' : '#fff1d6',
      forcaDoSol: noite ? 0 : entardecer ? 0.45 : chuva ? 0.05 : 0.2,
    },
    reflexos: noite ? 0.12 : 0.3,
    ajuste: { sol: 1, ceu: 1, reflexos: 1, exposicao: 1 },
    tempestade: { sol: 0.15, ceu: 2.2 },
  };
}

/** O que cada circuito tem de seu (só o que muda da fábrica). */
export const ATMOSFERA_POR_CIRCUITO: AjustesPorCircuito<PerfilDaAtmosfera> = {};

export const atmosferaDe = (condicao: Condicao) =>
  comAjustes(fabrica(condicao), ATMOSFERA_POR_CIRCUITO, condicao);
