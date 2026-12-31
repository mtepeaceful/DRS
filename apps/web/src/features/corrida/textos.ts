import type {
  ObjetivoDTO,
  Composto,
  EscolhaDeClima,
  EventoAoVivo,
  ModoDoMotor,
  PecaDoCarro,
  TamanhoDaCorrida,
} from '@drs/contracts';

/** O nome de cada peça do carro, nos dois idiomas (integridade das peças). */
export const NOME_DA_PECA: Record<'pt' | 'en', Record<PecaDoCarro, string>> = {
  pt: {
    motor: 'motor',
    cambio: 'câmbio',
    ers: 'parte elétrica',
    asaDianteira: 'asa dianteira',
    asaTraseira: 'asa traseira',
    freios: 'freios',
    suspensao: 'suspensão',
  },
  en: {
    motor: 'engine',
    cambio: 'gearbox',
    ers: 'ERS',
    asaDianteira: 'front wing',
    asaTraseira: 'rear wing',
    freios: 'brakes',
    suspensao: 'suspension',
  },
};

function pecaPt(evento: EventoAoVivo) {
  const peca = NOME_DA_PECA.pt[evento.peca ?? 'motor'];
  const valor = evento.integridade ?? 0;
  if (evento.defeito) return `Defeito no ${peca} de NOME: caiu para ${valor}%.`;
  if (valor <= 0) return `NOME quebrou: ${peca}! Se arrasta até o box para consertar.`;
  return `NOME com ${peca} crítico, ${valor}%. Precisa poupar ou ir ao box.`;
}

function pecaEn(evento: EventoAoVivo) {
  const peca = NOME_DA_PECA.en[evento.peca ?? 'motor'];
  const valor = evento.integridade ?? 0;
  if (evento.defeito) return `Sudden ${peca} problem for NOME: down to ${valor}%.`;
  if (valor <= 0) return `NOME's ${peca} is broken! Limping back to the pits for repairs.`;
  return `NOME's ${peca} is critical, ${valor}%. Needs saving or a pit stop.`;
}

const COMPOSTO_PT: Record<Composto, string> = {
  macio: 'macio',
  medio: 'médio',
  duro: 'duro',
  intermediario: 'intermediário',
  chuva: 'de chuva',
};

const COMPOSTO_EN: Record<Composto, string> = {
  macio: 'soft',
  medio: 'medium',
  duro: 'hard',
  intermediario: 'intermediate',
  chuva: 'wet',
};

