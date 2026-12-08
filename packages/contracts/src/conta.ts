/** Regras da conta, iguais no site e na API. */

/** O apelido vira o endereço do perfil (/perfil/@apelido). */
export const APELIDO = { minimo: 3, maximo: 20, formato: /^[a-zA-Z0-9_]+$/ } as const;

export const SENHA = { minimo: 10, maximo: 128 } as const;
