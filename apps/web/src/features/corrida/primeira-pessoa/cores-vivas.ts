import { NIVEL } from './contexto';

// Cores e contraste mais fortes. Sem escolha da pessoa, ligado no Leve e no Médio.
// Não importa a cena nem as câmeras: os dois lados dependem daqui.
const CHAVE = 'drs:cores-vivas';

function ler() {
  try {
    const salva = localStorage.getItem(CHAVE);
    if (salva !== null) return salva === '1';
  } catch {
    // Sem armazenamento, vale o padrão do nível.
  }
  return NIVEL === 'leve' || NIVEL === 'medio';
}

let ligadas = ler();
let aoTrocar = () => {};

export const coresVivasLigadas = () => ligadas;

/** Quem desenha avisa aqui como refazer as cores. */
export function aoTrocarCoresVivas(refazer: () => void) {
  aoTrocar = refazer;
}

export function usarCoresVivas(ligado: boolean) {
  ligadas = ligado;
  try {
    localStorage.setItem(CHAVE, ligado ? '1' : '0');
  } catch {
    // A escolha vale só até recarregar.
  }
  aoTrocar();
}
