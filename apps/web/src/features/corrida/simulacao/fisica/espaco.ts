import { aFrente, type MapaDaPista, valorEm } from './mapa-da-pista';
import { cabeNaPista, LADO_POR_SEGUNDO } from './lateral';

/** O espaço que o carro ocupa (m). */
export interface Porte {
  comprimento: number;
  largura: number;
}

/** O que a disputa de espaço lê e muda em cada carro. */
export interface CarroNoEspaco {
  carro: number;
  /** Metros desde a largada, onde está e onde o motor da corrida quer que esteja. */
  distancia: number;
  distanciaPedida: number;
  velocidade: number;
  /** Metros do meio da pista: onde está e para onde vai. */
  lado: number;
  ladoPedido: number;
  /** O limite de velocidade por causa de quem vai à frente (m/s). */
  teto: number;
  ladoALado: boolean;
  /** No vácuo de alguém. */
  noVacuo: boolean;
  /** O lado que escolheu para passar e de quem: segura a escolha, sem zigue-zague. */
  passando: { quem: number; lado: 1 | -1 } | null;
  /** Errando: segue o caminho do erro, e quem vem atrás desvia. */
  errando: boolean;
}

const FOLGA_DE_LADO = 0.45;
const OLHAR = 45;
/** Encostado em alguém, tira o pé e freia com esta força (m/s²). */
const FREIO_NO_ENCOSTO = 45;
/** A partir daqui (m) quem já perdeu a posição deixa o outro passar. */
const CEDE = 26;
/** Folga (m) atrás do carro da frente. */
const FOLGA_ATRAS = 1.1;

/** Metros de verdade entre os dois: por dentro da curva a mesma distância encolhe. */
export function distanciaEntre(mapa: MapaDaPista, a: CarroNoEspaco, b: CarroNoEspaco) {
  const ds = aFrente(mapa.comprimento, a.distancia, b.distancia);
  if (Math.abs(ds) > OLHAR) return ds;
  const curva = valorEm(mapa, mapa.curvatura, a.distancia);
  return ds * Math.max(0.5, 1 - curva * ((a.lado + b.lado) / 2));
}

/**
 * Antes de andar: quem chega em alguém escolhe um lado livre (ou fica na fila), e quem
 * está lado a lado deixa o espaço do outro. `lista` vem do primeiro ao último na pista.
 */
export function disputarEspaco(mapa: MapaDaPista, lista: readonly CarroNoEspaco[], porte: Porte) {
  const lado = porte.largura + FOLGA_DE_LADO;
  for (const a of lista) {
    a.teto = Infinity;
    a.ladoALado = false;
    a.noVacuo = false;
  }
  for (const a of lista) {
    let disputa = false;
    for (const b of lista) {
      if (a === b) continue;
      const ds = distanciaEntre(mapa, a, b);
      if (ds < 0 || ds > OLHAR || (ds === 0 && a.carro < b.carro)) continue;
      if (Math.abs(a.lado - b.lado) < 1.5) a.noVacuo = true;
      const jaAoLado = ds < porte.comprimento + 1 && Math.abs(a.lado - b.lado) >= porte.largura;
      if (jaAoLado) {
        // Roda com roda: cada um segura a sua linha e deixa um carro de espaço.
        a.ladoALado = true;
        b.ladoALado = true;
        const sinal = a.lado >= b.lado ? 1 : -1;
        const meio = (a.lado + b.lado) / 2;
        const querA = meio + (sinal * lado) / 2;
        const querB = meio - (sinal * lado) / 2;
        a.ladoPedido = sinal > 0 ? Math.max(a.ladoPedido, querA) : Math.min(a.ladoPedido, querA);
        if (!b.errando)
          b.ladoPedido = sinal > 0 ? Math.min(b.ladoPedido, querB) : Math.max(b.ladoPedido, querB);
        // Quem está preso na beira empurra o outro para o meio.
        const cabeA = cabeNaPista(mapa, a.distancia, a.ladoPedido);
        const cabeB = cabeNaPista(mapa, b.distancia, b.ladoPedido);
        if (Math.abs(cabeA - cabeB) < lado) {
          if (cabeA !== a.ladoPedido) b.ladoPedido = cabeA - sinal * lado;
          else if (cabeB !== b.ladoPedido) a.ladoPedido = cabeB + sinal * lado;
        }
        continue;
      }
      // Quer passar quando o motor da corrida já o põe em cima (ou à frente) do outro.
      const pedida = aFrente(mapa.comprimento, a.distanciaPedida, b.distanciaPedida);
      const querPassar = pedida < porte.comprimento + 5 || b.errando;
      // O motor da corrida já deu a posição a ele: o da frente abre a porta e alivia.
      if (pedida < -2 && ds < CEDE && !b.errando && !a.errando) {
        const sinal = a.lado >= b.lado ? 1 : -1;
        const beira = cabeNaPista(mapa, b.distancia, -sinal * 99);
        b.ladoPedido += (beira - b.ladoPedido) * Math.min(1, (CEDE - ds) / 12);
        // Só alivia quem não está, ele mesmo, correndo atrás do prejuízo.
        if (ds < CEDE / 2 && b.distanciaPedida - b.distancia < 10)
          b.teto = Math.min(b.teto, Math.max(10, b.velocidade - 0.08));
      }
      const naFrente =
        Math.abs(a.ladoPedido - b.lado) < lado || Math.abs(a.ladoPedido - b.ladoPedido) < lado;
      if (querPassar && naFrente && !a.errando) {
        const limite = (x: number) => Math.abs(cabeNaPista(mapa, a.distancia, x) - x) < 0.05;
        const esquerda = Math.max(b.lado, b.ladoPedido) + lado;
        const direita = Math.min(b.lado, b.ladoPedido) - lado;
        const opcoes: { sinal: 1 | -1; onde: number }[] = [];
        if (limite(esquerda)) opcoes.push({ sinal: 1, onde: esquerda });
        if (limite(direita)) opcoes.push({ sinal: -1, onde: direita });
        const mesma = opcoes.find(
          (o) => a.passando?.quem === b.carro && a.passando.lado === o.sinal,
        );
        const melhor =
          mesma ?? opcoes.sort((x, y) => Math.abs(x.onde - a.lado) - Math.abs(y.onde - a.lado))[0];
        if (melhor) {
          a.ladoPedido = melhor.onde;
          a.passando = { quem: b.carro, lado: melhor.sinal };
          disputa = true;
        }
      }
      // Ainda na mesma faixa: não dá para passar por cima, fica atrás no ritmo dele.
      if (Math.abs(a.lado - b.lado) < porte.largura + 0.15 && !a.errando)
        a.teto = Math.min(
          a.teto,
          Math.max(0, b.velocidade + (ds - porte.comprimento - FOLGA_ATRAS) * 1.4),
        );
    }
    if (!disputa) a.passando = null;
    a.ladoPedido = a.errando ? a.ladoPedido : cabeNaPista(mapa, a.distancia, a.ladoPedido);
  }
}

