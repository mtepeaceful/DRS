// Depois de um deploy, os arquivos JS da versão anterior somem do servidor. Quem
// estava com o site aberto pede um pedaço que não existe mais e a página quebra
// ("Failed to fetch dynamically imported module"). Recarregar busca a versão nova.

const CHAVE = 'drs:recarregou-por-versao-nova';
// Se recarregar não resolver, não entra em laço: tenta de novo só depois disso.
const INTERVALO_MINIMO_MS = 30_000;

const PADROES = [
  /Failed to fetch dynamically imported module/i,
  /error loading dynamically imported module/i,
  /Importing a module script failed/i,
  /Unable to preload CSS/i,
  /'text\/html' is not a valid JavaScript MIME type/i,
];

export function ehArquivoDeVersaoAntiga(erro: unknown): boolean {
  const mensagem = erro instanceof Error ? erro.message : String(erro ?? '');
  return PADROES.some((padrao) => padrao.test(mensagem));
}

/** Recarrega a página uma vez; devolve false se já tentou há pouco. */
export function recarregarParaVersaoNova(): boolean {
  try {
    const ultima = Number(sessionStorage.getItem(CHAVE) ?? 0);
    if (Date.now() - ultima < INTERVALO_MINIMO_MS) return false;
    sessionStorage.setItem(CHAVE, String(Date.now()));
  } catch {
    // Sem sessionStorage (modo privado antigo): recarrega mesmo assim.
  }
  window.location.reload();
  return true;
}
