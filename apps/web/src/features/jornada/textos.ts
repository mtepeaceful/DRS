import {
  type ContratoDTO,
  circuitoDaCorrida,
  DADOS_DAS_DIVISOES,
  type DivisaoDaCarreira,
} from '@drs/contracts';
import type { Idioma } from '../../shared/i18n/idioma';

function pista(id: string | undefined) {
  return id ? (circuitoDaCorrida(id)?.nome ?? id) : '';
}

/** O contrato em uma frase curta ("Termine no top 5 em Spa"). */
export function textoDoContrato(contrato: ContratoDTO, idioma: Idioma, rival: string | null) {
  const alvo = contrato.alvo ?? 0;
  const pt = idioma === 'pt';
  switch (contrato.tipo) {
    case 'ganhar-posicoes':
      return pt
        ? `Ganhe ${alvo} posições da largada à chegada`
        : `Gain ${alvo} places from the start`;
    case 'top':
      return pt ? `Termine no top ${alvo}` : `Finish in the top ${alvo}`;
    case 'top-na-pista':
      return pt
        ? `Termine no top ${alvo} em ${pista(contrato.circuito)}`
        : `Finish in the top ${alvo} at ${pista(contrato.circuito)}`;
    case 'top-na-chuva':
      return pt
        ? `Termine no top ${alvo} numa corrida com chuva`
        : `Finish in the top ${alvo} in a wet race`;
    case 'volta-mais-rapida':
      return pt ? 'Faça a volta mais rápida' : 'Set the fastest lap';
    case 'ultrapassagens':
      return pt ? `Faça ${alvo} ultrapassagens` : `Make ${alvo} overtakes`;
    case 'frente-do-rival':
      return pt
        ? `Chegue na frente do seu rival${rival ? ` (${rival})` : ''}`
        : `Finish ahead of your rival${rival ? ` (${rival})` : ''}`;
    case 'uma-parada':
      return pt ? `Uma parada só e top ${alvo}` : `One pit stop only and top ${alvo}`;
  }
}

/** O nome da divisão no idioma. */
export function nomeDaDivisao(divisao: DivisaoDaCarreira, idioma: Idioma) {
  const dados = DADOS_DAS_DIVISOES[divisao];
  return idioma === 'pt' ? dados.nome : dados.nomeEmIngles;
}
