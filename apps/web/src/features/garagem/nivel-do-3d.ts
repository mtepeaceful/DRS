import { aparelhoForte, desenhoPorSoftware, nomeDaPlaca } from './suporte';

/**
 * Quanto o palco 3D do carro pode gastar neste aparelho.
 *
 * - leve: resolução 1x, sem sombra, sem efeitos (o mesmo do desenho por software).
 * - medio: resolução da tela, sombra comum, sem os efeitos de estúdio.
 * - maximo: resolução 2x, efeitos de estúdio, piso espelhado e texturas 4K.
 *
 * O modo máximo só entra sozinho com placa de vídeo dedicada: num PC com a
 * placa integrada ao processador (a maioria dos PCs de trabalho), ele trava o
 * navegador mesmo com processador e memória de sobra.
 */
export type NivelDo3d = 'leve' | 'medio' | 'maximo';
export type EscolhaDeQualidade = 'automatica' | NivelDo3d;

const CHAVE_DA_ESCOLHA = 'drs:qualidade-3d';
const CHAVE_DO_PESADO = 'drs:3d-pesado';
const CHAVE_ABRINDO = 'drs:3d-abrindo';
/** Uma queda mais velha que isso não conta mais (o navegador pode ter sido atualizado). */
const VALIDADE_DA_QUEDA_MS = 7 * 24 * 60 * 60 * 1000;

function ler(chave: string) {
  try {
    return localStorage.getItem(chave);
  } catch {
    return null;
  }
}

function gravar(chave: string, valor: string | null) {
  try {
    if (valor === null) {
      localStorage.removeItem(chave);
    } else {
      localStorage.setItem(chave, valor);
    }
  } catch {
    // Sem armazenamento: vale só para esta visita.
  }
}

/**
 * Placas dedicadas (ou chips com GPU forte, como os da Apple). As integradas
 * (Intel UHD/Iris, Radeon Graphics/Vega de notebook, Mali, Adreno) e os nomes
 * escondidos pelo navegador ficam de fora.
 */
const DEDICADA = /nvidia|geforce|quadro|rtx|gtx|radeon rx|radeon pro|apple m\d/i;

/** A placa aguenta o modo máximo? */
export function placaDedicada(nome: string) {
  return DEDICADA.test(nome);
}

export function escolhaDeQualidade(): EscolhaDeQualidade {
  const salva = ler(CHAVE_DA_ESCOLHA);
  return salva === 'leve' || salva === 'medio' || salva === 'maximo' ? salva : 'automatica';
}

export function escolherQualidade(escolha: EscolhaDeQualidade) {
  gravar(CHAVE_DA_ESCOLHA, escolha === 'automatica' ? null : escolha);
  if (escolha !== 'leve') {
    // Quem pede de novo mais qualidade ganha outra chance.
    gravar(CHAVE_DO_PESADO, null);
    quedaAnterior = false;
    leveNestaVisita = false;
  }
}

/** O nível automático: o que o aparelho deve aguentar sem travar. */
export function nivelAutomatico(): NivelDo3d {
  if (desenhoPorSoftware() || caiuAntes() || leveNestaVisita) {
    return 'leve';
  }
  if (ler(CHAVE_DO_PESADO)) {
    return 'medio';
  }
  return aparelhoForte() && placaDedicada(nomeDaPlaca()) ? 'maximo' : 'medio';
}

/** O nível que o palco usa agora (a escolha da pessoa vale mais que o automático). */
export function nivelDo3d(): NivelDo3d {
  if (desenhoPorSoftware()) {
    return 'leve';
  }
  const escolha = escolhaDeQualidade();
  return escolha === 'automatica' ? nivelAutomatico() : escolha;
}

/** O modo máximo pesou demais aqui: daqui em diante o automático fica no médio. */
export function marcarComoPesado() {
  gravar(CHAVE_DO_PESADO, '1');
}

/**
 * Proteção contra o navegador cair: a marca é gravada antes de o 3D abrir e
 * apagada depois que ele desenha por alguns segundos (ou quando a página sai
 * normalmente). Se a marca ainda está lá na visita seguinte, o navegador caiu
 * com o 3D aberto.
 */
export function marcarAbrindo() {
  gravar(CHAVE_ABRINDO, String(Date.now()));
}

export function desmarcarAbrindo() {
  gravar(CHAVE_ABRINDO, null);
}

function marcaDeQueda() {
  const quando = Number(ler(CHAVE_ABRINDO));
  return Number.isFinite(quando) && quando > 0 && Date.now() - quando < VALIDADE_DA_QUEDA_MS;
}

// Lida uma vez, quando a página abre: a marca gravada por um palco desta
// mesma visita não é queda.
let quedaAnterior = typeof window === 'undefined' ? false : marcaDeQueda();
let leveNestaVisita = false;

/** O navegador caiu com o 3D aberto na visita anterior. */
export function caiuAntes() {
  return quedaAnterior;
}

/**
 * A pessoa pediu para ver o 3D mesmo assim: abre no leve nesta visita, e o
 * automático não volta mais ao máximo neste navegador.
 */
export function abrirLeveDepoisDaQueda() {
  quedaAnterior = false;
  leveNestaVisita = true;
  desmarcarAbrindo();
  marcarComoPesado();
}
