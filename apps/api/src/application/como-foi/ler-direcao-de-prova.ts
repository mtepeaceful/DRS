import type { EventoDaCorridaDTO, MotivoDeIncidente } from '@drs/contracts';
import type { MensagemDaProva } from '../ports/fonte-da-corrida-contada.js';

type Incidente = Extract<EventoDaCorridaDTO, { tipo: 'incidente' }>;
type Interrupcao = Extract<EventoDaCorridaDTO, { ate: number | null }>;

const MOTIVOS: [RegExp, MotivoDeIncidente][] = [
  [/COLLISION/, 'toque'],
  [/TRACK LIMITS/, 'limites-de-pista'],
  [/GAINING/, 'vantagem-fora-da-pista'],
  [/FORCING/, 'forcar-para-fora'],
  [/SPEEDING/, 'velocidade-no-box'],
  [/UNSAFE RELEASE/, 'saida-insegura'],
  [/FALSE START|JUMP START|MOVING BEFORE/, 'queima-de-largada'],
  [/YELLOW/, 'bandeira-amarela'],
  [/IMPEDING/, 'atrapalhar'],
  [/INSTRUCTIONS|PROCEDURE|INFRINGEMENT/, 'procedimento'],
];

const INTERRUPCOES: { tipo: Interrupcao['tipo']; comeca: RegExp; termina: RegExp }[] = [
  {
    tipo: 'safety-car-virtual',
    comeca: /^(VSC|VIRTUAL SAFETY CAR) DEPLOYED/,
    termina: /^(VSC|VIRTUAL SAFETY CAR) ENDING/,
  },
  {
    tipo: 'safety-car',
    comeca: /^SAFETY CAR DEPLOYED/,
    termina: /^SAFETY CAR (IN THIS LAP|ENDING)/,
  },
];

function carrosDe(texto: string) {
  return [...texto.matchAll(/(\d{1,2}) \([A-Z]{3}\)/g)].map((achado) => Number(achado[1]));
}

function motivoDe(texto: string) {
  const original =
    /\) (?:NOTED |UNDER INVESTIGATION |NO FURTHER (?:ACTION|INVESTIGATION) |WILL BE INVESTIGATED AFTER THE RACE )?- (.+?)(?: - UNDER INVESTIGATION)?(?: \([\d:]+\))?$/.exec(
      texto,
    )?.[1] ?? null;

  if (!original) {
    return { motivo: null, original: null };
  }

  return {
    motivo: MOTIVOS.find(([padrao]) => padrao.test(original))?.[1] ?? ('outro' as const),
    original,
  };
}

/** O horário do lance, entre parênteses, liga as mensagens do mesmo caso. */
function horarioDe(texto: string) {
  return /\((\d{2}:\d{2}:\d{2})\)/.exec(texto)?.[1] ?? null;
}

function punicaoDe(texto: string): Pick<NonNullable<Incidente['punicao']>, 'tipo' | 'segundos'> {
  const segundos = Number(/(\d+) SECOND/.exec(texto)?.[1] ?? Number.NaN);

  if (/STOP/.test(texto)) {
    return { tipo: 'stop-go', segundos: Number.isNaN(segundos) ? null : segundos };
  }

  if (/DRIVE.?THROUGH/.test(texto)) {
    return { tipo: 'drive-through', segundos: null };
  }

  return Number.isNaN(segundos) ? { tipo: 'outra', segundos: null } : { tipo: 'tempo', segundos };
}

interface Caso {
  incidente: Incidente;
  horario: string | null;
}

/**
 * A direção de prova manda uma mensagem a cada passo (anotado, em investigação,
 * punição, punição cumprida). Aqui cada caso vira uma linha só, com o desfecho.
 */
