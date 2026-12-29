import {
  type CorridaAoVivoDTO,
  type DecisaoDaVolta,
  type EstadoDaSalaDTO,
  type FimDaCorridaDTO,
  type MensagemDaSala,
  type MensagemParaASala,
  type MudancaDaVoltaDTO,
  mensagemDaSalaSchema,
  type RespostaDaClassificacaoDTO,
  type PreviaDaChance,
  type RespostaDaReacaoDTO,
  type VoltaDaCorrida,
} from '@drs/contracts';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BASE_DA_API } from '../../shared/api/http';
import { pedir } from '../conta/api';
import type {
  FonteDaCorrida,
  OuvinteDosTempos,
  PreparacaoDaCorrida,
} from '../corrida/ao-vivo/fonte';

/** Avisos que chegam pela sala, por chave: quem espera recebe na hora em que chega (ou já). */
class Avisos<T> {
  private readonly valores = new Map<number, T>();
  private readonly esperas = new Map<number, ((valor: T) => void)[]>();

  dar(chave: number, valor: T) {
    this.valores.set(chave, valor);
    for (const resolver of this.esperas.get(chave) ?? []) resolver(valor);
    this.esperas.delete(chave);
  }

  esperar(chave: number) {
    if (this.valores.has(chave)) return Promise.resolve(this.valores.get(chave) as T);
    return new Promise<T>((resolver) => {
      this.esperas.set(chave, [...(this.esperas.get(chave) ?? []), resolver]);
    });
  }
}

/** O endereço do WebSocket da sala: direto na API (o site estático não repassa conexões abertas). */
export function enderecoDoAoVivo(codigo: string, bilhete: string) {
  const base = BASE_DA_API.startsWith('http')
    ? BASE_DA_API
    : `${window.location.origin}${BASE_DA_API}`;
  const url = new URL(`${base.replace(/\/$/, '')}/salas/${encodeURIComponent(codigo)}/ao-vivo`);
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  url.searchParams.set('bilhete', bilhete);
  return url.toString();
}

/**
 * As voltas da corrida da sala, como uma fonte da tela ao vivo: pedir a
 * próxima volta manda a decisão pela sala e espera a volta que todos recebem.
 */
export class FonteDaSala implements FonteDaCorrida {
  readonly corrida: CorridaAoVivoDTO;
  /** Quantas voltas a tela já recebeu (a próxima pedida é esta). */
  private entregues: number;
  private readonly voltas = new Map<
    number,
    { volta: VoltaDaCorrida; fim: FimDaCorridaDTO | null }
  >();
  private esperando: {
    numero: number;
    decisao: DecisaoDaVolta;
    resolver: (resposta: { volta: VoltaDaCorrida; fim: FimDaCorridaDTO | null }) => void;
  } | null = null;

  private readonly ouvintes = new Set<(voltas: VoltaDaCorrida[]) => void>();
  private readonly decidir = new Avisos<PreviaDaChance | null>();
  private readonly ouvintesDosTempos = new Set<OuvinteDosTempos>();
  private readonly sessoes = new Avisos<RespostaDaClassificacaoDTO>();
  /** 0 = as luzes acenderam; 1 = apagaram. */
  private readonly luzes = new Avisos<true>();
  private readonly reacoes = new Avisos<RespostaDaReacaoDTO>();
  readonly preparacao?: PreparacaoDaCorrida;
  private fim: { fim: FimDaCorridaDTO | null } | null = null;
  private esperandoOFim: ((fim: FimDaCorridaDTO | null) => void)[] = [];

  constructor(
    corrida: CorridaAoVivoDTO,
    private readonly mandar: (mensagem: MensagemParaASala) => void,
  ) {
    this.corrida = corrida;
    this.entregues = corrida.voltasDaCorrida.length;
    corrida.voltasDaCorrida.forEach((volta) => this.voltas.set(volta.volta, { volta, fim: null }));

    const preparacao = corrida.preparacao;
    if (preparacao && (preparacao.classificacao || preparacao.luzes)) {
      this.preparacao = {
        classificacao: preparacao.classificacao,
        luzes: preparacao.luzes,
        passo: preparacao.passo ?? 0,
        sincronizada: true,
        esperarADecisao: (passo) => this.decidir.esperar(passo),
        classificar: (passo, decisao) => {
          this.mandar({ tipo: 'classificacao', passo, decisao });
          return this.sessoes.esperar(passo);
        },
        agir: (passo, acao) => {
          this.mandar({ tipo: 'acao', passo, acao });
          return Promise.resolve();
        },
        ouvirTempos: (ouvinte) => {
          this.ouvintesDosTempos.add(ouvinte);
          return () => {
            this.ouvintesDosTempos.delete(ouvinte);
          };
        },
        acender: async () => {
          await this.luzes.esperar(0);
          return { apagaram: this.luzes.esperar(1).then(() => undefined) };
        },
        reagir: (reacao, queimou) => {
          this.mandar({ tipo: 'reacao', reacao, queimou });
          return this.reacoes.esperar(0);
        },
      };
    }
  }

