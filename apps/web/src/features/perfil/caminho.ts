/**
 * O caminho do perfil aberto de um apelido. Fica fora de api.ts porque o topo de
 * todas as páginas usa: os formatos do perfil trazem junto o motor da corrida.
 */
export function caminhoDoPerfil(apelido: string) {
  return `/perfil/@${apelido}`;
}