/** De lado, o empurrão chega inteiro a partir deste encosto (m): de leve, empurra de leve. */
const ENCOSTO = 0.5;
/** A partir daqui (m) o encosto é fundo: o porte tem folga além da carroceria. */
const FUNDO = { frente: 1.4, lado: 0.7 } as const;

/** Quem já morde a zebra não vai mais para fora com o empurrão, mas também não é puxado de volta. */
function empurrado(mapa: MapaDaPista, s: number, lado: number, quanto: number) {
  const limite = Math.max(valorEm(mapa, mapa.beira, s), Math.abs(lado));
  return Math.max(-limite, Math.min(limite, lado + quanto));
}

/**
 * Depois de andar: dois carros nunca no mesmo lugar. O que sobrou de encosto se desfaz
 * aos poucos, de lado se couber; senão, quem vem atrás recua. Devolve se algo mudou.
 */
export function separar(
  mapa: MapaDaPista,
  lista: readonly CarroNoEspaco[],
  porte: Porte,
  dt: number,
) {
  const deLado = LADO_POR_SEGUNDO * dt;
  for (let i = 0; i < lista.length; i += 1) {
    const a = lista[i];
    if (!a) continue;
    for (const b of lista) {
      if (a === b) continue;
      const ds = distanciaEntre(mapa, a, b);
      if (ds < 0 || ds >= porte.comprimento || (ds === 0 && a.carro < b.carro)) continue;
      const dl = a.lado - b.lado;
      const faltaDeLado = porte.largura - Math.abs(dl);
      if (faltaDeLado <= 0 || (a.errando && b.errando)) continue;
      const faltaDeFrente = porte.comprimento - ds;
      const sinal = dl >= 0 ? 1 : -1;
      if (faltaDeLado < faltaDeFrente && !a.errando && !b.errando) {
        const anda = Math.min(faltaDeLado, deLado * Math.min(1, faltaDeLado / ENCOSTO));
        const antes = a.lado;
        a.lado = empurrado(mapa, a.distancia, a.lado, sinal * anda);
        const sobra = anda - Math.abs(a.lado - antes);
        if (sobra > 0) b.lado = empurrado(mapa, b.distancia, b.lado, -sinal * sobra);
        if (faltaDeLado < 0.6) continue;
      }
      // Recua só uma parte do que andou neste passo: freia, não volta para trás.
      // Um toque de leve quase não segura; carro dentro de carro abre depressa.
      const fundo = Math.min(1, faltaDeFrente / FUNDO.frente, faltaDeLado / FUNDO.lado);
      a.distancia -= Math.min(faltaDeFrente, a.velocidade * dt * (0.03 + 0.2 * fundo));
      if (a.velocidade > b.velocidade * 0.98)
        a.velocidade = Math.max(b.velocidade * 0.98, a.velocidade - FREIO_NO_ENCOSTO * dt);
    }
  }
}