  /** A preparação da corrida pela sala: escolhas, sessões, luzes e reações. */
  receberPreparacao(mensagem: MensagemDaSala) {
    switch (mensagem.tipo) {
      case 'decidir':
        this.decidir.dar(mensagem.passo, mensagem.previa);
        break;
      case 'sessao': {
        const { passo, sessao, largada } = mensagem;
        if (largada) this.trocarLargada(largada);
        // Na sala, o que você sabe da próxima chance vem com a hora de escolher.
        this.sessoes.dar(passo, { sessao, largada, previa: null });
        for (const ouvinte of this.ouvintesDosTempos) ouvinte(passo, sessao);
        break;
      }
      case 'luzes':
        this.luzes.dar(0, true);
        break;
      case 'apagar':
        this.luzes.dar(1, true);
        break;
      case 'reacoes': {
        this.trocarLargada(mensagem.largada);
        const minha = mensagem.reacoes.find((item) => item.carro === this.corrida.voce);
        this.reacoes.dar(0, {
          reacao: minha?.reacao ?? null,
          queimou: minha?.queimou ?? false,
          ganho: minha?.ganho ?? 0,
        });
        break;
      }
    }
  }

  /** O grid da classificação muda a largada (a volta 0). */
  private trocarLargada(largada: VoltaDaCorrida) {
    this.corrida.voltasDaCorrida = [largada, ...this.corrida.voltasDaCorrida.slice(1)];
    this.voltas.set(0, { volta: largada, fim: null });
  }

  /** Uma volta que chegou pela sala (para todo mundo, na mesma hora). */
  receberVolta(volta: VoltaDaCorrida, fim: FimDaCorridaDTO | null) {
    this.voltas.set(volta.volta, { volta, fim });
    if (this.esperando?.numero === volta.volta) {
      const { resolver } = this.esperando;
      this.esperando = null;
      resolver({ volta, fim });
    }
  }

  /** Voltou para a sala no meio da corrida: as voltas que faltavam e o pedido de novo. */
  reconectou(corrida: CorridaAoVivoDTO) {
    for (const volta of corrida.voltasDaCorrida) this.receberVolta(volta, null);
    if (this.esperando) {
      this.mandar({
        tipo: 'volta',
        numero: this.esperando.numero,
        decisao: this.esperando.decisao,
      });
    }
  }

  proximaVolta(decisao: DecisaoDaVolta) {
    // A tela pede uma volta por vez, na ordem; se ela já chegou, entrega na hora.
    const numero = this.entregues;
    this.entregues += 1;
    const ja = this.voltas.get(numero);
    if (ja) return Promise.resolve(ja);

    return new Promise<{ volta: VoltaDaCorrida; fim: FimDaCorridaDTO | null }>((resolver) => {
      this.esperando = { numero, decisao, resolver };
      this.mandar({ tipo: 'volta', numero, decisao });
    });
  }

  terminar(): Promise<{ voltas: VoltaDaCorrida[]; fim: FimDaCorridaDTO | null }> {
    return Promise.reject(new Error('Na sala, a corrida anda junto para todo mundo.'));
  }

  /** Muda a decisão de uma volta: as voltas refeitas chegam para todos pela sala. */
  mudar(volta: number, decisao: MudancaDaVoltaDTO['decisao']) {
    this.mandar({ tipo: 'decisao', volta, decisao });
    return Promise.resolve(null);
  }

  ouvirRefeitas(ouvinte: (voltas: VoltaDaCorrida[]) => void) {
    this.ouvintes.add(ouvinte);
    return () => {
      this.ouvintes.delete(ouvinte);
    };
  }

  /** Voltas refeitas porque alguém (você ou um amigo) mudou uma decisão. */
  receberRefeitas(voltas: VoltaDaCorrida[]) {
    for (const volta of voltas) this.voltas.set(volta.volta, { volta, fim: null });
    for (const ouvinte of this.ouvintes) ouvinte(voltas);
  }

  /** O resultado de cada um chega quando a última volta acaba na tela de todos. */
  receberFim(fim: FimDaCorridaDTO | null) {
    this.fim = { fim };
    for (const resolver of this.esperandoOFim) resolver(fim);
    this.esperandoOFim = [];
  }

  fechar() {
    if (this.fim) return Promise.resolve(this.fim.fim);
    return new Promise<FimDaCorridaDTO | null>((resolver) => this.esperandoOFim.push(resolver));
  }
}

export type SituacaoDaSala = 'conectando' | 'conectada' | 'caiu' | 'fechada';

export interface ErroDaSalaNaTela {
  codigo: string;
  apelido?: string | undefined;
}

/**
 * A conexão com a sala: pede o bilhete pela conta, abre o WebSocket, volta
 * sozinha se cair e entrega a sala, a corrida e os erros.
 */
