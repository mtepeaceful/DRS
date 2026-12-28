/**
 * Desenha o kart do site do zero, em código: genérico, sem marca, sem pintura
 * e sem textura. Sai com as medidas da ficha 'kart-padrao'
 * (packages/contracts/src/veiculos.ts), os nós que o site espera (rodaFE,
 * rodaFD, rodaTE, rodaTD, carroceria e volante) e os materiais MAT_*.
 *
 * As peças que a pessoa troca (o kit, em packages/contracts/src/kit.ts) saem
 * cada uma num nó próprio, com `peca` e `opcao` nos extras; a de fábrica também
 * leva `fabrica`. Todas vêm no mesmo arquivo e o site deixa só a escolhida. Nenhuma
 * pode passar do comprimento e da largura da de fábrica: a foto de cima e a
 * colisão usam uma caixa só.
 *
 * Uso, de apps/web:
 *   node scripts/gerar-kart.mjs && pnpm preparar-modelos
 */
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { Document, NodeIO } from '@gltf-transform/core';
import sharp from 'sharp';
import {
    BufferGeometry,
    CatmullRomCurve3,
    Color,
    CylinderGeometry,
    ExtrudeGeometry,
    Float32BufferAttribute,
    LatheGeometry,
    Matrix4,
    Shape,
    TorusGeometry,
    TubeGeometry,
    Vector2,
    Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { KITS, VEICULOS } from '@drs/contracts';

const { rodas: RODAS } = VEICULOS['kart-padrao'];
const PASTA = resolve(import.meta.dirname, '../public/modelos/kart');

/** nome: [cor, metal, aspereza, dos dois lados]. As cores da carroceria estão em sua-pintura.ts. */
const MATERIAIS = {
    MAT_BODY_PRIMARY: ['#e6e8eb', 0.05, 0.42],
    MAT_BODY_SECONDARY: ['#3a3f47', 0.05, 0.5],
    MAT_TRIM: ['#17181b', 0.1, 0.6],
    MAT_TIRE: ['#121213', 0, 0.9],
    MAT_RIM: ['#b9bdc4', 0.85, 0.32],
    quadro: ['#4a4e55', 0.7, 0.38],
    banco: ['#1d1f23', 0, 0.55, true],
    motor: ['#8f949c', 0.8, 0.42],
    motor_escuro: ['#25272b', 0.5, 0.55],
    tanque: ['#d9dbd6', 0, 0.45],
    steer_aro: ['#141517', 0, 0.85],
    steer_centro: ['#8f949c', 0.8, 0.35],
};

// ---------- formas ----------

const mover = (g, x, y, z) => g.translate(x, y, z);
const caixa = (x, y, z, l, a, p, raio = 0.008, cantos = 3) =>
    mover(new RoundedBoxGeometry(l, a, p, cantos, raio), x, y, z);

/** Um tubo que passa pelos pontos. */
const tubo = (pontos, raio, fechado = false) =>
    new TubeGeometry(
        new CatmullRomCurve3(
            pontos.map((ponto) => new Vector3(...ponto)),
            fechado,
            'catmullrom',
            0.35,
        ),
        pontos.length * 10,
        raio,
        12,
        fechado,
    );

/** Um cilindro de um ponto a outro. */
function barra(de, ate, raio, lados = 20) {
    const [a, b] = [new Vector3(...de), new Vector3(...ate)];
    const g = new CylinderGeometry(raio, raio, a.distanceTo(b), lados);
    const direcao = b.clone().sub(a).normalize();
    const giro = new Matrix4().lookAt(new Vector3(), direcao, new Vector3(0.123, 1, 0.07));
    g.rotateX(Math.PI / 2).applyMatrix4(giro);
    const meio = a.add(b).multiplyScalar(0.5);
    return mover(g, meio.x, meio.y, meio.z);
}

/** Uma superfície lisa a partir de ponto(u, v), os dois de 0 a 1. */
function superficie(ponto, colunas, linhas, fechada = false) {
    const pontos = [];
    const indices = [];
    for (let i = 0; i <= colunas; i++) {
        for (let j = 0; j < linhas + (fechada ? 0 : 1); j++) {
            pontos.push(...ponto(i / colunas, j / linhas));
        }
    }
    const passo = linhas + (fechada ? 0 : 1);
    for (let i = 0; i < colunas; i++) {
        for (let j = 0; j < linhas; j++) {
            const [a, b] = [i * passo + j, i * passo + ((j + 1) % passo)];
            indices.push(a, b, a + passo, b, b + passo, a + passo);
        }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pontos, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
}

const quase = (v, e) => Math.sign(v) * Math.abs(v) ** e;
/** Um contorno entre a elipse (e = 1) e o retângulo de cantos redondos (e perto de 0). */
const contorno = (v, a, b, e) => {
    const t = v * Math.PI * 2;
    return [a * quase(Math.cos(t), e), b * quase(Math.sin(t), e)];
};
/** De u (0 a 1) para o comprimento da peça (-1 a 1), com mais pontos nas pontas. */
const aoLongo = (u) => Math.sin((u - 0.5) * Math.PI);
/** Fecha as pontas de uma peça comprida em curva, de t = -1 a 1. */
const ponta = (t, dureza) => Math.sqrt(Math.max(0, 1 - Math.abs(t) ** dureza));

// ---------- peças ----------

const partes = { carroceria: {} };
const por = (parte, material, ...formas) => {
    (partes[parte][material] ??= []).push(...formas);
};
/** Uma peça do kit: igual a `por`, num nó só dela. */
const porNoKit = (peca, opcao, material, ...formas) => {
    const chave = `${peca}_${opcao}`;
    partes[chave] ??= {};
    por(chave, material, ...formas);
};

// Bico: uma peça larga e baixa, curvada para trás nas pontas.
const bico = (altura, folga) =>
    superficie(
        (u, v) => {
            const t = aoLongo(u);
            const fim = ponta(t, 9);
            const [a, b] = contorno(
                v,
                0.135 * (1 - 0.25 * t * t) * fim + folga,
                altura * fim,
                0.72,
            );
            const x = 0.885 - 0.13 * Math.abs(t) ** 2.4;
            // A frente desce: visto de lado, é uma cunha.
            return [x + a, 0.158 + b - a * 0.36, 0.585 * t];
        },
        64,
        40,
        true,
    );
porNoKit('bico', 'largo', 'MAT_BODY_PRIMARY', bico(0.082, 0));
porNoKit(
    'bico',
    'largo',
    'MAT_BODY_SECONDARY',
    superficie(
        (u, v) => {
            const t = aoLongo(u);
            const fim = ponta(t, 9);
            const [a, b] = contorno(v, 0.142 * (1 - 0.25 * t * t) * fim, 0.02 * fim, 0.5);
            return [0.885 - 0.13 * Math.abs(t) ** 2.4 + a, 0.082 + b - a * 0.1, 0.58 * t];
        },
        64,
        20,
        true,
    ),
);

// Bico em flecha: estreito, termina em ponta e deixa as rodas da frente à mostra.
const flecha = (altura, centro, folga) =>
    superficie(
        (u, v) => {
            const t = aoLongo(u);
            const fim = ponta(t, 6);
            const [a, b] = contorno(v, (0.15 - 0.05 * t * t) * fim + folga, altura * fim, 0.8);
            const x = 0.88 - 0.24 * Math.abs(t) ** 1.15;
            return [x + a, centro + b * (1 - 0.35 * Math.abs(t)) - a * 0.42, (0.43 + folga) * t];
        },
        64,
        40,
        true,
    );
porNoKit('bico', 'flecha', 'MAT_BODY_PRIMARY', flecha(0.088, 0.165, 0));
porNoKit('bico', 'flecha', 'MAT_BODY_SECONDARY', flecha(0.016, 0.08, 0));

/** Uma lâmina de asa: o perfil (frente em +x) puxado de lado a lado. */
function lamina(corda, espessura, largura, angulo) {
    const g = superficie(
        (u, v) => {
            const t = v * Math.PI * 2;
            const x = Math.cos(t);
            // Mais grossa na frente, fina atrás.
            const y = Math.sin(t) * (0.55 + 0.45 * x) - 0.35 * (1 - x * x);
            return [(x * corda) / 2, y * espessura, largura * (u - 0.5)];
        },
        2,
        40,
        true,
    );
    return g.rotateZ(angulo);
}

// Bico com asa: a cápsula no meio e duas lâminas de lado a lado, com as placas.
porNoKit(
    'bico',
    'asa',
    'MAT_BODY_PRIMARY',
    superficie(
        (u, v) => {
            const s = (1 + aoLongo(u)) / 2;
            const fim = ponta(aoLongo(u), 5);
            const [z, y] = contorno(1 - v, (0.17 - 0.085 * s) * fim, (0.1 - 0.055 * s) * fim, 0.8);
            return [0.62 + 0.4 * s, 0.185 - 0.06 * s + y, z];
        },
        48,
        36,
        true,
    ),
    ...[-1, 1].map((lado) => caixa(0.9, 0.12, lado * 0.58, 0.23, 0.13, 0.012, 0.005)),
);
porNoKit(
    'bico',
    'asa',
    'MAT_BODY_SECONDARY',
    mover(lamina(0.14, 0.012, 1.15, -0.1), 0.94, 0.085, 0),
    mover(lamina(0.1, 0.01, 1.15, -0.45), 0.845, 0.125, 0),
);

// Laterais, entre as rodas: mais altas atrás.
for (const lado of [-1, 1]) {
    const lateral = (centro, a, b, exp) =>
        superficie(
            (u, v) => {
                const t = aoLongo(u);
                const fim = ponta(t, 7);
                const [z, y] = contorno(v, a * fim, b * (1 - 0.16 * t) * fim, exp);
                return [0.03 + 0.335 * t, centro - 0.012 * t + y, lado * (0.603 - z * lado)];
            },
            44,
            36,
            true,
        );
    por('carroceria', 'MAT_BODY_PRIMARY', lateral(0.17, 0.088, 0.088, 0.55));
    por('carroceria', 'MAT_BODY_SECONDARY', lateral(0.072, 0.09, 0.018, 0.45));
    por(
        'carroceria',
        'quadro',
        barra([0.2, 0.12, lado * 0.3], [0.2, 0.12, lado * 0.56], 0.01),
        barra([-0.17, 0.12, lado * 0.3], [-0.17, 0.12, lado * 0.56], 0.01),
    );
}

// Painel da frente: um escudo liso, inclinado, onde vai o número.
const escudo = new Shape();
escudo.moveTo(-0.085, -0.17);
escudo.lineTo(0.085, -0.17);
escudo.bezierCurveTo(0.115, -0.1, 0.145, 0, 0.14, 0.1);
escudo.bezierCurveTo(0.135, 0.155, 0.1, 0.165, 0, 0.17);
escudo.bezierCurveTo(-0.1, 0.165, -0.135, 0.155, -0.14, 0.1);
escudo.bezierCurveTo(-0.145, 0, -0.115, -0.1, -0.085, -0.17);
const INCLINACAO = Math.atan2(0.64, 0.77);
const painel = new ExtrudeGeometry(escudo, {
    depth: 0.008,
    bevelThickness: 0.005,
    bevelSize: 0.005,
    bevelSegments: 3,
    curveSegments: 16,
});
painel.rotateY(Math.PI / 2).rotateZ(INCLINACAO);
por('carroceria', 'MAT_BODY_PRIMARY', mover(painel, 0.415, 0.44, 0));
por(
    'carroceria',
    'quadro',
    barra([0.56, 0.2, 0.05], [0.4, 0.42, 0.05], 0.008),
    barra([0.56, 0.2, -0.05], [0.4, 0.42, -0.05], 0.008),
);

// Para-choque de trás: cobre a largura das rodas.
porNoKit(
    'traseira',
    'cheia',
    'MAT_BODY_SECONDARY',
    superficie(
        (u, v) => {
            const t = aoLongo(u);
            const fim = ponta(t, 14);
            const [a, b] = contorno(v, 0.05 * fim, 0.075 * fim, 0.6);
            return [-0.875 + 0.05 * Math.abs(t) ** 3 + a, 0.17 + b, 0.66 * t];
        },
        56,
        28,
        true,
    ),
);

/** A barra de trás: um tubo que fecha a volta nas pontas. */
const barraDeTras = (altura, largura, raio) =>
    tubo(
        [
            [-0.82, altura, -largura + 0.02],
            [-0.88, altura, -largura + 0.05],
            [-0.905, altura, -largura + 0.14],
            [-0.905, altura, 0],
            [-0.905, altura, largura - 0.14],
            [-0.88, altura, largura - 0.05],
            [-0.82, altura, largura - 0.02],
        ],
        raio,
    );
porNoKit(
    'traseira',
    'barra',
    'MAT_BODY_SECONDARY',
    barraDeTras(0.225, 0.62, 0.018),
    barraDeTras(0.115, 0.62, 0.018),
);
porNoKit(
    'traseira',
    'barra',
    'quadro',
    ...[-0.42, -0.14, 0.14, 0.42].map((z) => barra([-0.905, 0.115, z], [-0.905, 0.225, z], 0.011)),
);

// Asa de trás: atrás do banco, presa na barra por duas hastes.
porNoKit(
    'traseira',
    'asa',
    'MAT_BODY_PRIMARY',
    mover(lamina(0.2, 0.017, 0.98, -0.2), -0.79, 0.64, 0),
    mover(lamina(0.09, 0.011, 0.98, -0.6), -0.875, 0.7, 0),
);
porNoKit(
    'traseira',
    'asa',
    'MAT_BODY_SECONDARY',
    ...[-1, 1].map((lado) => caixa(-0.8, 0.645, lado * 0.495, 0.25, 0.19, 0.012, 0.005)),
    barraDeTras(0.16, 0.62, 0.022),
);
porNoKit(
    'traseira',
    'asa',
    'quadro',
    ...[-1, 1].flatMap((lado) => [
        barra([-0.9, 0.16, lado * 0.27], [-0.8, 0.63, lado * 0.27], 0.012),
        barra([-0.72, 0.1, lado * 0.31], [-0.8, 0.62, lado * 0.27], 0.009),
    ]),
);

// Quadro de tubos.
const LONGARINA = [
    [0.72, 0.075, 0.16],
    [0.56, 0.07, 0.3],
    [0.3, 0.06, 0.31],
    [-0.1, 0.06, 0.29],
    [-0.45, 0.065, 0.33],
    [-0.78, 0.09, 0.32],
];
const espelhar = (pontos) => pontos.map(([x, y, z]) => [x, y, -z]);
por(
    'carroceria',
    'quadro',
    tubo(LONGARINA, 0.016),
    tubo(espelhar(LONGARINA), 0.016),
    tubo(
        [
            [0.72, 0.075, 0.16],
            [0.78, 0.08, 0.08],
            [0.78, 0.08, -0.08],
            [0.72, 0.075, -0.16],
        ],
        0.016,
    ),
    barra([0.55, 0.07, -0.42], [0.55, 0.07, 0.42], 0.016),
    barra([0.2, 0.06, -0.3], [0.2, 0.06, 0.3], 0.014),
    barra([-0.36, 0.062, -0.31], [-0.36, 0.062, 0.31], 0.016),
    barra([-0.78, 0.09, -0.32], [-0.78, 0.09, 0.32], 0.014),
    // Suportes dos para-choques.
    barra([0.76, 0.08, 0.06], [0.84, 0.115, 0.06], 0.01),
    barra([0.76, 0.08, -0.06], [0.84, 0.115, -0.06], 0.01),
    barra([-0.76, 0.09, 0.3], [-0.87, 0.16, 0.3], 0.012),
    barra([-0.76, 0.09, -0.3], [-0.87, 0.16, -0.3], 0.012),
    // Coluna de direção e os apoios dela.
    barra([0.52, 0.12, 0], [0.235, 0.475, 0], 0.01),
    barra([0.4, 0.065, 0.12], [0.36, 0.31, 0.012], 0.008),
    barra([0.4, 0.065, -0.12], [0.36, 0.31, -0.012], 0.008),
    // Barras de direção e mangas de eixo.
    barra([0.5, 0.125, 0.02], [0.48, 0.13, 0.42], 0.007),
    barra([0.5, 0.125, -0.02], [0.48, 0.13, -0.42], 0.007),
    ...[-1, 1].flatMap((lado) => [
        barra([0.55, 0.06, lado * 0.43], [0.55, 0.205, lado * 0.42], 0.013),
        barra([0.55, 0.135, lado * 0.42], [0.55, 0.135, lado * 0.52], 0.012),
        caixa(0.515, 0.13, lado * 0.42, 0.08, 0.014, 0.025, 0.004),
    ]),
);

// Assoalho e pedais.
const assoalho = new Shape();
assoalho.moveTo(0.18, -0.29);
assoalho.lineTo(0.55, -0.28);
assoalho.lineTo(0.75, -0.13);
assoalho.lineTo(0.75, 0.13);
assoalho.lineTo(0.55, 0.28);
assoalho.lineTo(0.18, 0.29);
por(
    'carroceria',
    'MAT_TRIM',
    mover(
        new ExtrudeGeometry(assoalho, { depth: 0.004, bevelEnabled: false }).rotateX(Math.PI / 2),
        0,
        0.05,
        0,
    ),
);
for (const lado of [-1, 1]) {
    por(
        'carroceria',
        'quadro',
        barra([0.6, 0.06, lado * 0.17], [0.64, 0.23, lado * 0.17], 0.007),
        barra([0.64, 0.225, lado * 0.12], [0.64, 0.225, lado * 0.22], 0.01),
    );
}

// Banco: uma concha que sobe dos lados.
const PERFIL_DO_BANCO = new CatmullRomCurve3(
    [
        [0.12, 0.125],
        [0, 0.075],
        [-0.16, 0.065],
        [-0.28, 0.13],
        [-0.35, 0.3],
        [-0.405, 0.47],
        [-0.44, 0.61],
    ].map(([x, y]) => new Vector3(x, y, 0)),
);
/** Um valor que muda sem quinas ao longo da peça. */
const suave = (valores) => {
    const curva = new CatmullRomCurve3(valores.map((v, i) => new Vector3(i, v, 0)));
    return (u) => curva.getPoint(u).y;
};
const LARGURA_DO_BANCO = suave([0.15, 0.185, 0.2, 0.205, 0.2, 0.175, 0.13]);
const ABA_DO_BANCO = suave([0.04, 0.1, 0.15, 0.17, 0.15, 0.1, 0.05]);
const concha = (folga) => (u, v) => {
    const t = v * 2 - 1;
    const p = PERFIL_DO_BANCO.getPointAt(u);
    const d = PERFIL_DO_BANCO.getTangentAt(u);
    const largura = LARGURA_DO_BANCO(u) + folga;
    const sobe = ABA_DO_BANCO(u);
    const angulo = t * Math.PI * 0.5;
    const h = sobe * (1 - Math.cos(angulo)) ** 1.15 - folga;
    // Para dentro do banco: a perpendicular ao perfil, para cima e para a frente.
    return [p.x + d.y * h, p.y - d.x * h, largura * Math.sin(angulo)];
};
const borda = (lado) =>
    Array.from({ length: 14 }, (_, i) => concha(0.004)(i / 13, lado > 0 ? 1 : 0));
por(
    'carroceria',
    'banco',
    superficie(concha(0), 48, 36),
    superficie(concha(0.008), 48, 36),
    tubo(borda(1), 0.0075),
    tubo(borda(-1), 0.0075),
    tubo(
        Array.from({ length: 12 }, (_, i) => concha(0.004)(1, i / 11)),
        0.0075,
    ),
    tubo(
        Array.from({ length: 12 }, (_, i) => concha(0.004)(0, i / 11)),
        0.0075,
    ),
);

// Tanque, entre as pernas.
por('carroceria', 'tanque', caixa(0.3, 0.13, 0, 0.2, 0.14, 0.2, 0.03));
por(
    'carroceria',
    'motor_escuro',
    mover(new CylinderGeometry(0.028, 0.028, 0.02, 24), 0.25, 0.208, 0.04),
);

// Motor, à direita do banco: bloco, cilindro com aletas, filtro e escapamento.
por(
    'carroceria',
    'motor',
    caixa(-0.17, 0.16, 0.37, 0.17, 0.15, 0.15, 0.02),
    ...Array.from({ length: 7 }, (_, i) =>
        caixa(-0.17, 0.25 + i * 0.017, 0.37, 0.13 - i * 0.002, 0.007, 0.13 - i * 0.002, 0.003),
    ),
    mover(new CylinderGeometry(0.036, 0.042, 0.14, 24), -0.17, 0.3, 0.37),
    mover(new CylinderGeometry(0.012, 0.012, 0.045, 12), -0.17, 0.39, 0.37),
    // Escapamento: a barriga e a ponteira.
    tubo(
        [
            [-0.24, 0.27, 0.37],
            [-0.32, 0.28, 0.375],
            [-0.4, 0.25, 0.38],
        ],
        0.019,
    ),
    mover(
        new LatheGeometry(
            [
                [0, 0],
                [0.019, 0],
                [0.046, 0.09],
                [0.046, 0.2],
                [0.018, 0.29],
                [0.018, 0.36],
                [0, 0.36],
            ].map(([x, y]) => new Vector2(x, y)),
            28,
        ).rotateZ(Math.PI / 2 + 0.05),
        -0.39,
        0.252,
        0.38,
    ),
);
por(
    'carroceria',
    'motor_escuro',
    caixa(-0.02, 0.245, 0.375, 0.13, 0.1, 0.12, 0.025),
    barra([-0.1, 0.23, 0.37], [-0.05, 0.24, 0.37], 0.022),
    // Tampa da embreagem e protetor da corrente até o eixo de trás.
    barra([-0.17, 0.15, 0.28], [-0.17, 0.15, 0.31], 0.055),
    caixa(-0.33, 0.215, 0.3, 0.33, 0.012, 0.03, 0.005),
);

// Radiador, à esquerda do banco.
const radiador = [caixa(0, 0, 0, 0.045, 0.27, 0.2, 0.008)];
for (let i = 0; i < 13; i++)
    radiador.push(caixa(0.024, -0.11 + i * 0.0183, 0, 0.006, 0.004, 0.17, 0.001));
for (const g of radiador) mover(g.rotateZ(0.35), -0.12, 0.25, -0.36);
por('carroceria', 'motor', ...radiador);
por(
    'carroceria',
    'motor_escuro',
    tubo(
        [
            [-0.17, 0.37, -0.32],
            [-0.3, 0.4, -0.27],
            [-0.47, 0.36, -0.1],
            [-0.47, 0.34, 0.12],
            [-0.3, 0.36, 0.3],
            [-0.2, 0.36, 0.35],
        ],
        0.011,
    ),
);

// Eixo de trás: o eixo, os mancais, a coroa e o freio.
const { traseira } = RODAS;
const eixo = (de, ate, raio, lados = 40) =>
    barra([traseira.x, traseira.raio, de], [traseira.x, traseira.raio, ate], raio, lados);
por(
    'carroceria',
    'motor',
    eixo(-0.52, 0.52, 0.02, 24),
    eixo(0.292, 0.298, 0.1, 48),
    eixo(-0.2, -0.19, 0.095, 48),
);
por(
    'carroceria',
    'motor_escuro',
    eixo(0.33, 0.37, 0.045),
    eixo(-0.37, -0.33, 0.045),
    eixo(-0.215, -0.175, 0.04),
    caixa(-0.42, 0.17, -0.195, 0.07, 0.07, 0.055, 0.012),
);

// Volante: três raios, aro achatado embaixo.
const aro = new TorusGeometry(0.128, 0.0125, 16, 64);
const pontos = aro.getAttribute('position');
for (let i = 0; i < pontos.count; i++) {
    if (pontos.getY(i) < -0.08) pontos.setY(i, -0.08 + (pontos.getY(i) + 0.08) * 0.45);
}
aro.computeVertexNormals();
const noVolante = (g) => mover(g.rotateY(Math.PI / 2).rotateZ(-0.68), 0.22, 0.495, 0);
porNoKit(
    'volante',
    'redondo',
    'steer_aro',
    noVolante(aro),
    noVolante(caixa(0, 0, 0.012, 0.075, 0.05, 0.02, 0.008)),
);
porNoKit(
    'volante',
    'redondo',
    'steer_centro',
    ...[0, Math.PI, -Math.PI / 2].map((angulo) =>
        noVolante(
            caixa(0.066, 0, 0, angulo === -Math.PI / 2 ? 0.075 : 0.12, 0.022, 0.005, 0.002).rotateZ(
                angulo,
            ),
        ),
    ),
    noVolante(new CylinderGeometry(0.03, 0.03, 0.012, 24).rotateX(Math.PI / 2)),
);

// Borboleta: aberto em cima e embaixo, uma pegada de cada lado.
const asaDaBorboleta = (lado) =>
    tubo(
        [
            [0.035, 0.03, 0],
            [0.095, 0.085, 0],
            [0.135, 0.075, 0],
            [0.142, 0, 0],
            [0.13, -0.07, 0],
            [0.09, -0.08, 0],
            [0.035, -0.03, 0],
        ].map(([x, y, z]) => [x * lado, y, z]),
        0.0125,
    );
porNoKit(
    'volante',
    'borboleta',
    'steer_aro',
    noVolante(asaDaBorboleta(1)),
    noVolante(asaDaBorboleta(-1)),
);
porNoKit(
    'volante',
    'borboleta',
    'steer_centro',
    noVolante(caixa(0, 0, 0, 0.1, 0.075, 0.01, 0.004)),
    noVolante(new CylinderGeometry(0.026, 0.026, 0.02, 24).rotateX(Math.PI / 2)),
);

// Fórmula: uma placa com tela e botões, e as duas pegadas.
porNoKit(
    'volante',
    'formula',
    'steer_aro',
    ...[-1, 1].map((lado) =>
        noVolante(
            tubo(
                [
                    [0.11, 0.06, 0.002],
                    [0.132, 0.035, 0],
                    [0.134, -0.03, 0],
                    [0.112, -0.075, 0.002],
                ].map(([x, y, z]) => [x * lado, y, z]),
                0.016,
            ),
        ),
    ),
    noVolante(caixa(0, 0.022, -0.012, 0.1, 0.048, 0.006, 0.003)),
);
porNoKit(
    'volante',
    'formula',
    'steer_centro',
    noVolante(caixa(0, -0.005, 0, 0.225, 0.125, 0.016, 0.007)),
);
// A cor dos botões é a do carro.
porNoKit(
    'volante',
    'formula',
    'MAT_BODY_PRIMARY',
    ...[-0.075, 0.075].flatMap((x) =>
        [0.03, -0.005, -0.04].map((y) =>
            noVolante(
                mover(
                    new CylinderGeometry(0.009, 0.009, 0.01, 16).rotateX(Math.PI / 2),
                    x,
                    y,
                    -0.012,
                ),
            ),
        ),
    ),
);

/** Uma roda com o eixo em z, centrada na origem e com a face de fora em +z. */
function roda({ raio, largura }) {
    const l = largura / 2;
    const aroR = 0.068;
    const pneu = new LatheGeometry(
        [
            [aroR, -l * 0.8],
            [aroR + 0.012, -l * 0.95],
            [raio * 0.78, -l],
            [raio * 0.93, -l * 0.95],
            [raio * 0.985, -l * 0.84],
            [raio, -l * 0.62],
            [raio, 0],
            [raio, l * 0.62],
            [raio * 0.985, l * 0.84],
            [raio * 0.93, l * 0.95],
            [raio * 0.78, l],
            [aroR + 0.012, l * 0.95],
            [aroR, l * 0.8],
        ].map(([x, y]) => new Vector2(x, y)),
        72,
    ).rotateX(Math.PI / 2);
    const torno = (pontos) =>
        new LatheGeometry(
            pontos.map(([x, y]) => new Vector2(x, y)),
            48,
        ).rotateX(Math.PI / 2);
    // O aro, igual em todas; o miolo é o que muda.
    const ARO = [
        [0.062, l * 0.8],
        [0.071, l * 0.86],
        [0.074, l * 0.8],
        [0.068, l * 0.7],
        [0.068, -l * 0.7],
        [0.074, -l * 0.8],
        [0.071, -l * 0.86],
        [0.062, -l * 0.8],
    ];
    const disco = torno([
        [0, l * 0.3],
        [0.03, l * 0.3],
        [0.05, l * 0.2],
        [0.056, l * 0.3],
        ...ARO,
        [0.056, 0],
        [0.03, 0],
        [0, 0],
    ]);
    // Com raios, o fundo escuro aparece entre eles.
    const comRaios = (quantos, grossura) => ({
        MAT_RIM: [
            torno([[0.06, l * 0.3], ...ARO, [0.06, 0], [0.06, l * 0.3]]),
            torno([
                [0, l * 0.42],
                [0.024, l * 0.42],
                [0.028, l * 0.3],
                [0.028, l * 0.1],
                [0, l * 0.1],
            ]),
            ...Array.from({ length: quantos }, (_, i) =>
                caixa(0.044, 0, l * 0.36, 0.046, grossura, 0.014, 0.003, 1).rotateZ(
                    (i / quantos) * Math.PI * 2,
                ),
            ),
        ],
        motor_escuro: [
            torno([
                [0, l * 0.02],
                [0.061, l * 0.02],
                [0.061, -l * 0.02],
                [0, -l * 0.02],
            ]),
        ],
    });
    const cubo = [new CylinderGeometry(0.02, 0.024, 0.03, 24).rotateX(Math.PI / 2)];
    for (let i = 0; i < 3; i++) {
        const t = (i / 3) * Math.PI * 2;
        const porca = new CylinderGeometry(0.0065, 0.0065, 0.014, 6).rotateX(Math.PI / 2);
        cubo.push(mover(porca, Math.cos(t) * 0.036, Math.sin(t) * 0.036, 0));
    }
    for (const g of cubo) mover(g, 0, 0, l * 0.3 + 0.008);
    return {
        pneu: { MAT_TIRE: [pneu] },
        lisas: { MAT_RIM: [disco], motor_escuro: cubo },
        raios: comRaios(5, 0.021),
        palitos: comRaios(12, 0.0075),
    };
}

// ---------- arquivo ----------

const documento = new Document();
const buffer = documento.createBuffer();
const materiais = new Map();
for (const [nome, [cor, metal, aspereza, doisLados = false]] of Object.entries(MATERIAIS)) {
    const { r, g, b } = new Color(cor);
    materiais.set(
        nome,
        documento
            .createMaterial(nome)
            .setBaseColorFactor([r, g, b, 1])
            .setMetallicFactor(metal)
            .setRoughnessFactor(aspereza)
            .setDoubleSided(doisLados),
    );
}

function no(nome, formas, lugar = [0, 0, 0]) {
    const malha = documento.createMesh(nome);
    for (const [material, lista] of Object.entries(formas)) {
        const junta = mergeGeometries(
            lista.map((g) => {
                const solta = g.index
                    ? g
                    : g.clone().setIndex([...Array(g.getAttribute('position').count).keys()]);
                for (const atributo of Object.keys(solta.attributes)) {
                    if (atributo !== 'position' && atributo !== 'normal')
                        solta.deleteAttribute(atributo);
                }
                solta.clearGroups();
                return solta;
            }),
        );
        const acessor = (tipo, dados) =>
            documento.createAccessor().setType(tipo).setArray(dados).setBuffer(buffer);
        malha.addPrimitive(
            documento
                .createPrimitive()
                .setAttribute(
                    'POSITION',
                    acessor('VEC3', new Float32Array(junta.getAttribute('position').array)),
                )
                .setAttribute(
                    'NORMAL',
                    acessor('VEC3', new Float32Array(junta.getAttribute('normal').array)),
                )
                .setIndices(acessor('SCALAR', new Uint32Array(junta.index.array)))
                .setMaterial(materiais.get(material)),
        );
    }
    return documento.createNode(nome).setMesh(malha).setTranslation(lugar);
}

/** Pendura num nó as opções de uma peça do kit. */
function comOpcoes(pai, peca, formasDa) {
    const { opcoes } = KITS['kart-padrao'].find(({ id }) => id === peca);
    opcoes.forEach((opcao, i) => {
        pai.addChild(
            no(`${peca}_${opcao}`, formasDa(opcao)).setExtras({
                peca,
                opcao,
                ...(i === 0 ? { fabrica: true } : {}),
            }),
        );
    });
    return pai;
}

const doKit = (peca) => (opcao) => partes[`${peca}_${opcao}`];
const carro = documento.createNode('carro');
documento.createScene('kart').addChild(carro);
const carroceria = no('carroceria', partes.carroceria);
comOpcoes(carroceria, 'bico', doKit('bico'));
comOpcoes(carroceria, 'traseira', doKit('traseira'));
const volante = documento.createNode('volante');
carro.addChild(carroceria.addChild(comOpcoes(volante, 'volante', doKit('volante'))));
for (const [nome, ficha, lado] of [
    ['rodaFE', RODAS.dianteira, 1],
    ['rodaFD', RODAS.dianteira, -1],
    ['rodaTE', RODAS.traseira, 1],
    ['rodaTD', RODAS.traseira, -1],
]) {
    const formas = roda(ficha);
    if (lado < 0)
        for (const g of Object.values(formas).flatMap((lista) => Object.values(lista).flat()))
            g.rotateY(Math.PI);
    const centro = [ficha.x, ficha.raio, ficha.z * lado];
    const pneu = no(nome, formas.pneu, centro).setExtras({ eixo: centro });
    carro.addChild(comOpcoes(pneu, 'rodas', (opcao) => formas[opcao]));
}

if (existsSync(PASTA)) for (const nome of readdirSync(PASTA)) rmSync(join(PASTA, nome));
mkdirSync(PASTA, { recursive: true });
await new NodeIO().write(join(PASTA, 'kart.gltf'), documento);
await sharp({ create: { width: 8, height: 8, channels: 4, background: '#0000' } })
    .webp()
    .toFile(join(PASTA, 'lado.webp'));
writeFileSync(
    join(PASTA, 'CREDITOS.txt'),
    'Kart genérico do DRS, desenhado em código (apps/web/scripts/gerar-kart.mjs). Sem marcas e sem modelo de terceiros.\n',
);
