import { describe, expect, it } from 'vitest';
import { pistaDoCircuito } from '../src/features/corrida/pista';
import { ladoNaLinhaIdeal } from '../src/features/corrida/ao-vivo/linhaIdeal';
import {
  COMPRIMENTO_NA_FILA,
  LARGURA_DO_CARRO,
  arrumarCarros,
  novoEstadoDosLados,
} from '../src/features/corrida/ao-vivo/semSobrepor';

/** O valor que o teste sabe que existe (falha alto se não existir). */
function certo<T>(valor: T | null | undefined): T {
  if (valor === null || valor === undefined) throw new Error('faltou valor no teste');
  return valor;
}

const pista = certo(pistaDoCircuito('interlagos'));
let volta = 0;
for (let i = 0; i < 2000; i += 1) {
  const [ax, ay] = pista.pontoEm(i / 2000);
  const [bx, by] = pista.pontoEm((i + 1) / 2000);
  volta += Math.hypot(bx - ax, by - ay);
}

/** Gerador simples e repetível. */
function sorteio(semente: number) {
  let x = semente;
  return () => {
    x = (x * 1664525 + 1013904223) % 4294967296;
    return x / 4294967296;
  };
}

/** Confere todos os pares: em fila (centros ≥ carro) ou lado a lado (≥ largura). */
function sobrepostos(desenhados: { s: number; lado: number }[]) {
  const ruins: string[] = [];
  for (let i = 0; i < desenhados.length; i += 1) {
    for (let j = i + 1; j < desenhados.length; j += 1) {
      const a = certo(desenhados[i]);
      const b = certo(desenhados[j]);
      let ds = Math.abs(a.s - b.s) % volta;
      ds = Math.min(ds, volta - ds);
      if (ds < COMPRIMENTO_NA_FILA - 0.01 && Math.abs(a.lado - b.lado) < LARGURA_DO_CARRO - 0.01)
        ruins.push(`${i}×${j} ds=${ds.toFixed(1)} lado=${Math.abs(a.lado - b.lado).toFixed(1)}`);
    }
  }
  return ruins;
}

function simular(opcoes: {
  carros: number;
  inicio: number;
  /** Separação entre carros (em voltas). */
  separacao: number;
  quadros: number;
  semente: number;
  safetyCar?: boolean;
}) {
  const r = sorteio(opcoes.semente);
  const estado = novoEstadoDosLados();
  const limite = pista.largura / 2 - LARGURA_DO_CARRO / 2 - 0.8;
  // Cada carro anda no ritmo da pista (lento na curva), com um pouco de diferença.
  const carros = Array.from({ length: opcoes.carros }, (_, k) => ({
    progresso: 3 + opcoes.inicio - k * opcoes.separacao * (0.3 + r() * 1.4),
    ritmo: 1 + (r() - 0.5) * 0.06,
  }));
  let pior = 0;
  let maiorPulo = 0;
  let saltoDeTras = 0;
  const recuoAntes = new Map<number, number>();
  const anterior = new Map<number, { s: number; lado: number }>();
  const problemas: string[] = [];
  for (let q = 0; q < opcoes.quadros; q += 1) {
    const agora = q * 16;
    for (const c of carros) {
      const v = pista.velocidadeEm(c.progresso);
      c.progresso += (0.016 / 75) * c.ritmo * (v / 200);
    }
    const lider = Math.max(...carros.map((c) => c.progresso));
    const arrumados = arrumarCarros(
      carros.map((c, indice) => ({
        indice,
        progresso: c.progresso,
        ideal: ladoNaLinhaIdeal(pista, c.progresso),
      })),
      {
        volta,
        largura: pista.largura,
        estado,
        agora,
        obstaculos: opcoes.safetyCar ? [{ progresso: lider + 0.006, lado: 0 }] : [],
      },
    );
    const desenhados = carros.map((c, indice) => {
      const a = certo(arrumados.get(indice));
      pior = Math.max(pior, Math.abs(a.lado));
      const salto = (a.recuo - (recuoAntes.get(indice) ?? 0)) * volta;
      if (q > 60) saltoDeTras = Math.max(saltoDeTras, salto);
      recuoAntes.set(indice, a.recuo);
      return { s: (c.progresso - a.recuo) * volta, lado: a.lado };
    });
    if (opcoes.safetyCar) desenhados.push({ s: (lider + 0.006) * volta, lado: 0 });
    problemas.push(...sobrepostos(desenhados).map((p) => `quadro ${q}: ${p}`));
    desenhados.slice(0, opcoes.carros).forEach((d, indice) => {
      const antes = anterior.get(indice);
      if (antes && q > 0) maiorPulo = Math.max(maiorPulo, Math.abs(d.lado - antes.lado));
      anterior.set(indice, d);
    });
  }
  return { problemas, pior, limite, maiorPulo, saltoDeTras };
}

