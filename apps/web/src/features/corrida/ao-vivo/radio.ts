import {
  type EventoAoVivo,
  GASTO_DO_BOOST,
  JANELA_DO_BOOST,
  sobraDeCombustivel,
  type VoltaDaCorrida,
} from '@drs/contracts';
import { acontecimentosDaVolta } from './acontecimentos';
import { distanciaAteAFrente, type MapaDaVolta, tempoEm } from './relogio';

/** Quem fala no rádio: a direção de prova (FIA), a sua equipe ou o narrador da corrida. */
export type QuemFala = 'fia' | 'equipe' | 'narrador';

export interface MensagemDoRadio {
  id: string;
  quem: QuemFala;
  volta: number;
  texto: string;
  /** Mensagem que pede atenção (box, punição, bandeira vermelha). */
  urgente?: boolean;
  /** Relógio da corrida (s) em que ela vai ao ar (só quando a tela passa o relógio). */
  em?: number;
}

/** O que a equipe fala do seu carro, volta a volta (o resto vem dos momentos da corrida). */
export interface TextosDoRadio {
  evento: (evento: EventoAoVivo, nome: (indice?: number) => string) => string;
  passou: (quem: string, posicao: number) => string;
  foiPassado: (quem: string, posicao: number) => string;
  box: (composto: string, parado: string) => string;
  pneuGasto: (desgaste: number) => string;
  bateriaBaixa: (bateria: number) => string;
  boostLiberado: (distancia: string) => string;
  dano: string;
  /** Integridade das peças: o aviso da peça do seu carro (crítica, quebrada ou defeito). */
  peca?: (evento: EventoAoVivo) => string;
  semBateria: string;
  semCombustivel: string;
  combustivelCurto: string;
  chuva: string;
  chuvaForte: string;
  toque: (quem: string) => string;
  queimou: string;
  punicao: (tempo: number) => string;
  composto: (composto: string) => string;
  segundos: (valor: number) => string;
  drsLiberado: (distancia: string) => string;
  atacado: (quem: string) => string;
  furo: string;
  pneuNoLimite: (desgaste: number) => string;
  paradaDeOutro: (quem: string, composto: string, parado: string) => string;
  /** Troca na bandeira vermelha: de graça, sem tempo parado. */
  boxNaVermelha: (composto: string) => string;
  paradaNaVermelha: (quem: string, composto: string) => string;
  chefe: (objetivo: string) => string;
  /** A posição que o narrador fala depois de uma ultrapassagem ('É P3.'). */
  narradorPosicao?: (posicao: number) => string;
}

/** Os momentos que a direção de prova anuncia para todos. */
const DA_FIA = new Set<EventoAoVivo['tipo']>([
  'vsc',
  'vsc-fim',
  'safety-car',
  'safety-car-sai',
  'relargada',
  'bandeira-vermelha',
  'erro',
  'batida',
  'quebra',
  'largada-queimada',
  'punicao',
  'volta-mais-rapida',
  'furo',
  'drs-habilitado',
  'drs-desabilitado',
]);

/**
 * As mensagens do rádio até a volta `ate` do líder: a FIA avisa bandeiras,
 * safety car, punições e a volta mais rápida; a sua equipe fala do seu carro
 * (box, pneu, bateria, distância para o boost, dano e posições).
 */
