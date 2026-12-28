import type { Object3D } from 'three';
import { kitDeTexto } from '@drs/contracts';

/**
 * Deixa num carro só as peças do kit escolhido (kit.ts em contracts). O modelo
 * traz todas as opções, cada uma num nó com `peca` e `opcao`; as outras saem
 * desta cópia. Um carro sem kit fica como está.
 */
export function montarKit(copia: Object3D, veiculo: string, texto?: string | null) {
  const kit = kitDeTexto(veiculo, texto);
  const sobras: Object3D[] = [];
  copia.traverse((no) => {
    const { peca, opcao } = no.userData as { peca?: string; opcao?: string };
    if (peca && opcao && kit[peca] !== opcao) sobras.push(no);
  });
  for (const no of sobras) no.removeFromParent();
}
