/** [1950, 1951, 1952, 1960] vira "1950–1952, 1960". */
export function faixasDeAnos(anos: number[]) {
  const faixas: [number, number][] = [];

  for (const ano of anos.toSorted((a, b) => a - b)) {
    const ultima = faixas.at(-1);

    if (ultima && ano <= ultima[1] + 1) {
      ultima[1] = ano;
    } else {
      faixas.push([ano, ano]);
    }
  }

  return faixas.map(([de, ate]) => (de === ate ? `${de}` : `${de}–${ate}`)).join(', ');
}