describe('carros sem se sobrepor na tela da corrida', () => {
  it('carro sozinho fica na linha ideal, sem recuo', () => {
    const estado = novoEstadoDosLados();
    const a = arrumarCarros([{ indice: 0, progresso: 2.3, ideal: 6 }], {
      volta,
      largura: pista.largura,
      estado,
    }).get(0);
    expect(a?.lado).toBe(6);
    expect(a?.recuo).toBe(0);
  });

  it('dois carros no mesmo lugar: lado a lado com folga ou em fila', () => {
    const estado = novoEstadoDosLados();
    const r = arrumarCarros(
      [
        { indice: 0, progresso: 1.5, ideal: 0 },
        { indice: 1, progresso: 1.5, ideal: 0 },
        { indice: 2, progresso: 1.5, ideal: 0 },
      ],
      { volta, largura: pista.largura, estado },
    );
    const d = [0, 1, 2].map((i) => ({
      s: (1.5 - certo(r.get(i)).recuo) * volta,
      lado: certo(r.get(i)).lado,
    }));
    expect(sobrepostos(d)).toEqual([]);
  });

  it('na linha de chegada (volta 2,999 e 3,001) também vale', () => {
    const estado = novoEstadoDosLados();
    const r = arrumarCarros(
      [
        { indice: 0, progresso: 3.0005, ideal: 0 },
        { indice: 1, progresso: 1.9998, ideal: 0 },
      ],
      { volta, largura: pista.largura, estado },
    );
    const d = [
      { s: (3.0005 - certo(r.get(0)).recuo) * volta, lado: certo(r.get(0)).lado },
      { s: (1.9998 - certo(r.get(1)).recuo) * volta, lado: certo(r.get(1)).lado },
    ];
    expect(sobrepostos(d)).toEqual([]);
  });

  // Pontos da volta: curva lenta, reta, e o pelotão inteiro colado.
  const cenas = [
    { nome: 'curva lenta', inicio: 0.09, separacao: 0.0015 },
    { nome: 'reta', inicio: 0.93, separacao: 0.002 },
    { nome: 'pelotão colado', inicio: 0.4, separacao: 0.0006 },
    { nome: 'volta inteira', inicio: 0.2, separacao: 0.004 },
  ];
  for (const cena of cenas) {
    it(`${cena.nome}: 20 carros por 10 s, ninguém se cruza, sem pulo e dentro da pista`, () => {
      for (const semente of [1, 7, 42]) {
        const { problemas, pior, limite, maiorPulo, saltoDeTras } = simular({
          carros: 20,
          quadros: 620,
          semente,
          ...cena,
        });
        expect(problemas.slice(0, 5)).toEqual([]);
        expect(pior).toBeLessThanOrEqual(limite + 1e-9);
        // Mola: no máximo 0,5 de lado por quadro (a faixa tem 10,4).
        expect(maiorPulo).toBeLessThan(0.6);
        // Depois de 1 s (o bolo do começo se arruma), ninguém é jogado para trás num pulo:
        // o "ficar atrás" cresce freando (antes chegava a um carro inteiro de uma vez).
        expect(saltoDeTras).toBeLessThan(3);
      }
    });
  }

  it('safety car: o pelotão não entra nele', () => {
    const { problemas } = simular({
      carros: 20,
      quadros: 400,
      semente: 3,
      inicio: 0.3,
      separacao: 0.0008,
      safetyCar: true,
    });
    expect(problemas.slice(0, 5)).toEqual([]);
  });
});
