/** Depois de entrar, só volta para um caminho do próprio site. */
export function destinoSeguro(destino: string | null, padrao = '/conta') {
  return destino?.startsWith('/') && !destino.startsWith('//') ? destino : padrao;
}
