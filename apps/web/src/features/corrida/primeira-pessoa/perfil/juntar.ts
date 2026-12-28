// Junta os valores de fábrica com o acerto do circuito (e o da condição do dia).
import type { Ajuste, AjustesPorCircuito, Condicao } from './tipos';

const ehGrupo = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

function porCima<T extends object>(base: T, acerto: object | undefined): T {
  if (!acerto) return base;
  const saida = { ...base } as Record<string, unknown>;
  for (const [chave, valor] of Object.entries(acerto)) {
    // Só o que existe no perfil: `chuva`, `noite` e `entardecer` são tratados à parte.
    if (valor === undefined || !(chave in base)) continue;
    const antes = saida[chave];
    saida[chave] = ehGrupo(antes) && ehGrupo(valor) ? porCima(antes, valor) : valor;
  }
  return saida as T;
}

/** Fábrica < circuito < hora do dia < chuva. */
export function comAjustes<T extends object>(
  fabrica: T,
  ajustes: AjustesPorCircuito<T>,
  { id, hora, chuva }: Condicao,
): T {
  const doCircuito: Ajuste<T> | undefined = Object.hasOwn(ajustes, id) ? ajustes[id] : undefined;
  if (!doCircuito) return fabrica;
  let saida = porCima(fabrica, doCircuito);
  if (hora !== 'dia') saida = porCima(saida, doCircuito[hora]);
  if (chuva) saida = porCima(saida, doCircuito.chuva);
  return saida;
}