/** Textos da corrida usados em mais de uma tela. */
export const TEXTOS_DA_CORRIDA = {
  pt: {
    pneus: {
      macio: { nome: 'Macio', descricao: 'O mais rápido, mas gasta logo. Pede parada cedo.' },
      medio: { nome: 'Médio', descricao: 'Equilibrado. O mais usado na largada.' },
      duro: { nome: 'Duro', descricao: 'Mais lento, mas aguenta quase a corrida toda.' },
      intermediario: {
        nome: 'Intermediário',
        descricao: 'Para chuva leve. No seco é lento e derrete.',
      },
      chuva: { nome: 'Chuva', descricao: 'Para chuva forte. Fora dela, lento e gasta rápido.' },
    } satisfies Record<Composto, { nome: string; descricao: string }>,
    motor: {
      economico: { nome: 'Econômico', descricao: 'Mais lento, gasta menos e quebra menos.' },
      normal: { nome: 'Normal', descricao: 'O equilíbrio.' },
      ataque: {
        nome: 'Ataque',
        descricao: 'Mais rápido, mas gasta mais e arrisca quebrar.',
      },
    } satisfies Record<ModoDoMotor, { nome: string; descricao: string }>,
    tamanhos: {
      curta: { nome: 'Curta', descricao: 'Um terço da corrida.' },
      normal: { nome: 'Padrão', descricao: 'De 30 a 50 voltas, conforme a pista.' },
      longa: { nome: 'Padrão', descricao: 'De 30 a 50 voltas, conforme a pista.' },
    } satisfies Record<TamanhoDaCorrida, { nome: string; descricao: string }>,
    composto: {
      macio: 'macio',
      medio: 'médio',
      duro: 'duro',
      intermediario: 'intermediário',
      chuva: 'de chuva',
    } satisfies Record<Composto, string>,
    clima: {
      pista: { nome: 'Clima da pista', descricao: 'Sorteado pela chance real de chuva.' },
      seco: { nome: 'Seco', descricao: 'Pista seca a corrida toda.' },
      leve: { nome: 'Chuva leve', descricao: 'Intermediário é o pneu certo.' },
      forte: { nome: 'Chuva forte', descricao: 'Só o pneu de chuva aguenta.' },
    } satisfies Record<EscolhaDeClima, { nome: string; descricao: string }>,
    evento: (evento: EventoAoVivo, nome: (indice?: number) => string): string => {
      switch (evento.tipo) {
        case 'largada':
          return `${nome(evento.carro)} larga na pole.`;
        case 'ultrapassagem':
          return `${nome(evento.carro)} passa ${nome(evento.alvo)}${noSetorPt(evento)}.`;
        case 'tentativa':
          return `${nome(evento.carro)} tenta passar ${nome(evento.alvo)}${noSetorPt(evento)}, mas não dá.`;
        case 'overtake':
          return `${nome(evento.carro)} liga o Overtake Mode: motor elétrico em 100%, por 11 s.`;
        case 'parada':
          return `${nome(evento.carro)} para no box e põe pneu ${COMPOSTO_PT[evento.composto ?? 'duro']}${evento.lenta ? ': parada lenta, pneu preso' : ''}${evento.espera ? `, esperou ${evento.espera.toFixed(1)} s o colega` : ''}${evento.conserto ? ', e conserta as peças' : ''}.`;
        case 'combustivel':
          return `${nome(evento.carro)} fica sem combustível e perde ritmo.`;
        case 'bateria':
          return `${nome(evento.carro)} fica sem bateria: o motor elétrico corta nas retas (clipping).`;
        case 'peca':
          return pecaPt(evento).replace('NOME', nome(evento.carro));
        case 'quebra':
          if (evento.peca) {
            return `${nome(evento.carro)} abandona: ${NOME_DA_PECA.pt[evento.peca]} quebrou${evento.situacao === 'pista' ? `, parado na pista${setorPt(evento)}!` : '.'}`;
          }
          return evento.situacao === 'box'
            ? `${nome(evento.carro)} quebra e leva o carro até a garagem. Sem bandeira.`
            : evento.situacao === 'escape'
              ? `${nome(evento.carro)} quebra e para na área de escape${setorPt(evento)}.`
              : evento.situacao === 'pista'
                ? `${nome(evento.carro)} quebra e para na pista${setorPt(evento)}!`
                : `${nome(evento.carro)} quebra e abandona.`;
        case 'chuva':
          return evento.clima === 'forte'
            ? 'Chuva forte! Hora do pneu de chuva.'
            : 'Começa a chover. Hora do intermediário.';
        case 'chuva-vem':
          return `Chuva em ${evento.faltam ?? 2} ${evento.faltam === 1 ? 'volta' : 'voltas'}.`;
        case 'chuva-para':
          return 'A chuva parou. A pista começa a secar.';
        case 'pista-seca':
          return 'Pista secando: hora do pneu liso.';
        case 'volta-mais-rapida':
          return `Volta mais rápida: ${nome(evento.carro)}, ${tempoDaVolta(evento.tempo, 'pt')}.`;
        case 'boost':
          return `${nome(evento.carro)} usa o boost de ultrapassagem.`;
        case 'erro':
          return `${nome(evento.carro)} roda${setorPt(evento)} e perde alguns segundos. Amarela no trecho.`;
        case 'toque':
          return `Toque entre ${nome(evento.carro)} e ${nome(evento.alvo)}!`;
        case 'dano':
          return evento.situacao === 'destrocos'
            ? `${nome(evento.carro)} perde a asa e deixa destroços na pista${setorPt(evento)}: bandeira preta e laranja.`
            : `${nome(evento.carro)} danifica a asa${setorPt(evento)}: bandeira preta e laranja, precisa ir ao box.`;
        case 'batida':
          return evento.situacao === 'escape'
            ? `${nome(evento.carro)} bate e para na área de escape${setorPt(evento)}.`
            : evento.situacao === 'destrocos'
              ? `${nome(evento.carro)} bate e espalha destroços na pista${setorPt(evento)}.`
              : evento.situacao === 'barreira'
                ? `${nome(evento.carro)} bate forte na barreira${setorPt(evento)}.`
                : `${nome(evento.carro)} bate e abandona${evento.forte ? ', uma batida forte' : ''}.`;
        case 'vsc':
          return `Safety car virtual${motivoPt(evento, nome)}: todos devagar, sem ultrapassar. Box mais barato.`;
        case 'vsc-fim':
          return 'VSC terminando: bandeira verde na próxima volta.';
        case 'safety-car':
          return `Safety car na pista${motivoPt(evento, nome)}! O pelotão se junta atrás dele e o box fica pela metade do tempo.`;
        case 'safety-car-sai':
          return 'Safety car entra nesta volta: relargada em seguida.';
        case 'relargada':
          return 'Relargada! Bandeira verde.';
        case 'bandeira-vermelha':
          return `Bandeira vermelha${motivoPt(evento, nome)}! Corrida interrompida para consertar a barreira: troca de pneu grátis e relargada parada.`;
        case 'bandeira-azul':
          return `Bandeira azul para ${nome(evento.carro)}: deixa o líder passar.`;
        case 'largada-queimada':
          return `Largada queimada de ${nome(evento.carro)}: punição de 5 s no fim.`;
        case 'punicao':
          return `${nome(evento.carro)} cumpre a punição de ${evento.tempo ?? 5} s pela largada queimada.`;
        case 'drs':
          return `${nome(evento.carro)} abre o DRS${evento.ataque ? ` e ataca por ${evento.ataque}` : ''}.`;
        case 'drs-habilitado':
          return 'DRS habilitado: quem cruzar a detecção a menos de 1 s do carro da frente pode abrir a asa.';
        case 'drs-desabilitado':
          return 'DRS desabilitado.';
        case 'furo':
          return evento.forte
            ? `O pneu de ${nome(evento.carro)} se desfaz${setorPt(evento)}: abandono.`
            : `Pneu furado de ${nome(evento.carro)}! Volta lenta até o box.`;
      }
    },
    volta: (volta: number, total: number) => `Volta ${Math.min(volta, total)} de ${total}`,
    tituloDoMomento: {
      'bandeira-vermelha': 'BANDEIRA VERMELHA',
      'safety-car': 'SAFETY CAR',
      vsc: 'VIRTUAL SAFETY CAR',
      batida: 'BATIDA',
      furo: 'PNEU FURADO',
      quebra: 'QUEBRA',
      toque: 'TOQUE',
      'safety-car-sai': 'SAFETY CAR ENTRA NO BOX',
      'vsc-fim': 'FIM DO VSC',
      relargada: 'RELARGADA',
      'pista-seca': 'PISTA SECANDO',
      'chuva-para': 'A CHUVA PAROU',
      'chuva-vem': 'CHUVA CHEGANDO',
      'drs-habilitado': 'DRS HABILITADO',
      'drs-desabilitado': 'DRS DESABILITADO',
    } as Partial<Record<EventoAoVivo['tipo'], string>>,
    largada: 'Largada',
    oficial: 'Oficial',
    voce: 'Você',
  },
  en: {
    pneus: {
      macio: { nome: 'Soft', descricao: 'The fastest, but wears out early. Needs an early stop.' },
      medio: { nome: 'Medium', descricao: 'Balanced. The usual choice at the start.' },
      duro: { nome: 'Hard', descricao: 'Slower, but lasts almost the whole race.' },
      intermediario: {
        nome: 'Intermediate',
        descricao: 'For light rain. Slow on a dry track and melts.',
      },
      chuva: { nome: 'Wet', descricao: 'For heavy rain. Slow and wears fast anywhere else.' },
    } satisfies Record<Composto, { nome: string; descricao: string }>,
    motor: {
      economico: { nome: 'Economy', descricao: 'Slower, saves the battery and breaks less.' },
      normal: { nome: 'Normal', descricao: 'The balance.' },
      ataque: { nome: 'Attack', descricao: 'Faster, but drains the battery and risks breaking.' },
    } satisfies Record<ModoDoMotor, { nome: string; descricao: string }>,
    tamanhos: {
      curta: { nome: 'Short', descricao: 'A third of the race.' },
      normal: { nome: 'Standard', descricao: '30 to 50 laps, depending on the track.' },
      longa: { nome: 'Standard', descricao: '30 to 50 laps, depending on the track.' },
    } satisfies Record<TamanhoDaCorrida, { nome: string; descricao: string }>,
    composto: {
      macio: 'soft',
      medio: 'medium',
      duro: 'hard',
      intermediario: 'intermediate',
      chuva: 'wet',
    } satisfies Record<Composto, string>,
    clima: {
      pista: { nome: 'Track weather', descricao: 'Drawn from the real chance of rain.' },
      seco: { nome: 'Dry', descricao: 'Dry track all race.' },
      leve: { nome: 'Light rain', descricao: 'Intermediates are the right tyre.' },
      forte: { nome: 'Heavy rain', descricao: 'Only wet tyres cope.' },
    } satisfies Record<EscolhaDeClima, { nome: string; descricao: string }>,
    evento: (evento: EventoAoVivo, nome: (indice?: number) => string): string => {
      switch (evento.tipo) {
        case 'largada':
          return `${nome(evento.carro)} starts on pole.`;
        case 'ultrapassagem':
          return `${nome(evento.carro)} passes ${nome(evento.alvo)}${noSetorEn(evento)}.`;
        case 'tentativa':
          return `${nome(evento.carro)} tries to pass ${nome(evento.alvo)}${noSetorEn(evento)}, but can't.`;
        case 'overtake':
          return `${nome(evento.carro)} turns on Overtake Mode: electric motor at 100%, for 11 s.`;
        case 'parada':
          return `${nome(evento.carro)} pits for ${COMPOSTO_EN[evento.composto ?? 'duro']} tyres${evento.lenta ? ': slow stop, stuck wheel' : ''}${evento.espera ? `, waited ${evento.espera.toFixed(1)} s for the team-mate` : ''}${evento.conserto ? ', with repairs' : ''}.`;
        case 'combustivel':
          return `${nome(evento.carro)} runs out of fuel and loses pace.`;
        case 'bateria':
          return `${nome(evento.carro)} is out of battery: the electric motor cuts out on the straights (clipping).`;
        case 'peca':
          return pecaEn(evento).replace('NOME', nome(evento.carro));
        case 'quebra':
          if (evento.peca) {
            return `${nome(evento.carro)} retires: ${NOME_DA_PECA.en[evento.peca]} failure${evento.situacao === 'pista' ? `, stopped on track${setorEn(evento)}!` : '.'}`;
          }
          return evento.situacao === 'box'
            ? `${nome(evento.carro)} breaks down and takes the car back to the garage. No flag.`
            : evento.situacao === 'escape'
              ? `${nome(evento.carro)} breaks down and stops in the run-off area${setorEn(evento)}.`
              : evento.situacao === 'pista'
                ? `${nome(evento.carro)} breaks down and stops on track${setorEn(evento)}!`
                : `${nome(evento.carro)} breaks down and retires.`;
        case 'chuva':
          return evento.clima === 'forte'
            ? 'Heavy rain! Time for wet tyres.'
            : 'It starts to rain. Time for intermediates.';
        case 'chuva-vem':
          return `Rain in ${evento.faltam ?? 2} ${evento.faltam === 1 ? 'lap' : 'laps'}.`;
        case 'chuva-para':
          return 'The rain has stopped. The track starts to dry.';
        case 'pista-seca':
          return 'Track drying: time for slicks.';
        case 'volta-mais-rapida':
          return `Fastest lap: ${nome(evento.carro)}, ${tempoDaVolta(evento.tempo, 'en')}.`;
        case 'boost':
          return `${nome(evento.carro)} uses the overtaking boost.`;
        case 'erro':
          return `${nome(evento.carro)} spins${setorEn(evento)} and loses a few seconds. Yellow flag there.`;
        case 'toque':
          return `Contact between ${nome(evento.carro)} and ${nome(evento.alvo)}!`;
        case 'dano':
          return evento.situacao === 'destrocos'
            ? `${nome(evento.carro)} loses the wing and leaves debris on track${setorEn(evento)}: black and orange flag.`
            : `${nome(evento.carro)} damages the wing${setorEn(evento)}: black and orange flag, must pit.`;
        case 'batida':
          return evento.situacao === 'escape'
            ? `${nome(evento.carro)} crashes and stops in the run-off area${setorEn(evento)}.`
            : evento.situacao === 'destrocos'
              ? `${nome(evento.carro)} crashes and leaves debris on track${setorEn(evento)}.`
              : evento.situacao === 'barreira'
                ? `${nome(evento.carro)} hits the barrier hard${setorEn(evento)}.`
                : `${nome(evento.carro)} crashes out${evento.forte ? ', a heavy crash' : ''}.`;
        case 'vsc':
          return `Virtual safety car${motivoEn(evento, nome)}: everyone slows down, no overtaking. Pit stops cost less.`;
        case 'vsc-fim':
          return 'VSC ending: green flag next lap.';
        case 'safety-car':
          return `Safety car out${motivoEn(evento, nome)}! The field bunches up behind it and a pit stop costs half the time.`;
        case 'safety-car-sai':
          return 'Safety car in this lap: restart next.';
        case 'relargada':
          return 'Restart! Green flag.';
        case 'bandeira-vermelha':
          return `Red flag${motivoEn(evento, nome)}! Race stopped to repair the barrier: free tyre change and a standing restart.`;
        case 'bandeira-azul':
          return `Blue flag for ${nome(evento.carro)}: let the leader through.`;
        case 'largada-queimada':
          return `Jump start by ${nome(evento.carro)}: 5 s penalty at the finish.`;
        case 'punicao':
          return `${nome(evento.carro)} serves the ${evento.tempo ?? 5} s jump start penalty.`;
        case 'drs':
          return `${nome(evento.carro)} opens DRS${evento.ataque ? ` and attacks on the ${evento.ataque === 'dentro' ? 'inside' : 'outside'}` : ''}.`;
        case 'drs-habilitado':
          return 'DRS enabled: whoever crosses detection within 1 s of the car ahead can open the wing.';
        case 'drs-desabilitado':
          return 'DRS disabled.';
        case 'furo':
          return evento.forte
            ? `${nome(evento.carro)}'s tyre comes apart${setorEn(evento)}: out of the race.`
            : `Puncture for ${nome(evento.carro)}! Slow lap back to the pits.`;
      }
    },
    volta: (volta: number, total: number) => `Lap ${Math.min(volta, total)} of ${total}`,
    tituloDoMomento: {
      'bandeira-vermelha': 'RED FLAG',
      'safety-car': 'SAFETY CAR',
      vsc: 'VIRTUAL SAFETY CAR',
      batida: 'CRASH',
      furo: 'PUNCTURE',
      quebra: 'FAILURE',
      toque: 'CONTACT',
      'safety-car-sai': 'SAFETY CAR IN THIS LAP',
      'vsc-fim': 'VSC ENDING',
      relargada: 'RESTART',
      'pista-seca': 'TRACK DRYING',
      'chuva-para': 'RAIN HAS STOPPED',
      'chuva-vem': 'RAIN COMING',
      'drs-habilitado': 'DRS ENABLED',
      'drs-desabilitado': 'DRS DISABLED',
    } as Partial<Record<EventoAoVivo['tipo'], string>>,
    largada: 'Start',
    oficial: 'Official',
    voce: 'You',
  },
};