export function useSala(codigo: string, ativa: boolean) {
  const [sala, setSala] = useState<EstadoDaSalaDTO | null>(null);
  const [situacao, setSituacao] = useState<SituacaoDaSala>('conectando');
  const [erro, setErro] = useState<ErroDaSalaNaTela | null>(null);
  const [corrida, setCorrida] = useState<{ fonte: FonteDaSala; chave: number } | null>(null);
  const soquete = useRef<WebSocket | null>(null);
  const fonte = useRef<FonteDaSala | null>(null);
  const saiu = useRef(false);

  const mandar = useCallback((mensagem: MensagemParaASala) => {
    const atual = soquete.current;
    if (atual?.readyState === WebSocket.OPEN) atual.send(JSON.stringify(mensagem));
  }, []);

  useEffect(() => {
    if (!ativa) return;
    saiu.current = false;
    let tentativas = 0;
    let espera: ReturnType<typeof setTimeout> | undefined;
    let cancelado = false;

    const receber = (mensagem: MensagemDaSala) => {
      switch (mensagem.tipo) {
        case 'sala':
          setSala(mensagem.sala);
          break;
        case 'largada':
          if (
            fonte.current &&
            fonte.current.corrida.voce === mensagem.corrida.voce &&
            fonte.current.corrida.voltasDaCorrida[0]?.ordem.join() ===
              mensagem.corrida.voltasDaCorrida[0]?.ordem.join()
          ) {
            fonte.current.reconectou(mensagem.corrida);
          } else {
            fonte.current = new FonteDaSala(mensagem.corrida, mandar);
            setCorrida((atual) => ({
              fonte: fonte.current as FonteDaSala,
              chave: (atual?.chave ?? 0) + 1,
            }));
          }
          break;
        case 'volta':
          fonte.current?.receberVolta(mensagem.volta, mensagem.fim);
          break;
        case 'refeitas':
          fonte.current?.receberRefeitas(mensagem.voltas);
          break;
        case 'fim':
          fonte.current?.receberFim(mensagem.fim);
          break;
        case 'decidir':
        case 'sessao':
        case 'luzes':
        case 'apagar':
        case 'reacoes':
          fonte.current?.receberPreparacao(mensagem);
          break;
        case 'erro':
          setErro({ codigo: mensagem.codigo, apelido: mensagem.apelido });
          break;
      }
    };

    const abrir = async () => {
      setSituacao(tentativas === 0 ? 'conectando' : 'caiu');
      let bilhete: string;
      try {
        ({ bilhete } = await pedir<{ bilhete: string }>(
          `/salas/${encodeURIComponent(codigo)}/bilhete`,
          {},
        ));
      } catch (falha) {
        const codigoDoErro =
          falha && typeof falha === 'object' && 'codigo' in falha
            ? String((falha as { codigo: unknown }).codigo)
            : 'SEM_CONEXAO';
        if (cancelado) return;
        // Sala que não existe, cheia ou já correndo: não adianta tentar de novo.
        if (
          [
            'SALA_NAO_EXISTE',
            'SALA_CHEIA',
            'SALA_CORRENDO',
            'NAO_AUTENTICADO',
            'SEM_APELIDO',
          ].includes(codigoDoErro)
        ) {
          setErro({ codigo: codigoDoErro });
          setSituacao('fechada');
          return;
        }
        tentarDeNovo();
        return;
      }
      if (cancelado) return;

      const ws = new WebSocket(enderecoDoAoVivo(codigo, bilhete));
      soquete.current = ws;
      ws.addEventListener('open', () => {
        tentativas = 0;
        setSituacao('conectada');
      });
      ws.addEventListener('message', (evento) => {
        let dados: unknown;
        try {
          dados = JSON.parse(String(evento.data));
        } catch {
          return;
        }
        const mensagem = mensagemDaSalaSchema.safeParse(dados);
        if (mensagem.success) receber(mensagem.data);
      });
      ws.addEventListener('close', () => {
        if (soquete.current === ws) soquete.current = null;
        if (cancelado) return;
        if (saiu.current) {
          setSituacao('fechada');
          return;
        }
        tentarDeNovo();
      });
    };

    const tentarDeNovo = () => {
      if (cancelado) return;
      tentativas += 1;
      setSituacao('caiu');
      espera = setTimeout(() => void abrir(), Math.min(10_000, 500 * 2 ** tentativas));
    };

    void abrir();
    return () => {
      cancelado = true;
      clearTimeout(espera);
      soquete.current?.close(1000);
      soquete.current = null;
    };
  }, [codigo, ativa, mandar]);

  const sair = useCallback(() => {
    saiu.current = true;
    mandar({ tipo: 'sair' });
  }, [mandar]);

  const fecharCorrida = useCallback(() => {
    fonte.current = null;
    setCorrida(null);
  }, []);

  return {
    sala,
    situacao,
    erro,
    limparErro: () => setErro(null),
    corrida,
    fecharCorrida,
    mandar,
    sair,
  };
}