export function lerDirecaoDeProva(mensagens: MensagemDaProva[]) {
  const eventos: EventoDaCorridaDTO[] = [];
  const casos: Caso[] = [];
  const emOrdem = mensagens.toSorted((a, b) => a.instante.getTime() - b.instante.getTime());
  const temLargada = emOrdem.some(({ texto }) => texto === 'SESSION STARTED');
  let largou = !temLargada;
  let voltasApagadas = 0;
  let interrupcao: Interrupcao | null = null;

  function casoDe(texto: string, volta: number | null): Caso {
    const carros = carrosDe(texto);
    const horario = horarioDe(texto);
    const { motivo, original } = motivoDe(texto);
    const conhecido = casos.findLast((caso) => {
      if (horario || caso.horario) {
        return caso.horario === horario && carros.some((n) => caso.incidente.carros.includes(n));
      }

      return (
        caso.incidente.motivo === motivo &&
        caso.incidente.punicao?.cumpridaNaVolta == null &&
        carros.some((n) => caso.incidente.carros.includes(n))
      );
    });

    if (conhecido) {
      conhecido.incidente.motivo ??= motivo;
      conhecido.incidente.original ??= original;

      return conhecido;
    }

    const curva = /TURN (\d+) INCIDENT/.exec(texto)?.[1];
    const incidente: Incidente = {
      tipo: 'incidente',
      volta,
      curva: curva ? Number(curva) : null,
      carros,
      motivo,
      original,
      desfecho: 'anotado',
      punicao: null,
    };
    const novo = { incidente, horario };
    casos.push(novo);
    eventos.push(incidente);

    return novo;
  }

  for (const { texto, categoria, bandeira, numero, volta: informada } of emOrdem) {
    if (texto === 'SESSION STARTED') {
      largou = true;
      continue;
    }

    const volta = largou ? (informada ?? 1) : null;

    if (/DELETED/.test(texto) && /TRACK LIMITS/.test(texto)) {
      voltasApagadas++;
    } else if (categoria === 'SafetyCar' || bandeira === 'RED') {
      const regra = INTERRUPCOES.find(({ comeca }) => comeca.test(texto));

      if (volta === null) {
        continue;
      }

      if (regra || bandeira === 'RED') {
        // O safety car que vira bandeira vermelha termina ali.
        if (interrupcao) interrupcao.ate ??= volta;
        interrupcao = { tipo: regra?.tipo ?? 'bandeira-vermelha', volta, ate: null };
        eventos.push(interrupcao);
      } else if (interrupcao && INTERRUPCOES.some(({ termina }) => termina.test(texto))) {
        interrupcao.ate = volta;
        interrupcao = null;
      }
    } else if (
      /^(SESSION RESUMED|RACE (WILL )?RESUME[SD]?|STANDING START|ROLLING START)/.test(texto)
    ) {
      if (interrupcao?.tipo === 'bandeira-vermelha' && volta !== null) {
        interrupcao.ate = volta;
        interrupcao = null;
      }
    } else if (bandeira === 'BLACK AND WHITE' && numero !== null && volta !== null) {
      eventos.push({ tipo: 'advertencia', volta, numero });
    } else if (/PENALTY SERVED/.test(texto)) {
      const { incidente } = casoDe(texto, volta);

      if (incidente.punicao) {
        incidente.punicao.cumpridaNaVolta = volta;
      }
    } else if (/PENALTY FOR CAR/.test(texto)) {
      const { incidente } = casoDe(texto, volta);
      const [punido] = carrosDe(texto);

      if (punido !== undefined) {
        incidente.desfecho = 'punicao';
        incidente.punicao = {
          ...punicaoDe(texto),
          numero: punido,
          volta: volta ?? 1,
          cumpridaNaVolta: null,
        };
      }
    } else if (/INCIDENT INVOLVING CAR/.test(texto)) {
      const { incidente } = casoDe(texto, volta);

      if (/NO FURTHER/.test(texto)) {
        incidente.desfecho = 'sem-punicao';
      } else if (/AFTER THE RACE/.test(texto)) {
        incidente.desfecho = 'depois-da-corrida';
      } else if (/UNDER INVESTIGATION/.test(texto)) {
        incidente.desfecho = 'em-investigacao';
      }
    }
  }

  return { eventos, voltasApagadas };
}