/** As cores dos pneus, como na TV: macio vermelho, médio amarelo, duro branco, intermediário verde e chuva azul. */
export const COR_DO_PNEU: Record<Composto, string> = {
  macio: '#ff3b30',
  medio: '#ffd60a',
  duro: '#f2f2f2',
  intermediario: '#34c759',
  chuva: '#0a84ff',
};

/** Tempo de volta como no cronômetro da F1: 1:08,322 (pt) ou 1:08.322 (en). */
export function tempoDaVolta(segundos: number | undefined, idioma: 'pt' | 'en') {
  if (segundos === undefined) return '';
  // Sempre como no cronômetro da F1: 0:05,144 · 1:21,305.
  const milesimos = Math.round(segundos * 1000);
  const minutos = Math.floor(milesimos / 60000);
  const resto = ((milesimos - minutos * 60000) / 1000).toFixed(3).padStart(6, '0');
  const texto = `${minutos}:${resto}`;
  return idioma === 'pt' ? texto.replace('.', ',') : texto;
}

/** O setor (1 a 3) de onde foi o incidente, como a direção de prova avisa. */
export function setorDoIncidente(onde: number | undefined) {
  return onde === undefined ? null : Math.min(3, Math.max(1, Math.floor(onde * 3) + 1));
}

/** O setor da ultrapassagem (motor realista): o 1º é a reta principal. */
function noSetorPt(evento: EventoAoVivo) {
  if (!evento.setor) return '';
  if (evento.freada) return ` na freada do setor ${evento.setor}`;
  return evento.setor === 1 ? ' na reta' : ` na freada do setor ${evento.setor}`;
}

