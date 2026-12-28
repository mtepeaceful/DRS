import * as THREE from 'three';

/**
 * A câmera livre em 3ª pessoa: presa ao seu carro (vai junto e vira junto),
 * mas você gira 360° em volta dele, sobe, desce e chega perto ou longe.
 * Mouse: arrastar gira, roda aproxima. Toque: um dedo gira, pinça aproxima.
 * Duplo clique (ou toque duplo) volta para trás do carro.
 */

/** Ângulos em radianos: azimute 0 = atrás do carro; elevação 0 = na altura do chão. */
const DE_TRAS = { azimute: 0, elevacao: 0.2 };
const ELEVACAO = { min: 0.03, max: 1.45 };
const MAIS_LONGE = 70;
/** Radianos por pixel arrastado. */
const GIRO_POR_PIXEL = 0.0065;

export interface Orbita {
  azimute: number;
  elevacao: number;
  distancia: number;
}

const prender = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export function criarOrbita(
  elemento: HTMLElement,
  aoMexer: () => void,
  /** A distância e a altura certas para o tamanho do veículo (a ficha dele). */
  veiculo: { distancia: number; minima: number; alturaDoAlvo: number },
) {
  const PADRAO = { ...DE_TRAS, distancia: veiculo.distancia };
  const DISTANCIA = { min: veiculo.minima, max: MAIS_LONGE };
  const alvo: Orbita = { ...PADRAO };
  const atual: Orbita = { ...PADRAO };
  const ponteiros = new Map<number, { x: number; y: number }>();
  let pinca = 0;
  let ultimoToque = 0;

  const distanciaDaPinca = () => {
    const [a, b] = [...ponteiros.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };
  const voltarParaTras = () => {
    // Volta pelo caminho mais curto (sem dar a volta inteira).
    const meiaVolta = Math.round(alvo.azimute / (2 * Math.PI)) * 2 * Math.PI;
    alvo.azimute = meiaVolta;
    alvo.elevacao = PADRAO.elevacao;
    alvo.distancia = PADRAO.distancia;
  };
  const aproximar = (fator: number) => {
    alvo.distancia = prender(alvo.distancia * fator, DISTANCIA.min, DISTANCIA.max);
  };

  elemento.style.touchAction = 'none';
  elemento.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    ponteiros.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try {
      elemento.setPointerCapture(e.pointerId);
    } catch {
      // Sem captura: o giro só vale dentro da tela.
    }
    if (ponteiros.size === 2) pinca = distanciaDaPinca();
    if (e.pointerType === 'touch' && ponteiros.size === 1) {
      if (e.timeStamp - ultimoToque < 300) voltarParaTras();
      ultimoToque = e.timeStamp;
    }
    document.body.dataset.girando = 'sim';
  });
  elemento.addEventListener('pointermove', (e) => {
    const antes = ponteiros.get(e.pointerId);
    if (!antes) return;
    const agora = { x: e.clientX, y: e.clientY };
    ponteiros.set(e.pointerId, agora);
    if (ponteiros.size >= 2) {
      const d = distanciaDaPinca();
      if (pinca > 0 && d > 0) aproximar(pinca / d);
      pinca = d;
    } else {
      alvo.azimute -= (agora.x - antes.x) * GIRO_POR_PIXEL;
      alvo.elevacao = prender(
        alvo.elevacao + (agora.y - antes.y) * GIRO_POR_PIXEL,
        ELEVACAO.min,
        ELEVACAO.max,
      );
    }
    aoMexer();
  });
  const soltar = (e: PointerEvent) => {
    ponteiros.delete(e.pointerId);
    if (ponteiros.size < 2) pinca = 0;
    if (ponteiros.size === 0) delete document.body.dataset.girando;
  };
  elemento.addEventListener('pointerup', soltar);
  elemento.addEventListener('pointercancel', soltar);
  elemento.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const linhas = e.deltaMode === 1 ? 33 : 1;
      aproximar(Math.exp(prender(e.deltaY * linhas * (e.ctrlKey ? 0.01 : 0.0015), -0.6, 0.6)));
      aoMexer();
    },
    { passive: false },
  );
  elemento.addEventListener('dblclick', () => {
    voltarParaTras();
    aoMexer();
  });

  const frente = new THREE.Vector3();
  const lado = new THREE.Vector3();
  const centro = new THREE.Vector3();
  const posicao = new THREE.Vector3();

  return {
    voltarParaTras,
    aproximar,
    /** Vai para um ângulo pronto (modo foto). */
    definir(o: Partial<Orbita>) {
      Object.assign(alvo, o);
      alvo.elevacao = prender(alvo.elevacao, ELEVACAO.min, ELEVACAO.max);
      alvo.distancia = prender(alvo.distancia, DISTANCIA.min, DISTANCIA.max);
    },
    /** Gira pelo teclado (setas com Shift, por exemplo). */
    girar(radianos: number) {
      alvo.azimute += radianos;
    },
    /**
     * Onde a câmera fica e para onde olha neste quadro. Só a direção do carro
     * conta (não a inclinação da pista): o horizonte fica reto.
     */
    pose(raiz: THREE.Object3D, dt: number) {
      const k = 1 - Math.exp(-dt * 14);
      atual.azimute += (alvo.azimute - atual.azimute) * k;
      atual.elevacao += (alvo.elevacao - atual.elevacao) * k;
      atual.distancia += (alvo.distancia - atual.distancia) * k;
      frente.set(1, 0, 0).transformDirection(raiz.matrixWorld);
      frente.y = 0;
      if (frente.lengthSq() < 1e-6) frente.set(1, 0, 0);
      frente.normalize();
      lado.set(-frente.z, 0, frente.x);
      raiz.getWorldPosition(centro);
      centro.y += veiculo.alturaDoAlvo;
      centro.addScaledVector(frente, 0.4);
      const c = Math.cos(atual.elevacao) * atual.distancia;
      posicao
        .copy(centro)
        .addScaledVector(frente, -c * Math.cos(atual.azimute))
        .addScaledVector(lado, c * Math.sin(atual.azimute));
      posicao.y += Math.sin(atual.elevacao) * atual.distancia;
      return { posicao, centro };
    },
  };
}
