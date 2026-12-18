import {
  CanvasTexture,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshPhysicalMaterial,
  NeutralToneMapping,
  PerspectiveCamera,
  PMREMGenerator,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/**
 * Um capacete desenhado aqui mesmo, sem modelo baixado e sem logo: casco
 * amarelo com coroa verde e barra azul nas cores do Brasil, viseira escura.
 * Homenagem às cores, não cópia de um capacete de verdade.
 */
export interface CenaDoCapacete {
  destruir: () => void;
}

const AMARELO = '#f6d21c';
const VERDE = '#0f8a3c';
const AZUL = '#123c9c';

/** A pintura do casco, aberta como um mapa (u = volta, v = de cima para baixo). */
function pinturaDoCasco() {
  const tela = document.createElement('canvas');
  tela.width = 1024;
  tela.height = 512;
  const g = tela.getContext('2d');
  if (!g) return null;
  g.fillStyle = AMARELO;
  g.fillRect(0, 0, tela.width, tela.height);
  // Desenho próprio nas cores do Brasil: uma coroa verde em ponta de seta
  // apontando para a frente (u = 0,75), filete branco e a barra azul no fim
  // do casco. Sem logo e sem copiar nenhum capacete de verdade.
  const coroa = (cor: string, base: number, ponta: number) => {
    g.fillStyle = cor;
    g.beginPath();
    g.moveTo(0, 0);
    for (let x = 0; x <= tela.width; x += 8) {
      const u = x / tela.width;
      const frente = Math.max(Math.cos((u - 0.75) * Math.PI * 2), 0);
      g.lineTo(x, base + frente ** 3 * ponta);
    }
    g.lineTo(tela.width, 0);
    g.closePath();
    g.fill();
  };
  coroa('#ffffff', 150, 70);
  coroa(VERDE, 138, 62);
  g.fillStyle = '#ffffff';
  g.fillRect(0, 404, tela.width, 6);
  g.fillStyle = AZUL;
  g.fillRect(0, 410, tela.width, tela.height - 410);
  const textura = new CanvasTexture(tela);
  textura.colorSpace = SRGBColorSpace;
  textura.anisotropy = 4;
  return textura;
}

export function montarCapacete(
  recipiente: HTMLElement,
  opcoes: { girar: boolean },
): CenaDoCapacete {
  const largura = recipiente.clientWidth || 320;
  const altura = recipiente.clientHeight || 320;
  const renderizador = new WebGLRenderer({ antialias: true, alpha: true });
  renderizador.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderizador.setSize(largura, altura);
  renderizador.toneMapping = NeutralToneMapping;
  renderizador.outputColorSpace = SRGBColorSpace;
  recipiente.appendChild(renderizador.domElement);

  const cena = new Scene();
  const pmrem = new PMREMGenerator(renderizador);
  const ambiente = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  cena.environment = ambiente;
  cena.add(new HemisphereLight(0xffffff, 0x223344, 0.6));
  const sol = new DirectionalLight(0xffffff, 1.6);
  sol.position.set(3, 4, 5);
  cena.add(sol);

  const camera = new PerspectiveCamera(32, largura / altura, 0.1, 50);
  camera.position.set(0, 1.1, 4.2);
  camera.lookAt(0, 0, 0);

  const capacete = new Group();
  const textura = pinturaDoCasco();
  const casco = new Mesh(
    // Esfera aberta embaixo (pescoço): theta vai do topo até ~120°.
    new SphereGeometry(1, 96, 64, 0, Math.PI * 2, 0, Math.PI * 0.68),
    new MeshPhysicalMaterial({
      color: textura ? 0xffffff : new Color(AMARELO),
      map: textura,
      roughness: 0.28,
      metalness: 0.05,
      clearcoat: 1,
      clearcoatRoughness: 0.08,
    }),
  );
  casco.scale.set(1, 1.06, 1.14);
  capacete.add(casco);

  const viseira = new Mesh(
    new SphereGeometry(
      1.012,
      64,
      24,
      Math.PI * 0.18,
      Math.PI * 0.64,
      Math.PI * 0.4,
      Math.PI * 0.13,
    ),
    new MeshPhysicalMaterial({
      color: 0x0b0d12,
      roughness: 0.05,
      metalness: 0.4,
      clearcoat: 1,
      transparent: true,
      opacity: 0.94,
    }),
  );
  viseira.scale.copy(casco.scale);
  capacete.add(viseira);

  const borda = new Mesh(
    new TorusGeometry(0.98, 0.05, 12, 64),
    new MeshPhysicalMaterial({ color: 0x15171c, roughness: 0.6 }),
  );
  borda.rotation.x = Math.PI / 2;
  borda.position.y = -0.53;
  borda.scale.set(1, 1.14, 1);
  capacete.add(borda);

  capacete.rotation.y = -0.5;
  cena.add(capacete);

  // Arrastar gira o capacete; parado, ele gira devagar sozinho.
  let arrastando = false;
  let ultimoX = 0;
  let velocidade = opcoes.girar ? 0.004 : 0;
  const aoApertar = (evento: PointerEvent) => {
    arrastando = true;
    ultimoX = evento.clientX;
    renderizador.domElement.setPointerCapture(evento.pointerId);
  };
  const aoMover = (evento: PointerEvent) => {
    if (!arrastando) return;
    capacete.rotation.y += (evento.clientX - ultimoX) * 0.01;
    ultimoX = evento.clientX;
    desenhar();
  };
  const aoSoltar = () => {
    arrastando = false;
  };
  const tela = renderizador.domElement;
  tela.style.touchAction = 'pan-y';
  tela.style.cursor = 'grab';
  tela.addEventListener('pointerdown', aoApertar);
  tela.addEventListener('pointermove', aoMover);
  tela.addEventListener('pointerup', aoSoltar);
  tela.addEventListener('pointercancel', aoSoltar);

  const desenhar = () => renderizador.render(cena, camera);

  let quadro = 0;
  const animar = () => {
    if (!arrastando && velocidade) capacete.rotation.y += velocidade;
    desenhar();
    quadro = requestAnimationFrame(animar);
  };
  if (velocidade) animar();
  else desenhar();

  const observador = new ResizeObserver(() => {
    const l = recipiente.clientWidth;
    const a = recipiente.clientHeight;
    if (!l || !a) return;
    renderizador.setSize(l, a);
    camera.aspect = l / a;
    camera.updateProjectionMatrix();
    desenhar();
  });
  observador.observe(recipiente);

  // Fora da tela, para de desenhar.
  const visivel = new IntersectionObserver(([entrada]) => {
    if (!opcoes.girar) return;
    if (entrada?.isIntersecting) {
      velocidade = 0.004;
      if (!quadro) animar();
    } else {
      cancelAnimationFrame(quadro);
      quadro = 0;
    }
  });
  visivel.observe(recipiente);

  return {
    destruir: () => {
      cancelAnimationFrame(quadro);
      observador.disconnect();
      visivel.disconnect();
      tela.removeEventListener('pointerdown', aoApertar);
      tela.removeEventListener('pointermove', aoMover);
      tela.removeEventListener('pointerup', aoSoltar);
      tela.removeEventListener('pointercancel', aoSoltar);
      cena.traverse((objeto) => {
        if (objeto instanceof Mesh) {
          objeto.geometry.dispose();
          (objeto.material as MeshPhysicalMaterial).map?.dispose();
          (objeto.material as MeshPhysicalMaterial).dispose();
        }
      });
      ambiente.dispose();
      pmrem.dispose();
      renderizador.dispose();
      tela.remove();
    },
  };
}
