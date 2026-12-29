import {
  aproveitaCartas,
  type CartasDoAmigoDTO,
  CARTAS_POR_TROCA,
  CONVITES_ABERTOS,
  type PedidoDeTrocaDTO,
  pecasParaTrocar,
  trocarCartas,
  TROCAS_COM_AMIGOS_POR_DIA,
  type TrocasDTO,
  viradaDoDia,
} from '@drs/contracts';
import type { Carteira } from '../ports/carteira-repository.js';
import type { TrocaRepository } from '../ports/troca-repository.js';
import { ErroDaGaragem } from './erro-da-garagem.js';
import type { Loja } from './loja.js';

const UM_DIA = 24 * 60 * 60 * 1000;

function erro(codigo: string, mensagem: string, status: 404 | 409 = 409) {
  return new ErroDaGaragem(status, codigo, mensagem);
}

function limiteDeHoje() {
  return erro('LIMITE_DE_TROCAS', 'Um de vocês já fez as trocas de hoje. Amanhã tem mais!');
}

/** Trocar cartas com um amigo: convite, resposta e a troca com as duas contas travadas. */
export class Trocas {
  constructor(
    private readonly trocas: TrocaRepository,
    private readonly loja: Loja,
  ) {}

  /** Quando o dia de hoje começou (meia-noite em Brasília). */
  private hoje() {
    return new Date(viradaDoDia(this.loja.agora()) - UM_DIA);
  }

  async listar(usuarioId: string): Promise<TrocasDTO> {
    const [abertas, feitas] = await Promise.all([
      this.trocas.abertas(usuarioId),
      this.trocas.feitas(usuarioId, this.hoje()),
    ]);

    return {
      restamHoje: Math.max(0, TROCAS_COM_AMIGOS_POR_DIA - feitas),
      abertas: abertas.map(({ id, deId, de, para, da, quer }) => {
        const minha = deId === usuarioId;
        return {
          id,
          minha,
          amigo: minha ? para : de,
          da: minha ? da : quer,
          recebe: minha ? quer : da,
        };
      }),
    };
  }

  private async amigo(usuarioId: string, apelido: string) {
    const amigo = await this.trocas.pessoa(apelido);
    if (!amigo) throw erro('PERFIL_NAO_ENCONTRADO', 'Ninguém usa esse apelido.', 404);
    if (amigo.id === usuarioId) throw erro('TROCA_CONSIGO', 'Escolha o apelido de um amigo.');
    return amigo;
  }

  /** O que dá para pedir a este amigo: peças com cartas de sobra que servem para mim. */
  async doAmigo(usuarioId: string, apelido: string): Promise<CartasDoAmigoDTO> {
    const amigo = await this.amigo(usuarioId, apelido);
    const [dele, minha] = await Promise.all([
      this.loja.carteiraReal(amigo.id),
      this.loja.carteiraReal(usuarioId),
    ]);

    return {
      apelido: amigo.apelido,
      pecas: pecasParaTrocar(dele.inventario).filter((chave) =>
        aproveitaCartas(minha.inventario, chave),
      ),
    };
  }

  /** As cartas do god mode são de teste: não vão para a conta de um amigo. */
  private async recusarNoGodMode(usuarioId: string) {
    if (await this.loja.emGodMode(usuarioId)) {
      throw erro('TROCA_NO_GOD_MODE', 'Desligue o god mode para trocar cartas com amigos.');
    }
  }

  async convidar(usuarioId: string, { apelido, da, quer }: PedidoDeTrocaDTO) {
    await this.recusarNoGodMode(usuarioId);
    const amigo = await this.amigo(usuarioId, apelido);
    const [{ inventario }, dele, abertas, feitas] = await Promise.all([
      this.loja.carteiraReal(usuarioId),
      this.loja.carteiraReal(amigo.id),
      this.trocas.abertas(usuarioId),
      this.trocas.feitas(usuarioId, this.hoje()),
    ]);

    if (feitas >= TROCAS_COM_AMIGOS_POR_DIA) throw limiteDeHoje();
    if (abertas.filter(({ deId }) => deId === usuarioId).length >= CONVITES_ABERTOS) {
      throw erro('CONVITES_DEMAIS', 'Espere a resposta de um convite antes de mandar outro.');
    }
    if (!trocarCartas(inventario, { da, recebe: quer })) {
      throw erro('FALTAM_CARTAS', `Você precisa de ${CARTAS_POR_TROCA} cartas dessa peça.`);
    }
    if (!trocarCartas(dele.inventario, { da: quer, recebe: da })) {
      throw erro('TROCA_NAO_SERVE', 'Essa troca não serve para o seu amigo. Escolha outra peça.');
    }

    await this.trocas.criar({ deId: usuarioId, paraId: amigo.id, da, quer });
  }

  /** Aceita o convite recebido: as cartas mudam de dono nas duas contas de uma vez. */
  async aceitar(usuarioId: string, id: string): Promise<Carteira> {
    await this.recusarNoGodMode(usuarioId);
    const minha = await this.trocas.fechar(id, this.hoje(), (troca, atual) => {
      if (troca.paraId !== usuarioId) throw erro('TROCA_FECHADA', 'Esse convite não é seu.', 404);
      if (Math.max(atual.feitasDe, atual.feitasPara) >= TROCAS_COM_AMIGOS_POR_DIA) {
        throw limiteDeHoje();
      }

      const de = trocarCartas(atual.de.inventario, { da: troca.da, recebe: troca.quer });
      const para = trocarCartas(atual.para.inventario, { da: troca.quer, recebe: troca.da });
      if (!de || !para) {
        throw erro('TROCA_NAO_SERVE', 'Um de vocês não tem mais as cartas desta troca.');
      }

      return {
        de: { ...atual.de, inventario: de },
        para: { ...atual.para, inventario: para },
      };
    });
    if (!minha) throw erro('TROCA_FECHADA', 'Esse convite já foi respondido.', 404);

    return minha;
  }

  /** Recusa o convite recebido ou desiste do enviado. */
  async recusar(usuarioId: string, id: string) {
    const aberta = (await this.trocas.abertas(usuarioId)).find((troca) => troca.id === id);
    if (!aberta) throw erro('TROCA_FECHADA', 'Esse convite já foi respondido.', 404);

    await this.trocas.apagar(id);
  }
}
