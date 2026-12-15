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
process.stdout.write(texto);
