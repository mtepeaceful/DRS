// Pit stop em 3D: a linha do tempo. Traduz o minigame (CenaDoPitPop) nos momentos de cada roda
// e no levantar e descer do carro. É conta pura de (cena, u): pausa, 8× e voltar no relógio
// funcionam sem guardar nada. Aqui NÃO se decide quanto a parada dura: isso é do minigame.
import { alvoDaPorca, CEDO_DEMAIS, janelaDoAnel, ORDEM_DAS_PORCAS } from '@drs/contracts';
import type { CenaDoPitPop } from '../../ao-vivo/pitPop';
import { entre } from './contas';
import { CANTOS, type QuadroDoPit, type RodaNoBox, type TempoDaRoda } from './tipos';

/** Altura do carro no macaco (m). */
export const ALTURA_NO_MACACO = 0.06;
/** O carro já está no alto (nenhuma roda sai antes disto) e quanto leva para descer. */
export const SUBIU = 0.18;
export const DESCIDA = 0.18;
/** A equipe sai da garagem, começa a voltar e some (a volta conta da saída do carro). */
export const EQUIPE_ENTRA = -14;
export const EQUIPE_VOLTA = 1.2;
export const EQUIPE_SUMIU = 11;
/** Antes de a cena do minigame existir vale este tempo de equipe (só para a pose de espera). */
const BASE_DE_ESPERA = 2.4;
/** A roda nova tem de estar no cubo esta folga antes do aperto mais cedo que o jogo aceita. */
const FOLGA_DO_APERTO = 0.06;

type RodaMutavel = { -readonly [K in keyof TempoDaRoda]: TempoDaRoda[K] };
export type QuadroMutavel = Omit<QuadroDoPit, 'rodas'> & { rodas: RodaMutavel[] };

export function criarQuadro(): QuadroMutavel {
  return {
    u: -Infinity,
    fase: 'esperando',
    rodas: CANTOS.map(() => ({
      encosta: 0,
      solta: 0,
      saiu: 0,
      entrou: 0,
      assentou: 0,
      alvo: 0,
      apertou: undefined,
      livre: undefined,
      presa: false,
    })),
    desce: undefined,
    liberado: undefined,
    saiu: undefined,
    frente: 0,
    tras: 0,
    verde: false,
  };
}

/**
 * Preenche `q` com a parada em `u`. `cena` null = a equipe já espera, o minigame não abriu.
 * `largou`: quando o carro anda de fato, se ele ainda espera o trânsito depois de liberado.
 */
export function lerParada(
  cena: CenaDoPitPop | null,
  u: number,
  rodas: readonly RodaNoBox[],
  q: QuadroMutavel,
  largou?: number,
) {
  const base = cena?.dados.base ?? BASE_DE_ESPERA;
  q.u = u;
  q.desce = cena?.macacosDescem;
  q.liberado = cena?.liberado;
  q.saiu =
    q.liberado === undefined || largou === Infinity
      ? undefined
      : Math.max(q.liberado, largou ?? q.liberado);
  const notas = cena?.notas();
  q.perfeita = notas?.every((nota) => nota === 'perfeito') ?? false;
  rodas.forEach((r, i) => {
    const t = q.rodas[i];
    if (!t) return;
    const ordem = ORDEM_DAS_PORCAS.indexOf(r.daCena as 0 | 1 | 2 | 3);
    const alvo = alvoDaPorca(base, ordem);
    // No minigame as porcas são uma de cada vez; na pista as quatro rodas saem quase juntas.
    // Então a troca começa perto do começo da parada e só o aperto espera a vez da roda.
    const comeco = alvo - janelaDoAnel(base);
    const solta = SUBIU + (comeco - SUBIU) * 0.35;
    const troca = Math.min(0.72, alvo - CEDO_DEMAIS - FOLGA_DO_APERTO - solta);
    t.alvo = alvo;
    // As rodas de trás são fundas: a pistola só encosta com o carro parado.
    t.encosta = r.x > 0 ? -0.08 : 0.02;
    t.solta = solta;
    t.saiu = solta + troca * 0.3;
    t.entrou = solta + troca * 0.72;
    t.assentou = solta + troca;
    const daCena = cena?.roda(r.daCena);
    t.apertou = daCena?.encaixou;
    t.presa = daCena?.presoAte !== undefined;
    t.nota = notas?.[ordem] ?? undefined;
    t.livre = t.apertou === undefined ? undefined : Math.max(t.apertou, daCena?.presoAte ?? 0);
  });
  const desceu = q.desce === undefined ? 0 : entre(u, q.desce, q.desce + DESCIDA);
  q.frente = ALTURA_NO_MACACO * entre(u, 0, SUBIU - 0.01) * (1 - desceu);
  q.tras = ALTURA_NO_MACACO * entre(u, 0.01, SUBIU) * (1 - desceu);
  // Fora da parada o carro está no chão, sempre.
  if (u <= 0 || (q.liberado !== undefined && u >= q.liberado)) q.frente = q.tras = 0;
  q.verde = q.saiu !== undefined && u >= q.saiu;
  q.fase = q.verde
    ? 'saindo'
    : u < -3
      ? 'esperando'
      : u < 0
        ? 'chegando'
        : q.desce !== undefined && u >= q.desce
          ? 'descendo'
          : 'trocando';
}

/** A roda do canto está no carro (a velha antes de sair, a nova depois de encostar no cubo)? */
export const rodaNoCarro = (t: TempoDaRoda, u: number) => u < t.solta || u >= t.assentou;
