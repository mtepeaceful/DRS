// 1ª pessoa: o clima ao vivo. A chuva pode chegar (ou parar) no meio da volta: o céu
// fecha, aparece o aviso "TEMPESTADE CHEGANDO", começa a chover e a pista vai molhando aos
// poucos (e secando primeiro na linha do carro quando a chuva para).
// Na tela da corrida, segue a chuva do quadro; sozinha, ?clima=muda faz a tempestade
// chegar 20 s depois da largada (para ver a troca).
import { CHUVA, DA_TELA, q } from './contexto';

const MUDA = q.get('clima') === 'muda';
// ?tempestadeEm=5: a tempestade chega aos 5 s (padrão 20 s).
const QUANDO = Number(q.get('tempestadeEm') ?? '20');

/** Valores de 0 a 1. Os materiais leem `molhado` direto (uniform do shader). */
export const CLIMA = {
  /** Céu fechado (nuvem, luz do sol, névoa). */
  nublado: CHUVA ? 1 : 0,
  /** A chuva caindo agora (pingos, spray, lente). */
  chuva: CHUVA ? 1 : 0,
  /** A pista molhada (poças, brilho, asfalto escuro). */
  molhado: { value: CHUVA ? 1 : 0 },
  /** A linha seca: quanto a trajetória já secou (0 = toda molhada). */
  linhaSeca: { value: 0 },
  /** Segundos que faltam do aviso na tela (0 = sem aviso). */
  aviso: 0,
  /** Se o clima pode mudar nesta corrida (carrega o céu de chuva de antemão). */
  podeMudar: Boolean(DA_TELA) || MUDA,
};

let alvoAntes = CHUVA;
let chegando = 0;

/** Chamar a cada quadro, com o tempo de corrida (s). */
export function animarClima(dt: number, decorrido: number) {
  const alvo = DA_TELA ? DA_TELA.chuva() : MUDA ? decorrido > QUANDO : CHUVA;
  if (alvo && !alvoAntes) {
    // A tempestade vem: 12 s de céu fechando (com aviso) antes do primeiro pingo.
    chegando = 12;
    CLIMA.aviso = 6;
  }
  alvoAntes = alvo;
  CLIMA.aviso = Math.max(0, CLIMA.aviso - dt);
  chegando = Math.max(0, chegando - dt);
  const ir = (v: number, para: number, porSegundo: number) =>
    v + Math.max(-porSegundo * dt, Math.min(porSegundo * dt, para - v));
  CLIMA.nublado = ir(CLIMA.nublado, alvo ? 1 : 0, 1 / 12);
  CLIMA.chuva = ir(CLIMA.chuva, alvo && chegando === 0 ? 1 : 0, 1 / 8);
  // Molha em ~40 s de chuva; seca em ~3 min (a linha do carro em ~1 min).
  // Na corrida em que a chuva para, seca junto com o motor: quando o pneu liso volta a valer.
  const m = CLIMA.molhado;
  const s = CLIMA.linhaSeca;
  const doMotor = DA_TELA?.molhada?.() ?? null;
  if (doMotor !== null) {
    m.value = ir(m.value, doMotor, 1 / 20);
    s.value = ir(s.value, 1 - doMotor, 1 / 20);
    return;
  }
  m.value = ir(m.value, CLIMA.chuva > 0.2 ? 1 : 0, CLIMA.chuva > 0.2 ? 1 / 40 : 1 / 180);
  s.value = ir(s.value, CLIMA.chuva > 0.2 ? 0 : 1, CLIMA.chuva > 0.2 ? 1 / 20 : 1 / 60);
}
