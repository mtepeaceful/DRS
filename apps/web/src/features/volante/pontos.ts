import { idiomaAtual } from '../../shared/i18n/idioma';
import type { ModeloDaEquipe } from '../garagem/modelos';
import { ANCORAS } from './ancoras';
import type { PontoDoVolante } from './cena';

export interface PontoExplicado {
  id: string;
  nome: string;
  texto: string;
  /** Onde fica no volante (veja PontoDoVolante). */
  ponto: PontoDoVolante;
  /** Termos do glossário ligados ao ponto. */
  termos: readonly string[];
  /** Só aparece nos volantes que têm esse botão (veja ancoras.ts). */
  opcional?: boolean;
}

/** Os botões que só alguns volantes têm; ficam no meio da frente até serem medidos. */
const NA_FRENTE: PontoDoVolante = [0, 0, -1];

/**
 * O que tem num volante de F1 de 2026. Cada equipe arruma os botões do seu
 * jeito: os pontos marcam a região onde cada coisa costuma ficar.
 */
export const PONTOS: readonly PontoExplicado[] = [
  {
    id: 'tela',
    nome: 'Tela',
    ponto: [0, 0.3, -1],
    texto:
      'Uma tela colorida no centro mostra marcha, tempo de volta, diferença para o carro da frente, carga da bateria e alertas. O piloto troca as páginas da tela durante a volta, e a equipe pode mudar o que aparece nela pelo rádio.',
    termos: [],
  },
  {
    id: 'luzes',
    nome: 'Luzes de troca de marcha',
    ponto: [0, 0.78, -0.8],
    texto:
      'A fileira de luzes no alto acende da verde para a vermelha e depois azul conforme o giro sobe: é o aviso de que chegou a hora de subir a marcha. As mesmas luzes piscam para avisar bandeira amarela ou azul.',
    termos: [],
  },
  {
    id: 'cambio',
    nome: 'Borboletas de câmbio',
    ponto: [0.62, 0.3, 1],
    texto:
      'Atrás do volante, a borboleta da direita sobe a marcha e a da esquerda reduz. São oito marchas, trocadas em poucos milissegundos sem tirar o pé do acelerador.',
    termos: [],
  },
  {
    id: 'embreagem',
    nome: 'Embreagem',
    ponto: [-0.55, -0.35, 1],
    texto:
      'As borboletas de baixo são a embreagem. Só é usada na largada e para sair do box: o piloto solta uma delas aos poucos e controla a outra com o dedo para o carro não patinar.',
    termos: [],
  },
  {
    id: 'freio',
    nome: 'Equilíbrio de freio',
    ponto: [-0.45, -0.05, -1],
    texto:
      'Um seletor manda mais força de freio para a frente ou para trás. O piloto mexe nele várias vezes por volta, de curva em curva, conforme o tanque esvazia e os pneus se gastam.',
    termos: [],
  },
  {
    id: 'diferencial',
    nome: 'Diferencial',
    ponto: [0.45, -0.05, -1],
    texto:
      'Ajusta o quanto as rodas de trás giram juntas na entrada, no meio e na saída da curva. Mais travado dá tração; mais solto ajuda o carro a virar.',
    termos: [],
  },
  {
    id: 'energia',
    nome: 'Modos de energia',
    ponto: [0.3, -0.5, -1],
    texto:
      'Em 2026 quase metade da força vem do motor elétrico. Este seletor escolhe quando gastar e quando recarregar a bateria: mais força para atacar ou guardar energia para a próxima reta.',
    termos: ['ers'],
  },
  {
    id: 'ultrapassagem',
    nome: 'Modo ultrapassagem',
    ponto: [0.62, 0.35, -1],
    texto:
      'O botão que substituiu o DRS em 2026: a menos de um segundo do carro da frente, o piloto ganha energia elétrica extra para tentar a ultrapassagem.',
    termos: ['drs'],
  },
  {
    id: 'radio',
    nome: 'Rádio',
    ponto: [-0.62, 0.35, -1],
    texto:
      'Enquanto o botão está apertado, o piloto fala com o engenheiro. É por ele que chegam as ordens de parada, as mudanças de estratégia e as reclamações que viram meme.',
    termos: [],
  },
  {
    id: 'limitador',
    nome: 'Limitador do box',
    ponto: [-0.3, -0.5, -1],
    texto:
      'Segura o carro no limite de velocidade do pit lane (80 km/h na maioria das pistas). O piloto aperta na entrada do box e solta na linha de saída.',
    termos: [],
  },
  {
    id: 'bebida',
    nome: 'Bebida',
    ponto: [-0.62, -0.25, -1],
    texto:
      'Liga a bomba da garrafa que fica no cockpit e manda água com sais minerais por um tubo até o capacete. Num GP quente, o piloto perde até 3 kg de suor.',
    termos: [],
  },
  {
    id: 'neutro',
    nome: 'Neutro',
    ponto: [0, -0.62, -1],
    texto:
      'O botão N põe o câmbio em ponto morto. Serve quando o carro para na pista ou ao chegar ao box, e fica protegido para não ser apertado sem querer.',
    termos: [],
  },
  {
    id: 'engate',
    nome: 'Engate rápido',
    ponto: [0, 0.05, 1],
    texto:
      'O volante sai inteiro da coluna de direção num puxão: sem isso, o piloto não consegue entrar nem sair do cockpit apertado. As regras pedem que ele saia do carro em 5 segundos.',
    termos: [],
  },
  {
    id: 'mais-menos',
    nome: 'Mais e menos (+1, +10)',
    ponto: NA_FRENTE,
    texto:
      'Os botões +1 e +10, e os de menos, mudam o valor do seletor escolhido de um em um ou de dez em dez. Assim o piloto acerta um ajuste sem girar o seletor várias vezes.',
    termos: [],
    opcional: true,
  },
  {
    id: 'curva',
    nome: 'Ajustes por curva',
    ponto: NA_FRENTE,
    texto:
      'As rodinhas com números na lateral mudam ajustes para cada fase da curva: entrada (ENTRY), meio (MID) e curvas rápidas (HI SPEED). O piloto gira com o polegar sem largar o volante.',
    termos: [],
    opcional: true,
  },
  {
    id: 'estrategia',
    nome: 'Estratégia (STRAT, MODE)',
    ponto: NA_FRENTE,
    texto:
      'Um seletor com combinações prontas de motor, bateria e consumo para cada momento da corrida: classificação, ataque, poupar combustível, safety car. O engenheiro diz o número pelo rádio e o piloto gira até ele.',
    termos: [],
    opcional: true,
  },
  {
    id: 'multifuncao',
    nome: 'Multifunção (MFA)',
    ponto: NA_FRENTE,
    texto:
      'Escolhe qual ajuste os botões de mais e menos vão mexer: pneus, freio motor, carga da bateria e dezenas de outros. É um menu dentro do volante.',
    termos: [],
    opcional: true,
  },
  {
    id: 'confirmar',
    nome: 'Confirmar (OK, ACK)',
    ponto: NA_FRENTE,
    texto:
      'Responde ao engenheiro que a mensagem chegou ou confirma uma mudança feita no volante, sem precisar falar no rádio.',
    termos: [],
    opcional: true,
  },
  {
    id: 'cancelar',
    nome: 'Cancelar (X)',
    ponto: NA_FRENTE,
    texto:
      'Desfaz o último ajuste ou apaga um aviso da tela. Serve para quando o piloto gira um seletor sem querer.',
    termos: [],
    opcional: true,
  },
  {
    id: 'parada',
    nome: 'Confirmar parada (PC)',
    ponto: NA_FRENTE,
    texto:
      'Avisa a equipe que o piloto entendeu a chamada e vai entrar no box nesta volta, para os mecânicos prepararem os pneus.',
    termos: [],
    opcional: true,
  },
  {
    id: 'marcar',
    nome: 'Marcar nos dados (MARK, LM)',
    ponto: NA_FRENTE,
    texto:
      'Deixa uma marca nos dados no ponto exato da pista. Depois da sessão, o engenheiro procura a marca para ver o que o piloto sentiu ali, como uma saída de traseira.',
    termos: [],
    opcional: true,
  },
  {
    id: 'pneus',
    nome: 'Pneus (TYRE)',
    ponto: NA_FRENTE,
    texto:
      'Diz ao carro qual pneu está montado: macio, médio, duro, intermediário ou de chuva. Os sistemas do carro se ajustam a cada tipo.',
    termos: [],
    opcional: true,
  },
  {
    id: 'pagina',
    nome: 'Página da tela (DISP)',
    ponto: NA_FRENTE,
    texto: 'Troca a página da tela: tempos, temperatura dos pneus, energia da bateria, avisos.',
    termos: [],
    opcional: true,
  },
  {
    id: 're',
    nome: 'Marcha à ré (REV)',
    ponto: NA_FRENTE,
    texto:
      'Engata a ré. Quase nunca é usada, mas a regra exige que o carro consiga andar para trás, por exemplo para sair de uma área de escape.',
    termos: [],
    opcional: true,
  },
  {
    id: 'falha',
    nome: 'Modo de falha (FAIL)',
    ponto: NA_FRENTE,
    texto:
      'Se um sensor quebra, este botão põe o carro num modo de reserva que ignora o sensor com defeito, para o piloto conseguir terminar a corrida.',
    termos: [],
    opcional: true,
  },
  {
    id: 'oleo',
    nome: 'Óleo (OIL)',
    ponto: NA_FRENTE,
    texto: 'Passa óleo de um tanque auxiliar para o motor quando o nível cai durante a corrida.',
    termos: [],
    opcional: true,
  },
  {
    id: 'configuraveis',
    nome: 'Botões da equipe',
    ponto: NA_FRENTE,
    texto:
      'Alguns botões têm siglas que só a equipe conhece (como ACS, SLM, S3 ou BW). A função deles muda de pista para pista e as equipes não divulgam: podem ligar um ajuste extra, um aviso ou um teste pedido pelo engenheiro.',
    termos: [],
    opcional: true,
  },
];

