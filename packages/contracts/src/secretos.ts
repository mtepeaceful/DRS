/**
 * Os itens secretos: o token e os carros do topo do Senna. É só o selo que
 * aparece na carta; a raridade de sorteio deles continua a mais alta.
 */
const SECRETOS: ReadonlySet<string> = new Set(['senna', 'carro:senna-mp4-4', 'carro:senna-mp4-5']);

/** `id` de um token de piloto ou de um carro. */
export function ehSecreto(id: string) {
  return SECRETOS.has(id);
}
