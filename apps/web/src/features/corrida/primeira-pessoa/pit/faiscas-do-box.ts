// Pit stop em 3D: as faíscas das pistolas. A placa de vídeo faz a conta inteira a partir do
// relógio da parada, sem guardar nada: pausar, acelerar e voltar dão a mesma imagem.
//
// Saem quando a porca solta, quando a pistola pega a nova e, mais fortes, no aperto. Com o pneu
// preso, a cada soco da pistola na porca.
import * as THREE from 'three';
import { instantesDoSoco } from './objetos';
import { PORCA_PARA_DENTRO } from './pontos';
import type { QuadroDoPit, RodaNoBox } from './tipos';

/** Um momento que não chega. */
const NUNCA = 1e6;
/** De quanto em quanto tempo cada faísca pode nascer de novo (s). */
const CICLO = 0.5;

export function criarFaiscasDoBox(rodas: readonly RodaNoBox[], porPistola: number) {
  const total = porPistola * rodas.length;
  const sorte = new Float32Array(total * 4);
  const canto = new Float32Array(total);
  // Sorteio próprio: não gasta o das outras coisas da corrida.
  let semente = 9241;
  const acaso = () => (semente = (semente * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < total; k += 1) {
    canto[k] = Math.floor(k / porPistola);
    for (let j = 0; j < 4; j += 1) sorte[k * 4 + j] = acaso();
  }
  const geo = new THREE.InstancedBufferGeometry();
  geo.instanceCount = total;
  geo.setAttribute(
    'position',
    new THREE.BufferAttribute(new Float32Array([0, -1, 0, 0, 1, 0, 1, 1, 0, 1, -1, 0]), 3),
  );
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  geo.setAttribute('sorte', new THREE.InstancedBufferAttribute(sorte, 4));
  geo.setAttribute('canto', new THREE.InstancedBufferAttribute(canto, 1));

  const porcas = rodas.map((r) => {
    const s = Math.sign(r.z) || 1;
    return new THREE.Vector4(r.x, r.y, s * (r.face - PORCA_PARA_DENTRO + 0.02), s);
  });
  // encosta, solta, pega a nova, aperto; e, no pneu preso, o primeiro soco, o intervalo e quantos.
  const tempos = rodas.map(() => new THREE.Vector4(NUNCA, NUNCA, NUNCA, NUNCA));
  const socos = rodas.map(() => new THREE.Vector3(NUNCA, 1, 0));
  const u = { value: 0 };
  const alto = { value: new THREE.Vector2() };
  const material = new THREE.ShaderMaterial({
    uniforms: {
      u,
      alto,
      porcas: { value: porcas },
      tempos: { value: tempos },
      socos: { value: socos },
    },
    vertexShader: `uniform float u; uniform vec2 alto;
    uniform vec4 porcas[4]; uniform vec4 tempos[4]; uniform vec3 socos[4];
    attribute vec4 sorte; attribute float canto;
    varying float vFrio; varying float vLado;
    float entre(float b, float a, float z){ return step(a, b) * step(b, z); }
    vec3 lugar(vec4 porca, vec3 v, float t){
      vec3 p = porca.xyz + v * (1.0 - exp(-2.2 * t)) / 2.2;
      p.y -= 4.9 * t * t;
      // Bate no asfalto e quica baixo.
      p.y = p.y < 0.02 ? 0.02 + (0.02 - p.y) * 0.22 : p.y;
      return p;
    }
    void main(){
      int i = int(canto + 0.5);
      vec4 porca = porcas[i]; vec4 t = tempos[i]; vec3 s = socos[i];
      porca.y += porca.x > 0.0 ? alto.x : alto.y;
      float nasceu = (floor(u / ${CICLO} - sorte.x) + sorte.x) * ${CICLO};
      float idade = u - nasceu;
      float dura = 0.16 + 0.3 * sorte.y;
      float soco = floor((nasceu - s.x) / s.y);
      // Quantas acendem em cada momento: poucas girando, muitas no aperto e no soco.
      float acesa = 0.45 * entre(nasceu, t.x, t.y) + 0.4 * entre(nasceu, t.z, t.z + 0.22)
        + entre(nasceu, t.w - 0.03, t.w + 0.13)
        + step(0.0, soco) * step(soco, s.z - 0.5) * step(nasceu - s.x - soco * s.y, 0.1);
      if (idade >= dura || sorte.z >= acesa) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
      // Sai de raspão do giro do soquete e para fora do carro.
      float volta = 6.2832 * fract(sorte.w * 7.31 + sorte.z * 3.7);
      float forca = 1.6 + 4.6 * sorte.w;
      vec3 v = vec3(cos(volta) * forca, sin(volta) * forca + 1.5, porca.w * (0.6 + 4.2 * fract(sorte.w * 3.1 + sorte.y)));
      vec4 a = modelViewMatrix * vec4(lugar(porca, v, max(0.0, idade - 0.034)), 1.0);
      vec4 b = modelViewMatrix * vec4(lugar(porca, v, idade), 1.0);
      vec2 rumo = b.xy - a.xy;
      vec2 deLado = vec2(-rumo.y, rumo.x) / max(length(rumo), 0.0001);
      vec4 p = mix(a, b, position.x);
      // Nunca mais fina que um ponto da tela: de longe ela sumiria piscando.
      p.xy += deLado * position.y * max(0.007, -p.z * 0.0013);
      vFrio = idade / dura;
      vLado = position.x;
      gl_Position = projectionMatrix * p;
    }`,
    fragmentShader: `varying float vFrio; varying float vLado;
    void main(){
      vec3 cor = mix(vec3(5.0, 3.4, 1.5), vec3(3.0, 0.75, 0.1), vFrio);
      gl_FragColor = vec4(cor * (1.0 - vFrio * vFrio) * (0.25 + 0.75 * vLado), 1.0);
    }`,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const malha = new THREE.Mesh(geo, material);
  malha.name = 'faiscas-do-box';
  malha.frustumCulled = false;
  malha.renderOrder = 7;

  return {
    malha,
    animar(q: QuadroDoPit) {
      u.value = q.u;
      alto.value.set(q.frente, q.tras);
      let fim = 0;
      q.rodas.forEach((t, i) => {
        tempos[i]?.set(t.encosta, t.solta, t.assentou + 0.05, t.apertou ?? NUNCA);
        const soco = socos[i];
        if (soco) instantesDoSoco(t, soco);
        fim = Math.max(fim, t.livre ?? NUNCA);
      });
      // Fora da troca nem vai para a placa.
      malha.visible = q.u > -0.1 && q.u < fim + 0.6;
    },
  };
}
