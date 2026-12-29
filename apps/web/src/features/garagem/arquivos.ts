import lista from './arquivos-dos-modelos.json';
import type { ModeloDoSite } from './modelos';

/**
 * Os endereços dos arquivos de cada carro. Os nomes levam um pedaço do hash
 * do conteúdo (feitos por scripts/preparar-modelos.mjs): o navegador guarda
 * /modelos sem prazo e um arquivo novo sempre tem outro nome.
 *
 * Fica fora de modelo.ts para as páginas usarem sem carregar o three.js.
 */
const ARQUIVOS: Record<
  ModeloDoSite,
  {
    completo: string;
    leve: string;
    lado: string;
    /** Só os carros que trazem o volante separado do cockpit. */
    volante?: string;
    /** Nome do material → textura 4K dele (só pintura e logos, quando há original). */
    em4k?: Record<string, string>;
  }
> = lista;

export type Detalhe = 'leve' | 'completo';

export function enderecoDoModelo(modelo: ModeloDoSite, detalhe: Detalhe) {
  return `/modelos/${modelo}/${ARQUIVOS[modelo][detalhe]}`;
}

/** A foto de lado do carro, para quem não tem 3D e enquanto o 3D chega. */
export function enderecoDoLado(modelo: ModeloDoSite) {
  return `/modelos/${modelo}/${ARQUIVOS[modelo].lado}`;
}

/**
 * O volante do carro sozinho (um .glb de ~0,5–0,9 MB), centrado na origem. Um
 * carro de coleção sem volante separado não tem.
 */
export function enderecoDoVolante(modelo: ModeloDoSite) {
  const { volante } = ARQUIVOS[modelo];
  return volante ? `/modelos/${modelo}/${volante}` : null;
}

/** As texturas 4K do carro, por nome de material (vazio quando não há). */
export function texturasEm4kDo(modelo: ModeloDoSite): Record<string, string> {
  const em4k = ARQUIVOS[modelo].em4k ?? {};
  return Object.fromEntries(
    Object.entries(em4k).map(([material, arquivo]) => [material, `/modelos/${modelo}/${arquivo}`]),
  );
}

const leves = new Map<ModeloDoSite, Promise<ArrayBuffer>>();

/**
 * Baixa a versão leve (um .glb de ~300 KB) sem esperar o three.js: as duas
 * coisas descem ao mesmo tempo. Pedir de novo devolve o mesmo download.
 */
export function baixarLeve(modelo: ModeloDoSite): Promise<ArrayBuffer> {
  let pedido = leves.get(modelo);

  if (!pedido) {
    pedido = fetch(enderecoDoModelo(modelo, 'leve')).then((resposta) => {
      if (!resposta.ok) {
        throw new Error(`Não deu para baixar o carro (${resposta.status}).`);
      }

      return resposta.arrayBuffer();
    });
    leves.set(modelo, pedido);
    // Se a rede falhar, o próximo pedido tenta de novo.
    pedido.catch(() => leves.delete(modelo));
  }

  return pedido;
}

interface ConexaoDoNavegador {
  saveData?: boolean;
  effectiveType?: string;
}

/**
 * Só adianta downloads quando a conexão é boa e a pessoa não pediu para
 * economizar dados.
 */
export function conexaoBoa() {
  const conexao = (navigator as Navigator & { connection?: ConexaoDoNavegador }).connection;

  if (!conexao) {
    return true;
  }

  return !conexao.saveData && (conexao.effectiveType ?? '4g') === '4g';
}

/** Roda quando o navegador estiver parado, sem disputar com a página. */
export function quandoParado(tarefa: () => void) {
  if ('requestIdleCallback' in window) {
    requestIdleCallback(tarefa, { timeout: 4000 });
  } else {
    setTimeout(tarefa, 1500);
  }
}
