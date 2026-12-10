import { equipePorId } from '../montagem/catalogo';

/** A cor de cada carro no replay. Dois carros da mesma equipe: o segundo usa a cor secundária. */
export function coresDosCarros(equipes: readonly string[]) {
  const usadas = new Set<string>();

  return equipes.map((id) => {
    const equipe = equipePorId(id);
    const principal = equipe?.cor ?? '#e10600';
    const cor = usadas.has(principal) ? (equipe?.corSecundaria ?? '#ffffff') : principal;
    usadas.add(cor);
    return cor;
  });
}

/** O nome que aparece no replay: carros oficiais mostram o nome da equipe. */
export function nomeNoReplay(carro: { id: string; nome: string; equipe: string }, oficial: string) {
  return carro.id.startsWith('oficial:')
    ? `${oficial} ${equipePorId(carro.equipe)?.nome ?? carro.equipe}`
    : carro.nome;
}