function noSetorEn(evento: EventoAoVivo) {
  if (!evento.setor) return '';
  if (evento.freada) return ` under braking in sector ${evento.setor}`;
  return evento.setor === 1 ? ' on the straight' : ` under braking in sector ${evento.setor}`;
}

function setorPt(evento: EventoAoVivo) {
  const setor = setorDoIncidente(evento.onde);
  return setor === null ? '' : ` no setor ${setor}`;
}

function setorEn(evento: EventoAoVivo) {
  const setor = setorDoIncidente(evento.onde);
  return setor === null ? '' : ` in sector ${setor}`;
}

/** A causa da bandeira: quem, o quê e onde (corridas antigas não têm). */
function motivoPt(evento: EventoAoVivo, nome: (indice?: number) => string) {
  if (evento.carro === undefined || !evento.situacao) return '';
  const quem = nome(evento.carro);
  const onde = setorPt(evento);
  switch (evento.situacao) {
    case 'destrocos':
      return `: destroços de ${quem} na pista${onde}`;
    case 'escape':
      return `: carro de ${quem} parado na área de escape${onde}`;
    case 'pista':
      return `: carro de ${quem} parado na pista${onde}`;
    case 'barreira':
      return `: ${quem} bateu forte na barreira${onde}`;
    default:
      return `: incidente com ${quem}${onde}`;
  }
}

