// Pit stop em 3D: as faíscas das pistolas. A placa de vídeo faz a conta inteira a partir do
// relógio da parada, sem guardar nada: pausar, acelerar e voltar dão a mesma imagem.
//
// Saem quando a porca solta, quando a pistola pega a nova e, mais fortes, no aperto. Com o pneu
// preso, a cada soco da pistola na porca. A nota do aperto manda no tamanho do efeito: a perfeita
// solta um jato para fora com brilho roxo, a boa um jato médio, e a espanada quase nada (a fumaça
// dela é do motor da corrida).
import type { NotaDaPorca } from '@drs/contracts';
import * as THREE from 'three';
import { instantesDoSoco } from './objetos';
import { PORCA_PARA_DENTRO } from './pontos';
import type { QuadroDoPit, RodaNoBox } from './tipos';

/** Um momento que não chega. */
const NUNCA = 1e6;
/** De quanto em quanto tempo cada faísca pode nascer de novo (s). */
const CICLO = 0.5;

/** Por nota: quanto dura o jato (s), quão forte ele sai, quanto puxa para o roxo e o clarão (m). */
const EFEITO: Record<NotaDaPorca, readonly [number, number, number, number]> = {
  perfeito: [0.3, 1.45, 1, 0.85],
  bom: [0.18, 1.1, 0, 0.7],
  ok: [0.12, 0.9, 0, 0.5],
  espanou: [0.05, 0.6, 0, 0.3],
};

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
  const efeitos = rodas.map(() => new THREE.Vector4(0, 1, 0, 0));
  const u = { value: 0 };
  const alto = { value: new THREE.Vector2() };
  const uniforms = {
    u,
    alto,
    porcas: { value: porcas },
    tempos: { value: tempos },
    socos: { value: socos },
    efeitos: { value: efeitos },
  };
  const somada = {
    uniforms,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  } as const;
  const material = new THREE.ShaderMaterial({
    ...somada,
    vertexShader: `uniform float u; uniform vec2 alto;
    uniform vec4 porcas[4]; uniform vec4 tempos[4]; uniform vec3 socos[4];
    uniform vec4 efeitos[4];
    attribute vec4 sorte; attribute float canto;
    varying float vFrio; varying float vLado; varying float vRoxo;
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
      vec4 porca = porcas[i]; vec4 t = tempos[i]; vec3 s = socos[i]; vec4 e = efeitos[i];
      porca.y += porca.x > 0.0 ? alto.x : alto.y;
      float nasceu = (floor(u / ${CICLO} - sorte.x) + sorte.x) * ${CICLO};
      float idade = u - nasceu;
      float dura = 0.16 + 0.3 * sorte.y;
      float soco = floor((nasceu - s.x) / s.y);
      // Quantas acendem em cada momento: poucas girando, muitas no aperto e no soco.
      float jato = entre(nasceu, t.w, t.w + e.x);
      float acesa = 0.45 * entre(nasceu, t.x, t.y) + 0.4 * entre(nasceu, t.z, t.z + 0.22)
        + jato
        + step(0.0, soco) * step(soco, s.z - 0.5) * step(nasceu - s.x - soco * s.y, 0.1);
      if (idade >= dura || sorte.z >= acesa) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
      // Sai de raspão do giro do soquete e para fora do carro.
      float volta = 6.2832 * fract(sorte.w * 7.31 + sorte.z * 3.7);
      float forca = 1.6 + 4.6 * sorte.w;
      vec3 v = vec3(cos(volta) * forca, sin(volta) * forca + 1.5, porca.w * (0.6 + 4.2 * fract(sorte.w * 3.1 + sorte.y)));
      // No aperto o leque fecha e vai para fora da roda.
      v = mix(v, vec3(v.x * 0.55, v.y * 0.45 + 1.0, porca.w * (3.0 + 6.5 * fract(sorte.w * 5.3 + sorte.y))) * e.y, jato);
      vec4 a = modelViewMatrix * vec4(lugar(porca, v, max(0.0, idade - 0.034)), 1.0);
      vec4 b = modelViewMatrix * vec4(lugar(porca, v, idade), 1.0);
      vec2 rumo = b.xy - a.xy;
      vec2 deLado = vec2(-rumo.y, rumo.x) / max(length(rumo), 0.0001);
      vec4 p = mix(a, b, position.x);
      // Nunca mais fina que um ponto da tela: de longe ela sumiria piscando.
      p.xy += deLado * position.y * max(0.007, -p.z * 0.0013);
      vFrio = idade / dura;
      vLado = position.x;
      vRoxo = jato * e.z;
      gl_Position = projectionMatrix * p;
    }`,
    fragmentShader: `varying float vFrio; varying float vLado; varying float vRoxo;
    void main(){
      vec3 cor = mix(vec3(5.0, 3.4, 1.5), vec3(3.0, 0.75, 0.1), vFrio);
      cor = mix(cor, vec3(2.4, 0.45, 5.0), vRoxo * (0.25 + 0.6 * vFrio));
      gl_FragColor = vec4(cor * (1.0 - vFrio * vFrio) * (0.25 + 0.75 * vLado), 1.0);
    }`,
  });
  const malha = new THREE.Mesh(geo, material);
  malha.name = 'faiscas-do-box';
  malha.frustumCulled = false;
  malha.renderOrder = 7;

  // O clarão na porca: um por roda, no estalo do aperto (e, pequeno, em cada soco).
  const quadrado = new THREE.InstancedBufferGeometry();
  quadrado.instanceCount = rodas.length;
  quadrado.setAttribute(
    'position',
    new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3),
  );
  quadrado.setIndex([0, 1, 2, 0, 2, 3]);
  quadrado.setAttribute(
    'canto',
    new THREE.InstancedBufferAttribute(
      Float32Array.from(rodas, (_, i) => i),
      1,
    ),
  );
  const clarao = new THREE.Mesh(
    quadrado,
    new THREE.ShaderMaterial({
      ...somada,
      vertexShader: `uniform float u; uniform vec2 alto;
      uniform vec4 porcas[4]; uniform vec4 tempos[4]; uniform vec3 socos[4]; uniform vec4 efeitos[4];
      attribute float canto;
      varying vec2 vOnde; varying float vForca; varying float vRoxo;
      void main(){
        int i = int(canto + 0.5);
        vec4 porca = porcas[i]; vec4 e = efeitos[i]; vec3 s = socos[i];
        porca.y += porca.x > 0.0 ? alto.x : alto.y;
        float dura = 0.14 + 0.16 * e.z;
        float t = u - tempos[i].w;
        float tamanho = e.w;
        float soco = floor((u - s.x) / s.y);
        if (soco >= 0.0 && soco < s.z) { t = u - s.x - soco * s.y; dura = 0.1; tamanho = 0.3; }
        if (t < 0.0 || t >= dura) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        float k = t / dura;
        vForca = (1.0 - k) * (1.0 - k);
        vRoxo = e.z;
        vOnde = position.xy;
        vec4 p = modelViewMatrix * vec4(porca.xyz + vec3(0.0, 0.0, porca.w * 0.12), 1.0);
        p.xy += position.xy * tamanho * (0.7 + 0.5 * k);
        gl_Position = projectionMatrix * p;
      }`,
      fragmentShader: `varying vec2 vOnde; varying float vForca; varying float vRoxo;
      void main(){
        float d = length(vOnde);
        float meio = exp(-d * d * 28.0);
        // Dois raios finos cruzados, como a luz estourando na lente.
        float raio = exp(-abs(vOnde.x) * 26.0 - abs(vOnde.y) * 4.0)
          + exp(-abs(vOnde.y) * 26.0 - abs(vOnde.x) * 4.0);
        float halo = max(0.0, 1.0 - d);
        vec3 borda = mix(vec3(1.0, 0.55, 0.2), vec3(0.85, 0.22, 1.6), vRoxo);
        vec3 cor = vec3(4.0, 3.6, 3.0) * meio + borda * (1.3 * halo * halo + 1.2 * raio * halo);
        gl_FragColor = vec4(cor * vForca, 1.0);
      }`,
    }),
  );
  clarao.name = 'clarao-das-porcas';
  clarao.frustumCulled = false;
  clarao.renderOrder = 8;
  malha.add(clarao);

  return {
    malha,
    animar(q: QuadroDoPit) {
      u.value = q.u;
      alto.value.set(q.frente, q.tras);
      let fim = 0;
      q.rodas.forEach((t, i) => {
        tempos[i]?.set(t.encosta, t.solta, t.assentou + 0.05, t.apertou ?? NUNCA);
        efeitos[i]?.set(...EFEITO[t.nota ?? 'ok']);
        const soco = socos[i];
        if (soco) instantesDoSoco(t, soco);
        fim = Math.max(fim, t.livre ?? NUNCA);
      });
      // Fora da troca nem vai para a placa.
      malha.visible = q.u > -0.1 && q.u < fim + 0.6;
    },
  };
}
