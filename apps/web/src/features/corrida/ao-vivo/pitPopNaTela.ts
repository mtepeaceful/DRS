import { modeloDoCarro } from '../../garagem/modelos';
import { veiculoDoModelo } from '../../garagem/veiculos-do-site';
import { capaceteDeCima } from './capacete-de-cima';
import type { FotoDoCarro, TextosDoPitPop } from './pitPop';
import fotos from './pit-pop-fotos.json';
import fotosDoSol from './fotos-do-sol.json';
import type { HoraDaCorrida } from './cenario';
import { type CaixaDaRoda, medidas2d } from './veiculo2d';

/**
 * O que o Pit Pop precisa da tela: as fotos de cima dos carros (feitas do 3D
 * por scripts/fotos-de-cima.mjs), os textos e a opção "Parada: eu aperto /
 * automática".
 */

const carregadas = new Map<string, HTMLImageElement>();

/** O que decide a foto: a equipe, a pintura, os adesivos e as peças da garagem e o veículo. */
type CarroDaFoto = Parameters<typeof modeloDoCarro>[0] & {
  pintura?: string | null | undefined;
  adesivos?: string | null | undefined;
  kit?: string | null | undefined;
  /** O capacete escolhido e, sem ele, o piloto do carro. */
  capacete?: string | null | undefined;
  piloto?: { id: string } | null | undefined;
};

/**
 * A foto de cima do carro da equipe (começa a baixar na hora; leve, ~30 KB).
 * Com a pintura ou os adesivos da garagem, a foto é tirada no navegador e troca a da equipe
 * assim que fica pronta.
 */
export function fotoDoCarro(carro: CarroDaFoto): FotoDoCarro {
  const { pintura, adesivos, kit, piloto } = carro;
  const modelo = modeloDoCarro(carro);
  const dados = (
    fotos as Record<string, { foto: string; proporcao: number; rodas: (number[] | null)[] }>
  )[modelo];
  // Sem a foto (ou sem a caixa de uma roda), valem as medidas da ficha.
  const medidas = medidas2d(veiculoDoModelo(modelo));
  if (!dados) {
    const { comprimento, largura, rodas } = medidas;
    return { imagem: null, proporcao: largura / comprimento, rodas };
  }
  let imagem = carregadas.get(dados.foto) ?? null;
  if (!imagem && typeof Image !== 'undefined') {
    imagem = new Image();
    imagem.decoding = 'async';
    imagem.src = `/pit-pop/${dados.foto}`;
    carregadas.set(dados.foto, imagem);
  }
  const rodas = dados.rodas.map((caixa, i): CaixaDaRoda => {
    const reserva = medidas.rodas[i] ?? [0, 0, 0, 0];
    return caixa && caixa.length === 4
      ? [caixa[0] ?? 0, caixa[1] ?? 0, caixa[2] ?? 0, caixa[3] ?? 0]
      : reserva;
  });
  const capacete = capaceteDeCima({ modelo, capacete: carro.capacete, piloto: piloto?.id }, rodas);
  const foto: FotoDoCarro = { imagem, proporcao: dados.proporcao, rodas, capacete };
  if ((pintura || adesivos || kit) && typeof Image !== 'undefined') {
    void import('../../garagem/fotografo')
      .then(({ fotoDeCimaComTinta }) =>
        fotoDeCimaComTinta(modelo, pintura ?? null, adesivos ?? null, kit ?? null),
      )
      .then((url) => {
        if (!url) return;
        const pintada = new Image();
        pintada.decoding = 'async';
        pintada.onload = () => {
          foto.imagem = pintada;
        };
        pintada.src = url;
      });
  }
  return foto;
}

const HORA_DAS_FOTOS: Record<HoraDaCorrida, 'dia' | 'tarde' | 'noite'> = {
  dia: 'dia',
  entardecer: 'tarde',
  noite: 'noite',
};
const doSol = new Map<string, HTMLImageElement>();

/**
 * As 8 fotos de cima do carro da equipe com a luz do horário, o sol a cada
 * 45° (scripts/fotos-do-sol.mjs). Baixam só as do horário da pista (~15 KB cada).
 * null com peças trocadas: elas só têm as de fábrica, e vale a foto tirada no navegador.
 */
export function fotosDoSolDoCarro(
  carro: CarroDaFoto,
  hora: HoraDaCorrida,
): HTMLImageElement[] | null {
  if (typeof Image === 'undefined' || carro.kit) return null;
  const nomes = (fotosDoSol as Record<string, Record<string, string[]>>)[modeloDoCarro(carro)]?.[
    HORA_DAS_FOTOS[hora]
  ];
  if (!nomes || nomes.length !== 8) return null;
  return nomes.map((nome) => {
    let imagem = doSol.get(nome);
    if (!imagem) {
      imagem = new Image();
      imagem.decoding = 'async';
      imagem.src = `/corrida-sol/${nome}`;
      doSol.set(nome, imagem);
    }
    return imagem;
  });
}

const CHAVE = 'drs:parada';

export type EscolhaDaParada = 'jogar' | 'automatica';

/** "Eu aperto" (padrão: a equipe faz até você apertar) ou "automática" (só assistir). */
export function escolhaDaParada(): EscolhaDaParada {
  try {
    return window.localStorage.getItem(CHAVE) === 'automatica' ? 'automatica' : 'jogar';
  } catch {
    return 'jogar';
  }
}

export function escolherParada(escolha: EscolhaDaParada) {
  try {
    if (escolha === 'jogar') window.localStorage.removeItem(CHAVE);
    else window.localStorage.setItem(CHAVE, escolha);
  } catch {
    // Sem armazenamento: vale só agora.
  }
}

export const TEXTOS_DO_PIT_POP: Record<
  'pt' | 'en',
  TextosDoPitPop & {
    escolha: Record<EscolhaDaParada, string>;
    rotulo: string;
  }
> = {
  pt: {
    notas: { perfeito: 'PERFEITO', bom: 'BOM', ok: 'OK', espanou: 'ESPANOU!' },
    parada: { perfeita: 'PERFEITA', rapida: 'RÁPIDA', boa: 'BOA', lenta: 'LENTA' },
    perfeitas: (quantas) => `${quantas}/4 perfeitas`,
    automatico: 'Equipe no automático · Espaço ou toque para jogar',
    jogar: 'Espaço ou toque quando o anel encostar',
    soAssistir: 'Parada automática',
    presoTexto: 'PNEU PRESO!',
    limitador: 'LIMITADOR',
    combo: (vezes) => `COMBO x${vezes}`,
    escolha: { jogar: 'Parada: eu aperto', automatica: 'Parada: automática' },
    rotulo: 'Parada no box: aperte as porcas quando o anel encostar',
  },
  en: {
    notas: { perfeito: 'PERFECT', bom: 'GOOD', ok: 'OK', espanou: 'STRIPPED!' },
    parada: { perfeita: 'PERFECT', rapida: 'FAST', boa: 'GOOD', lenta: 'SLOW' },
    perfeitas: (quantas) => `${quantas}/4 perfect`,
    automatico: 'Crew on auto · Space or tap to play',
    jogar: 'Space or tap when the ring touches',
    soAssistir: 'Automatic pit stop',
    presoTexto: 'STUCK WHEEL!',
    limitador: 'PIT LIMITER',
    combo: (vezes) => `COMBO x${vezes}`,
    escolha: { jogar: 'Pit stop: I play', automatica: 'Pit stop: automatic' },
    rotulo: 'Pit stop: tighten the wheel nuts when the ring touches',
  },
};
