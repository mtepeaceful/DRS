/** Regras da conta, iguais no site e na API. */

/** O apelido vira o endereço do perfil (/perfil/@apelido). */
export const APELIDO = { minimo: 3, maximo: 20, formato: /^[a-zA-Z0-9_]+$/ } as const;

export const SENHA = { minimo: 10, maximo: 128 } as const;

/** Nomes que parecem oficiais do site. */
const RESERVADOS = new Set([
  'admin',
  'administrador',
  'moderador',
  'suporte',
  'support',
  'staff',
  'oficial',
  'official',
  'drs',
  'root',
  'sistema',
  'system',
]);

/** Palavrões e ofensas curtos: só barram o apelido inteiro, para não pegar palavras comuns. */
const PROIBIDOS_INTEIROS = new Set([
  'cu',
  'puta',
  'putas',
  'pau',
  'rola',
  'ass',
  'cock',
  'dick',
  'rape',
  'sex',
  'sexo',
]);

/** Palavrões e ofensas que barram o apelido em qualquer parte dele. */
const PROIBIDOS_EM_QUALQUER_PARTE = [
  'porra',
  'caralh',
  'buceta',
  'boceta',
  'merda',
  'foder',
  'fuder',
  'fodid',
  'putinh',
  'putaria',
  'viado',
  'arrombad',
  'cuzao',
  'piroca',
  'punhet',
  'xoxota',
  'xereca',
  'retardad',
  'nazis',
  'hitler',
  'fuck',
  'shit',
  'bitch',
  'cunt',
  'nigg',
  'fagg',
  'whore',
  'pussy',
  'porn',
  'vagina',
];

const LETRAS_TROCADAS: Record<string, string> = {
  '0': 'o',
  '1': 'i',
  '3': 'e',
  '4': 'a',
  '5': 's',
  '7': 't',
  '8': 'b',
};

/**
 * O apelido pode ser usado? Barra nomes que parecem do site e palavrões,
 * também escritos com números no lugar de letras (p0rr4) ou com _ no meio.
 */
export function apelidoPermitido(apelido: string) {
  const minusculo = apelido.toLowerCase();
  const limpo = [...minusculo.replaceAll('_', '')]
    .map((letra) => LETRAS_TROCADAS[letra] ?? letra)
    .join('');
  const semNumeros = minusculo.replace(/[\d_]/g, '');

  if ([limpo, semNumeros].some((nome) => RESERVADOS.has(nome) || PROIBIDOS_INTEIROS.has(nome))) {
    return false;
  }

  return !PROIBIDOS_EM_QUALQUER_PARTE.some((palavra) => limpo.includes(palavra));
}
