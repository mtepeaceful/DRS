/**
 * De quem a API aceita o X-Forwarded-For. O Render passa os pedidos pela rede
 * da Cloudflare e por proxies internos (endereços privados): só esses saltos
 * são confiáveis. O IP do visitante é o primeiro, da direita para a esquerda,
 * que não é um deles. O que o próprio visitante escreve no cabeçalho fica à
 * esquerda e é ignorado, então inventar um IP não zera os limites de tentativas.
 *
 * Faixas da Cloudflare: https://www.cloudflare.com/ips/ (conferidas em dez/2026).
 */
const CLOUDFLARE = [
  '173.245.48.0/20',
  '103.21.244.0/22',
  '103.22.200.0/22',
  '103.31.4.0/22',
  '141.101.64.0/18',
  '108.162.192.0/18',
  '190.93.240.0/20',
  '188.114.96.0/20',
  '197.234.240.0/22',
  '198.41.128.0/17',
  '162.158.0.0/15',
  '104.16.0.0/13',
  '104.24.0.0/14',
  '172.64.0.0/13',
  '131.0.72.0/22',
  '2400:cb00::/32',
  '2606:4700::/32',
  '2803:f800::/32',
  '2405:b500::/32',
  '2405:8100::/32',
  '2a06:98c0::/29',
  '2c0f:f248::/32',
];

export const PROXIES_CONFIAVEIS = [
  'loopback',
  'linklocal',
  // 10/8, 172.16/12, 192.168/16 e fc00::/7: a rede interna do Render.
  'uniquelocal',
  // Endereços compartilhados (CGNAT), também usados em redes internas.
  '100.64.0.0/10',
  ...CLOUDFLARE,
];

/** Cabeçalho que a API escreve (sobrepondo o do visitante) com o IP já resolvido. */
export const CABECALHO_DO_IP = 'x-drs-ip-do-visitante';