export function mensagensDoRadio(
  voltas: readonly VoltaDaCorrida[],
  ate: number,
  voce: number | null,
  nome: (indice?: number) => string,
  t: TextosDoRadio,
  terminou = false,
  extras: {
    objetivo?: string | undefined;
    rival?: number | null | undefined;
    /**
     * Onde o seu carro está agora (voltas com fração). Com isto, a ultrapassagem
     * sua só vai ao rádio quando o seu carro termina o setor dela, junto com a
     * tabela (sem isto, sai no começo da volta).
     */
    progresso?: number | undefined;
    /**
     * A narração: o narrador comenta as ultrapassagens e as tentativas dos
     * outros carros (até 2 por volta, só no top 10), em tempo real.
     */
    narracao?: boolean | undefined;
    /** Nas corridas com combustível: o total de voltas e se o seu carro é um kart. */
    tanque?: { voltas: number; kart: boolean } | undefined;
    /**
     * O relógio da tela: cada mensagem espera a hora do que ela conta. Sem ele, sai tudo no
     * começo da volta.
     */
    relogio?: { t: number; tempoDaVolta: number; mapa?: MapaDaVolta | undefined } | undefined;
  } = {},
): MensagemDoRadio[] {
  const mensagens: MensagemDoRadio[] = [];
  const horas = new Map<string, number>();
  const corrida = extras.relogio && { ...extras.relogio, voltas };
  const ultima = Math.min(ate, voltas.length - 1);
  const temporada = voltas[0]?.carros[0]?.drs !== undefined;
  if (extras.objetivo && voce !== null) {
    mensagens.push({ id: 'chefe', quem: 'equipe', volta: 0, texto: t.chefe(extras.objetivo) });
  }

  for (let numero = 0; numero <= ultima; numero += 1) {
    const volta = voltas[numero];
    if (!volta) continue;
    // A ordem no momento de cada evento: começa na da volta anterior e anda a
    // cada ultrapassagem (a ordem do fim da volta já conta as que vêm depois).
    const corrente = [...(voltas[numero - 1]?.ordem ?? volta.ordem)];
    const posicaoNa = (indice: number) =>
      (corrente.includes(indice) ? corrente.indexOf(indice) : volta.ordem.indexOf(indice)) + 1;

    // Os comentários do narrador nesta volta: os melhores (mais perto da frente) ficam.
    const narracoes: { mensagem: MensagemDoRadio; posicao: number }[] = [];

    if (corrida) for (const { id, em } of acontecimentosDaVolta(corrida, numero)) horas.set(id, em);
    volta.eventos.forEach((evento, ordem) => {
      if (
        evento.tipo === 'ultrapassagem' &&
        evento.carro !== undefined &&
        evento.alvo !== undefined
      ) {
        const de = corrente.indexOf(evento.carro);
        const para = corrente.indexOf(evento.alvo);
        if (de > para && para >= 0) {
          corrente.splice(de, 1);
          corrente.splice(para, 0, evento.carro);
        }
      }
      if (
        evento.tipo === 'ultrapassagem' &&
        evento.setor !== undefined &&
        !corrida &&
        extras.progresso !== undefined &&
        voce !== null &&
        (evento.carro === voce || evento.alvo === voce) &&
        extras.progresso < numero - 1 + evento.setor / 3
      ) {
        return;
      }
      // A sua parada só vem no rádio depois de o carro sair do box (o Pit Pop mostra o tempo antes).
      if (
        evento.tipo === 'parada' &&
        voce !== null &&
        evento.carro === voce &&
        (evento.parado ?? 0) > 0 &&
        extras.progresso !== undefined &&
        extras.progresso <= numero - 1 + 1e-4
      ) {
        return;
      }
      const id = `${numero}-${evento.tipo}-${ordem}`;
      if (evento.tipo === 'volta-mais-rapida' && !terminou) return;
      const meu = voce !== null && evento.carro === voce;

      if (DA_FIA.has(evento.tipo)) {
        // A punição e a largada queimada do seu carro vêm da FIA e a equipe confirma.
        mensagens.push({
          id,
          quem: 'fia',
          volta: numero,
          texto: t.evento(evento, nome),
          urgente: evento.tipo === 'bandeira-vermelha' || (meu && evento.tipo === 'punicao'),
        });
        if (meu && evento.tipo === 'largada-queimada') {
          mensagens.push({ id: `${id}-eq`, quem: 'equipe', volta: numero, texto: t.queimou });
        }
        if (meu && evento.tipo === 'furo' && !evento.forte) {
          mensagens.push({
            id: `${id}-eq`,
            quem: 'equipe',
            volta: numero,
            texto: t.furo,
            urgente: true,
          });
        }
        return;
      }
      if (
        extras.narracao &&
        (evento.tipo === 'ultrapassagem' || evento.tipo === 'tentativa') &&
        evento.carro !== undefined &&
        evento.alvo !== undefined &&
        evento.carro !== voce &&
        evento.alvo !== voce
      ) {
        const posicao = posicaoNa(evento.carro);
        if (posicao <= 10) {
          const fecho =
            evento.tipo === 'ultrapassagem' && t.narradorPosicao
              ? ` ${t.narradorPosicao(posicao)}`
              : '';
          narracoes.push({
            mensagem: {
              id: `${id}-nar`,
              quem: 'narrador',
              volta: numero,
              texto: `${t.evento(evento, nome)}${fecho}`,
            },
            posicao,
          });
        }
        return;
      }
      if (evento.tipo === 'bandeira-azul' && meu) {
        mensagens.push({ id, quem: 'fia', volta: numero, texto: t.evento(evento, nome) });
        return;
      }
      if (voce === null) return;

      switch (evento.tipo) {
        case 'ultrapassagem':
          if (evento.carro === voce) {
            mensagens.push({
              id,
              quem: 'equipe',
              volta: numero,
              texto: t.passou(nome(evento.alvo), posicaoNa(voce)),
            });
          } else if (evento.alvo === voce) {
            mensagens.push({
              id,
              quem: 'equipe',
              volta: numero,
              texto: t.foiPassado(nome(evento.carro), posicaoNa(voce)),
            });
          }
          break;
        case 'parada':
          if (meu) {
            mensagens.push({
              id,
              quem: 'equipe',
              volta: numero,
              texto: evento.parado
                ? t.box(t.composto(evento.composto ?? 'duro'), t.segundos(evento.parado))
                : t.boxNaVermelha(t.composto(evento.composto ?? 'duro')),
            });
          } else if (
            evento.carro !== undefined &&
            (evento.carro === extras.rival ||
              Math.abs(posicaoNa(evento.carro) - posicaoNa(voce)) <= 3)
          ) {
            // A equipe avisa quando quem está perto (ou o rival) para no box.
            mensagens.push({
              id,
              quem: 'equipe',
              volta: numero,
              texto: evento.parado
                ? t.paradaDeOutro(
                    nome(evento.carro),
                    t.composto(evento.composto ?? 'duro'),
                    t.segundos(evento.parado),
                  )
                : t.paradaNaVermelha(nome(evento.carro), t.composto(evento.composto ?? 'duro')),
            });
          }
          break;
        case 'dano':
          if (meu)
            mensagens.push({ id, quem: 'equipe', volta: numero, texto: t.dano, urgente: true });
          break;
        case 'bateria':
          if (meu) mensagens.push({ id, quem: 'equipe', volta: numero, texto: t.semBateria });
          break;
        case 'combustivel':
          if (meu)
            mensagens.push({
              id,
              quem: 'equipe',
              volta: numero,
              texto: t.semCombustivel,
              urgente: true,
            });
          break;
        case 'peca':
          if (meu && t.peca) {
            mensagens.push({
              id,
              quem: 'equipe',
              volta: numero,
              texto: t.peca(evento),
              urgente: true,
            });
          }
          break;
        case 'toque':
          if (meu || evento.alvo === voce) {
            const outro = meu ? evento.alvo : evento.carro;
            mensagens.push({ id, quem: 'equipe', volta: numero, texto: t.toque(nome(outro)) });
          }
          break;
        case 'chuva':
          mensagens.push({
            id,
            quem: 'equipe',
            volta: numero,
            texto: evento.clima === 'forte' ? t.chuvaForte : t.chuva,
          });
          break;
        case 'chuva-vem':
        case 'chuva-para':
        case 'pista-seca':
          mensagens.push({
            id,
            quem: 'equipe',
            volta: numero,
            texto: t.evento(evento, nome),
            urgente: evento.tipo === 'pista-seca',
          });
          break;
        default:
          break;
      }
    });
    narracoes
      .sort((a, b) => a.posicao - b.posicao)
      .slice(0, 2)
      .sort((a, b) => a.mensagem.id.localeCompare(b.mensagem.id, undefined, { numeric: true }))
      .forEach(({ mensagem }) => mensagens.push(mensagem));

    // O estado do seu carro no fim da volta: a equipe avisa quando algo muda.
    if (voce === null || numero === 0) continue;
    const agora = volta.carros[voce];
    const antes = voltas[numero - 1]?.carros[voce];
    if (!agora || !antes || agora.tempo === null) continue;

    // Depois da quadriculada não tem mais box nem bateria para poupar.
    if (terminou && numero === voltas.length - 1) continue;
    if (agora.desgaste >= 70 && antes.desgaste < 70 && agora.box === null) {
      mensagens.push({
        id: `${numero}-pneu`,
        quem: 'equipe',
        volta: numero,
        texto: t.pneuGasto(Math.min(100, agora.desgaste)),
        urgente: true,
      });
    }
    // Regras da temporada: o pneu passa de 100% e pode furar; a equipe avisa antes.
    for (const limite of temporada ? [85, 95] : []) {
      if (agora.desgaste >= limite && antes.desgaste < limite && agora.box === null) {
        mensagens.push({
          id: `${numero}-pneu-${limite}`,
          quem: 'equipe',
          volta: numero,
          texto: t.pneuNoLimite(agora.desgaste),
          urgente: true,
        });
      }
    }
    if (temporada && (numero < voltas.length - 1 || numero < ate)) {
      const distancia = distanciaAteAFrente(voltas.slice(0, numero + 1), voce);
      if (agora.drs && !antes.drs && distancia !== null) {
        mensagens.push({
          id: `${numero}-drs`,
          quem: 'equipe',
          volta: numero,
          texto: t.drsLiberado(t.segundos(distancia)),
        });
      }
      const atras = volta.ordem[volta.ordem.indexOf(voce) + 1];
      const antesAtras =
        voltas[numero - 1]?.ordem[(voltas[numero - 1]?.ordem.indexOf(voce) ?? -2) + 1];
      if (
        atras !== undefined &&
        volta.carros[atras]?.drs &&
        !(antesAtras === atras && voltas[numero - 1]?.carros[atras]?.drs)
      ) {
        mensagens.push({
          id: `${numero}-defesa`,
          quem: 'equipe',
          volta: numero,
          texto: t.atacado(nome(atras)),
        });
      }
    }
    const { tanque } = extras;
    if (tanque) {
      // Com uma volta de folga para cima e para baixo, a equipe não fica repetindo o aviso.
      const sobra = (estado: typeof agora, volta: number) =>
        sobraDeCombustivel(
          { combustivel: estado.combustivel ?? 100, motor: estado.motor },
          { ...tanque, faltam: tanque.voltas - volta },
        );
      if (sobra(agora, numero) < -0.5 && sobra(antes, numero - 1) >= -0.5) {
        mensagens.push({
          id: `${numero}-combustivel`,
          quem: 'equipe',
          volta: numero,
          texto: t.combustivelCurto,
          urgente: true,
        });
      }
    }
    if (agora.bateria < 20 && antes.bateria >= 20) {
      mensagens.push({
        id: `${numero}-bateria`,
        quem: 'equipe',
        volta: numero,
        texto: t.bateriaBaixa(agora.bateria),
      });
    }
    if (!extras.tanque?.kart && (numero < voltas.length - 1 || numero < ate)) {
      const temCarga = (estado: typeof agora) =>
        estado.boosts > 0 &&
        estado.bateria >= GASTO_DO_BOOST &&
        (estado.recargaDoBoost === undefined || estado.recargaDoBoost >= 100);
      const distancia = distanciaAteAFrente(voltas.slice(0, numero + 1), voce);
      const distanciaAntes = distanciaAteAFrente(voltas.slice(0, numero), voce);
      const pode = distancia !== null && distancia <= JANELA_DO_BOOST && temCarga(agora);
      const podia = distanciaAntes !== null && distanciaAntes <= JANELA_DO_BOOST && temCarga(antes);
      if (pode && !podia) {
        mensagens.push({
          id: `${numero}-boost`,
          quem: 'equipe',
          volta: numero,
          texto: t.boostLiberado(t.segundos(distancia)),
        });
      }
    }
  }

  if (!corrida || !extras.relogio) return mensagens;
  const { t: agora } = extras.relogio;
  // O estado do carro no fim da volta vai ao ar quando ele cruza a linha.
  const naLinha = (volta: number) =>
    volta === 0 ? -Infinity : ((voce === null ? null : tempoEm(voltas, voce, volta)) ?? Infinity);
  return mensagens
    .map((mensagem) => ({
      ...mensagem,
      em: horas.get(mensagem.id.replace(/-(eq|nar)$/, '')) ?? naLinha(mensagem.volta),
    }))
    .filter(({ em }) => em <= agora)
    .sort((a, b) => a.em - b.em);
}