const EM_INGLES: Record<string, Pick<PontoExplicado, 'nome' | 'texto'>> = {
  tela: {
    nome: 'Display',
    texto:
      'A colour screen in the middle shows gear, lap time, the gap to the car ahead, battery charge and warnings. The driver flips through its pages during the lap, and the team can change what it shows over the radio.',
  },
  luzes: {
    nome: 'Shift lights',
    texto:
      'The row of lights at the top goes from green to red and then blue as the revs climb: time to shift up. The same lights flash to warn of yellow or blue flags.',
  },
  cambio: {
    nome: 'Gear paddles',
    texto:
      'Behind the wheel, the right paddle shifts up and the left one shifts down. Eight gears, each change taking a few milliseconds without lifting off the throttle.',
  },
  embreagem: {
    nome: 'Clutch',
    texto:
      'The lower paddles are the clutch. It is only used at the start and to leave the pits: the driver lets one paddle go gradually and feathers the other so the car does not spin its wheels.',
  },
  freio: {
    nome: 'Brake balance',
    texto:
      'A dial sends more braking force to the front or to the rear. Drivers move it several times a lap, corner by corner, as the fuel burns off and the tyres wear.',
  },
  diferencial: {
    nome: 'Differential',
    texto:
      'Sets how much the rear wheels turn together on entry, mid-corner and exit. Locked gives traction; open helps the car turn.',
  },
  energia: {
    nome: 'Energy modes',
    texto:
      'In 2026 almost half the power comes from the electric motor. This dial chooses when to spend and when to recharge the battery: more power to attack or saving energy for the next straight.',
  },
  ultrapassagem: {
    nome: 'Overtake mode',
    texto:
      'The button that replaced DRS in 2026: within a second of the car ahead, the driver gets extra electric energy to try a pass.',
  },
  radio: {
    nome: 'Radio',
    texto:
      'While the button is held, the driver talks to the engineer. It carries pit calls, strategy changes and the complaints that become memes.',
  },
  limitador: {
    nome: 'Pit limiter',
    texto:
      'Holds the car at the pit lane speed limit (80 km/h at most tracks). The driver presses it at the pit entry and releases it at the exit line.',
  },
  bebida: {
    nome: 'Drink',
    texto:
      'Switches on the pump of the bottle in the cockpit and sends water with electrolytes up a tube into the helmet. In a hot race a driver loses up to 3 kg of sweat.',
  },
  neutro: {
    nome: 'Neutral',
    texto:
      'The N button puts the gearbox in neutral. It is used when the car stops on track or arrives in the pits, and it is guarded so it is not pressed by accident.',
  },
  engate: {
    nome: 'Quick release',
    texto:
      'The whole wheel comes off the steering column with one pull: without it the driver could not get in or out of the tight cockpit. The rules say they must be out of the car in 5 seconds.',
  },
  'mais-menos': {
    nome: 'Plus and minus (+1, +10)',
    texto:
      'The +1 and +10 buttons, and their minus partners, change the value of the chosen dial one step or ten steps at a time, so the driver can set something without turning a dial over and over.',
  },
  curva: {
    nome: 'Corner settings',
    texto:
      'The numbered thumbwheels on the sides change settings for each part of a corner: entry (ENTRY), mid-corner (MID) and fast corners (HI SPEED). The driver rolls them with a thumb without letting go of the wheel.',
  },
  estrategia: {
    nome: 'Strategy (STRAT, MODE)',
    texto:
      'A dial with ready-made mixes of engine, battery and fuel use for each moment of the race: qualifying, attack, fuel saving, safety car. The engineer reads out the number on the radio and the driver turns to it.',
  },
  multifuncao: {
    nome: 'Multi-function (MFA)',
    texto:
      'Chooses which setting the plus and minus buttons change: tyres, engine braking, battery charge and dozens more. It is a menu inside the wheel.',
  },
  confirmar: {
    nome: 'Confirm (OK, ACK)',
    texto:
      'Tells the engineer the message got through, or confirms a change made on the wheel, without having to talk on the radio.',
  },
  cancelar: {
    nome: 'Cancel (X)',
    texto:
      'Undoes the last change or clears a warning from the screen. Handy when the driver turns a dial by mistake.',
  },
  parada: {
    nome: 'Pit confirm (PC)',
    texto:
      'Tells the team the driver heard the call and will pit this lap, so the mechanics get the tyres ready.',
  },
  marcar: {
    nome: 'Mark the data (MARK, LM)',
    texto:
      'Drops a marker in the data at that exact spot on track. After the session, the engineer looks it up to see what the driver felt there, such as the rear stepping out.',
  },
  pneus: {
    nome: 'Tyres (TYRE)',
    texto:
      'Tells the car which tyre is fitted: soft, medium, hard, intermediate or wet. The car systems adapt to each one.',
  },
  pagina: {
    nome: 'Display page (DISP)',
    texto: 'Flips the screen page: lap times, tyre temperatures, battery energy, warnings.',
  },
  re: {
    nome: 'Reverse (REV)',
    texto:
      'Engages reverse. Hardly ever used, but the rules say the car must be able to back up, for example out of a run-off area.',
  },
  falha: {
    nome: 'Failure mode (FAIL)',
    texto:
      'If a sensor breaks, this button puts the car in a backup mode that ignores the faulty sensor, so the driver can finish the race.',
  },
  oleo: {
    nome: 'Oil (OIL)',
    texto: 'Pumps oil from a reserve tank into the engine when the level drops during the race.',
  },
  configuraveis: {
    nome: 'Team buttons',
    texto:
      'Some buttons carry codes only the team knows (such as ACS, SLM, S3 or BW). What they do changes from track to track and teams keep it private: they can switch on an extra setting, a warning or a test the engineer asks for.',
  },
};

/**
 * Os pontos no idioma do site. Com um modelo, só os botões que o volante
 * dele tem (os opcionais entram quando estão medidos em ancoras.ts).
 */
export function pontosNoIdioma(modelo?: ModeloDaEquipe): readonly PontoExplicado[] {
  const doVolante = modelo
    ? PONTOS.filter((ponto) => !ponto.opcional || ANCORAS[modelo][ponto.id])
    : PONTOS;
  if (idiomaAtual() !== 'en') {
    return doVolante;
  }

  return doVolante.map((ponto) => ({ ...ponto, ...EM_INGLES[ponto.id] }));
}
