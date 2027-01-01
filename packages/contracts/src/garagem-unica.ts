import { carroDoMontado } from './carros.js';
import type { CarroMontadoDTO, GaragemDoUsuarioDTO } from './garagem.js';
import { fichaDoCarro } from './garagem.js';

/**
 * A garagem tem um cartão por carro, com uma personalização só. Por dentro os
 * carros continuam em vagas; quem já tinha repetidos do mesmo carro fica com um
 * no cartão e os outros em "Carros antigos", sem perder nenhum.
 */
export interface GaragemOrganizada {
  /** O id do carro (`carro:…`) → a vaga com a personalização dele. */
  doCartao: Map<string, number>;
  /** As vagas dos repetidos. */
  antigos: number[];
}

/** De que cartão é um carro guardado. Sem `carro`, é o F1 de 2026 da equipe. */
export function idDoCartao(carro: Pick<CarroMontadoDTO, 'carro' | 'base'>): string {
  return carroDoMontado(carro)?.id ?? carro.carro ?? `carro:f1-2026-${carro.base.equipe}`;
}

/**
 * Entre repetidos, vai para o cartão: o do perfil, senão o que corre, senão o
 * de maior nota. Os marcados como antigos só entram se não sobrar outro.
 */
export function organizarGaragem({
  vagas,
  exposto,
  escalados,
}: GaragemDoUsuarioDTO): GaragemOrganizada {
  const correndo = new Set(Object.values(escalados ?? {}));
  const peso = (carro: CarroMontadoDTO, vaga: number) =>
    (carro.antigo ? 0 : 1_000_000) +
    (vaga === exposto ? 100_000 : 0) +
    (correndo.has(vaga) ? 10_000 : 0) +
    (fichaDoCarro(carro)?.nota ?? 0);
  const doCartao = new Map<string, number>();
  const antigos: number[] = [];

  vagas.forEach((carro, vaga) => {
    if (!carro) return;
    const id = idDoCartao(carro);
    const atual = doCartao.get(id);
    const outro = atual === undefined ? null : vagas[atual];
    if (atual === undefined || !outro) {
      doCartao.set(id, vaga);
    } else if (peso(carro, vaga) > peso(outro, atual)) {
      antigos.push(atual);
      doCartao.set(id, vaga);
    } else {
      antigos.push(vaga);
    }
  });

  return { doCartao, antigos: antigos.sort((a, b) => a - b) };
}

/**
 * Põe um repetido no cartão: os outros do mesmo carro viram antigos, e o
 * perfil e a escala passam para ele.
 */
export function usarAntigo<G extends GaragemDoUsuarioDTO>(garagem: G, vaga: number): G {
  const escolhido = garagem.vagas[vaga];
  if (!escolhido) return garagem;
  const id = idDoCartao(escolhido);
  const doMesmo = (indice: number) => {
    const carro = garagem.vagas[indice];
    return carro ? idDoCartao(carro) === id : false;
  };
  const vagas = garagem.vagas.map((carro, indice) => {
    if (!carro || !doMesmo(indice)) return carro;
    const semMarca = { ...carro };
    delete semMarca.antigo;
    return indice === vaga ? semMarca : { ...semMarca, antigo: true as const };
  });
  const passar = (de: number) => (doMesmo(de) ? vaga : de);
  const escalados =
    garagem.escalados &&
    Object.fromEntries(Object.entries(garagem.escalados).map(([liga, de]) => [liga, passar(de)]));

  return {
    ...garagem,
    vagas,
    exposto: garagem.exposto === null ? null : passar(garagem.exposto),
    ...(escalados ? { escalados } : {}),
  };
}
