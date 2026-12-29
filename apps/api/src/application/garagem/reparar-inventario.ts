import {
  diarioVazio,
  type InventarioDTO,
  inventarioSchema,
  inventarioVazio,
  oficinaVazia,
  pilotoNovo,
} from '@drs/contracts';

type Problema = NonNullable<
  ReturnType<typeof inventarioSchema.safeParse>['error']
>['issues'][number];
type Caminho = readonly PropertyKey[];
type No = Record<PropertyKey, unknown>;

export interface InventarioLido {
  inventario: InventarioDTO;
  /** Onde estava cada defeito consertado (vazio = os dados estavam bons). */
  defeitos: string[];
}

/** Cada rodada conserta todos os defeitos à vista; tirar um pedaço pode mostrar outro. */
const RODADAS = 20;

/** O valor que entra no lugar de um campo obrigatório que se perdeu. */
const PADRAO = {
  pecas: {},
  bases: [],
  oficina: { ...oficinaVazia(), baus: [] },
  diario: diarioVazio(),
  piloto: pilotoNovo(),
};

function ehNo(valor: unknown): valor is No {
  return typeof valor === 'object' && valor !== null;
}

function noCaminho(raiz: unknown, caminho: Caminho): unknown {
  let atual = raiz;

  for (const chave of caminho) {
    if (!ehNo(atual) || !Object.hasOwn(atual, chave)) return undefined;
    atual = atual[chave];
  }

  return atual;
}

/** Troca o pedaço pelo valor padrão ou, se não houver um, tira só ele. */
function trocarOuTirar(raiz: No, caminho: Caminho) {
  const chave = caminho.at(-1);
  const pai = noCaminho(raiz, caminho.slice(0, -1));

  if (chave === undefined || !ehNo(pai)) return;

  // A oficina e a progressão diária são opcionais: sem elas, a pessoa recomeça só essa parte.
  const opcional = chave === 'oficina' || chave === 'diario' || chave === 'piloto';
  const padrao = opcional ? undefined : noCaminho(PADRAO, caminho);

  if (padrao !== undefined) {
    pai[chave] = structuredClone(padrao);
  } else if (Array.isArray(pai)) {
    pai.splice(Number(chave), 1);
  } else if (Object.hasOwn(pai, chave)) {
    Reflect.deleteProperty(pai, chave);
  } else {
    // Faltava um campo sem o qual o item não existe: sai o item.
    trocarOuTirar(raiz, caminho.slice(0, -1));
  }
}

/** Uma peça, um item da coleção ou um token: a chave diz que é da pessoa. */
function ehPosse(caminho: Caminho) {
  const [primeira, segunda] = caminho;
  return (
    (caminho.length === 2 && (primeira === 'pecas' || primeira === 'colecao')) ||
    (caminho.length === 3 && primeira === 'piloto' && segunda === 'tokens')
  );
}

function consertar(raiz: No, problema: Problema) {
  const caminho = problema.path;

  // A carteira de teste do god mode não vale nada: com defeito, recomeça.
  if (caminho[0] === 'godMode') {
    Reflect.deleteProperty(raiz, 'godMode');
    return;
  }

  const chave = caminho.at(-1);
  const pai = noCaminho(raiz, caminho.slice(0, -1));

  if (chave === undefined || !ehNo(pai)) return;

  const valor = pai[chave];

  if (problema.code === 'invalid_key') {
    Reflect.deleteProperty(pai, chave);
  } else if (typeof valor === 'number' && problema.code === 'too_small') {
    pai[chave] = Number(problema.minimum);
  } else if (typeof valor === 'number' && problema.code === 'too_big') {
    pai[chave] = Number(problema.maximum);
  } else if (
    typeof valor === 'number' &&
    problema.code === 'invalid_type' &&
    problema.expected === 'int'
  ) {
    pai[chave] = Math.floor(valor);
  } else if (Array.isArray(valor) && problema.code === 'too_big') {
    pai[chave] = valor.slice(0, Number(problema.maximum));
  } else if (ehPosse(caminho)) {
    // A chave diz que a pessoa tem o item: perde-se o nível ou a quantidade, não o item.
    pai[chave] = 1;
  } else {
    trocarOuTirar(raiz, caminho);
  }
}

/**
 * Lê o inventário guardado. Se ele vier com defeito, conserta só o pedaço
 * estragado: o resto das peças, cartas e baús continua com a pessoa.
 */
export function lerInventario(guardado: unknown): InventarioLido {
  const direto = inventarioSchema.safeParse(guardado);

  if (direto.success) return { inventario: direto.data, defeitos: [] };
  if (!ehNo(guardado) || Array.isArray(guardado)) {
    return { inventario: inventarioVazio(), defeitos: ['inventario'] };
  }

  const copia: No = structuredClone(guardado);
  const defeitos = new Set<string>();

  for (let rodada = 0; rodada < RODADAS; rodada += 1) {
    const lido = inventarioSchema.safeParse(copia);

    if (lido.success) return { inventario: lido.data, defeitos: [...defeitos] };

    // De trás para a frente: tirar um item da lista não muda a posição dos anteriores.
    for (const problema of lido.error.issues.toReversed()) {
      defeitos.add(problema.path.map(String).join('.'));
      consertar(copia, problema);
    }
  }

  return { inventario: inventarioVazio(), defeitos: [...defeitos] };
}
