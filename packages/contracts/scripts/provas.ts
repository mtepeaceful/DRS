// Banco de provas completo: as 24 pistas, 8 sementes, corrida normal.
// Uso: pnpm --filter @drs/contracts provas [arquivo.md]
import { writeFileSync } from 'node:fs';
import {
  bancoDeProvas,
  medirCompetitividade,
  PROVA_COMPLETA,
  tabelaDaCompetitividade,
  tabelaDoBanco,
} from '../dist/index.js';

const inicio = Date.now();
const linhas = bancoDeProvas(PROVA_COMPLETA);
const problemas = linhas.filter((l) => l.veredicto !== 'ok');
const competitividade = medirCompetitividade(['mclaren', 'williams', 'cadillac'], PROVA_COMPLETA);
const texto = [
  '# Banco de provas',
  '',
  `${PROVA_COMPLETA.circuitos.length} pistas × ${PROVA_COMPLETA.sementes.length} sementes, corrida normal, pista seca, carro padrão Mercedes contra o grid de reserva. Cada peça trocada sozinha; mesmas sementes do carro padrão.`,
  '',
  's/v = segundos por volta no ritmo de voltas limpas (negativo = mais rápido). pp = pontos percentuais. Posições positivas = chega mais na frente.',
  '',
  tabelaDoBanco(linhas),
  '',
  '## Carro do usuário sem peças (no automático, piloto neutro)',
  '',
  'Meta: McLaren ~8º–12º, Cadillac ~18º–20º, Williams entre os dois (24 carros no grid).',
  '',
  tabelaDaCompetitividade(competitividade),
  '',
  `Dominantes: ${problemas.filter((l) => l.veredicto === 'dominante').length} · Inúteis: ${problemas.filter((l) => l.veredicto === 'inutil').length} · ${((Date.now() - inicio) / 1000).toFixed(1)} s`,
  '',
].join('\n');

const destino = process.argv[2];
if (destino) writeFileSync(destino, texto);

// A ficha da peça (T11) lê estes números: o efeito provado de cada peça.
const r = (valor: number, casas = 2) => Number(valor.toFixed(casas));
const efeitos = Object.fromEntries(
  linhas.map(({ categoria, peca, efeito: e }) => [
    `${categoria}:${peca}`,
    {
      reta: r(e.segundos.reta),
      mista: r(e.segundos.mista),
      travada: r(e.segundos.travada),
      posicoes: r(e.posicoes, 1),
      quebra: r(e.quebra, 1),
    },
  ]),
);
writeFileSync(
  new URL('../src/efeitos-provados.ts', import.meta.url),
  [
    '// Gerado por `pnpm --filter @drs/contracts provas docs/banco-de-provas.md`. Não editar à mão.',
    `// ${PROVA_COMPLETA.circuitos.length} pistas × ${PROVA_COMPLETA.sementes.length} sementes, corrida normal, carro padrão Mercedes.`,
    "import type { EfeitoProvado } from './ficha-da-peca.js';",
    '',
    `export const EFEITOS_PROVADOS: Record<string, EfeitoProvado> = ${JSON.stringify(efeitos, null, 2)};`,
    '',
  ].join('\n'),
);
process.stdout.write(texto);