function motivoEn(evento: EventoAoVivo, nome: (indice?: number) => string) {
  if (evento.carro === undefined || !evento.situacao) return '';
  const quem = nome(evento.carro);
  const onde = setorEn(evento);
  switch (evento.situacao) {
    case 'destrocos':
      return `: debris from ${quem} on track${onde}`;
    case 'escape':
      return `: ${quem}'s car stopped in the run-off area${onde}`;
    case 'pista':
      return `: ${quem}'s car stopped on track${onde}`;
    case 'barreira':
      return `: ${quem} hit the barrier hard${onde}`;
    default:
      return `: incident involving ${quem}${onde}`;
  }
}

/** O objetivo do chefe de equipe no modo carreira, numa frase. */
export function objetivoNoTexto(objetivo: ObjetivoDTO, rival: string, idioma: 'pt' | 'en'): string {
  const alvo = objetivo.alvo ?? 0;
  if (idioma === 'en') {
    switch (objetivo.tipo) {
      case 'frente-do-rival':
        return `Finish ahead of ${rival}.`;
      case 'top':
        return alvo === 1 ? 'Win the race.' : `Finish in the top ${alvo}.`;
      case 'uma-parada':
        return 'Make exactly one pit stop.';
      case 'ganhar-posicoes':
        return `Gain ${alvo} places from your grid slot.`;
    }
  }
  switch (objetivo.tipo) {
    case 'frente-do-rival':
      return `Termine na frente de ${rival}.`;
    case 'top':
      return alvo === 1 ? 'Vença a corrida.' : `Termine no top ${alvo}.`;
    case 'uma-parada':
      return 'Faça exatamente uma parada no box.';
    case 'ganhar-posicoes':
      return `Ganhe ${alvo} posições desde o grid.`;
  }
}
