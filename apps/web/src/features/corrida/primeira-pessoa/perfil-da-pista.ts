// 1ª pessoa: o perfil visual desta corrida (o circuito, a hora, a chuva e o nível de gráfico).
import { CHUVA, ID, dados, hora, q } from './contexto';
import { type CeuDeFoto, perfilVisualDe } from './perfil';
import { QUALIDADE } from './qualidade';

const CEUS: readonly string[] = ['sol', 'nublado', 'entardecer', 'tempestade', 'noite'];
const pedido = q.get('ceu');

export const PERFIL_VISUAL = perfilVisualDe(
  { id: ID, hora, chuva: CHUVA, marca: dados.marca, fotos: QUALIDADE.fotos },
  pedido && CEUS.includes(pedido) ? (pedido as CeuDeFoto) : undefined,
);
