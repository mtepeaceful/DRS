/**
 * Modela do zero, em código, a luva do piloto fechada no punho do volante: um
 * volume só (palma, dedos, polegar e cano se fundem como pano), com costuras e
 * vincos na forma. Sai em duas versões, para perto e para longe, com pesos de
 * osso, UV do tecido (em metros), UV do desenho e a sombra das dobras por
 * vértice. Só o lado direito: bracos.ts espelha o esquerdo e manga.ts faz a manga.
 *
 * Uso, de apps/web:
 *   node scripts/gerar-luva.mjs
 */
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { MeshoptSimplifier } from 'meshoptimizer';

const SAIDA = resolve(import.meta.dirname, '../src/features/garagem/piloto/luva-molde.json');

// O desenho do braço, esticado em +x a partir do ombro (m), o mesmo de bracos.ts.
const COTOVELO = 0.28;
const PULSO = 0.53;
/** Do meio do que a mão segura até o pulso. */
const DA_PEGA = [-0.07, -0.016, 0.027];
const OSSO = { OMBRO: 0, COTOVELO: 1, MEIO: 2, PULSO: 3, MAO: 4, DEDOS: 5, ANELAR: 6 };

const { hypot, abs, min, max, sin, cos, atan2, exp, PI, floor } = Math;
const preso = (v, a = 0, b = 1) => min(b, max(a, v));
const suave = (v, de, ate) => {
    const t = preso((v - de) / (ate - de));
    return t * t * (3 - 2 * t);
};
const sino = (v, meio, largura) => exp(-(((v - meio) / largura) ** 2));

const sorte = (i, j, k) => {
    const s = sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453;
    return s - floor(s);
};
/** Ruído suave no espaço, de -1 a 1. */
function ruido(x, y, z) {
    const [i, j, k] = [floor(x), floor(y), floor(z)];
    const [a, b, c] = [x - i, y - j, z - k].map((t) => t * t * (3 - 2 * t));
    let soma = 0;
    for (let n = 0; n < 8; n += 1) {
        const [di, dj, dk] = [n & 1, (n >> 1) & 1, n >> 2];
        const peso = (di ? a : 1 - a) * (dj ? b : 1 - b) * (dk ? c : 1 - c);
        soma += peso * sorte(i + di, j + dj, k + dk);
    }
    return soma * 2 - 1;
}

// ---------- a luva: distância até a superfície, no quadro do punho do volante ----------
// x para a frente do carro, y ao longo do punho, z para fora do volante.

/** Une dois volumes com uma prega de raio k, como pano esticado entre eles. */
const unir = (a, b, k) => {
    const h = max(k - abs(a - b), 0) / k;
    return min(a, b) - (h * h * k) / 4;
};

/** Um cone de pontas redondas entre dois pontos. */
function gomo(px, py, pz, a, b, ra, rb) {
    const [bx, by, bz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const [qx, qy, qz] = [px - a[0], py - a[1], pz - a[2]];
    const t = preso((qx * bx + qy * by + qz * bz) / (bx * bx + by * by + bz * bz));
    return hypot(qx - bx * t, qy - by * t, qz - bz * t) - (ra + (rb - ra) * t);
}

/** O punho do volante no meio da mão. */
const PEGA = 0.016;
const emVolta = (graus, raio, y) => {
    const a = (graus * PI) / 180;
    return [cos(a) * raio, y, sin(a) * raio];
};

/** Do nó da mão à ponta, em volta do punho do volante: [y do nó, y da ponta, raio, encolhe]. */
const DEDOS = [
    { nos: [0.0315, 0.0275], raio: 0.0112, no: [0.017, 0.0325], fim: -128 },
    { nos: [0.0105, 0.0085], raio: 0.0116, no: [0.021, 0.0335], fim: -138 },
    { nos: [-0.0108, -0.0108], raio: 0.0112, no: [0.0185, 0.0325], fim: -136 },
    { nos: [-0.0305, -0.0285], raio: 0.0101, no: [0.011, 0.0305], fim: -122 },
].map(({ nos: [y0, y1], raio, no: [nx, nz], fim }) => {
    const volta = PEGA + raio - 0.0006;
    const y = (t) => y0 + (y1 - y0) * t;
    return {
        raio,
        no: [nx, y0, nz],
        pontos: [
            [nx, y0, nz],
            emVolta(18, volta * 1.2, y(0.45)),
            emVolta(-38, volta * 1.1, y(0.75)),
            emVolta(-88, volta * 1.02, y(0.9)),
            emVolta(fim, volta, y(1)),
        ],
    };
});

const POLEGAR = [
    [-0.052, -0.006, 0.017],
    [-0.0405, 0.0195, 0.0045],
    [-0.0325, 0.042, -0.009],
    [-0.0288, 0.0585, -0.0215],
];

/** Os ossos da palma: do pulso aos nós. */
const NO_PULSO = [0.011, 0.004, -0.004, -0.011].map((y) => [
    DA_PEGA[0],
    DA_PEGA[1] + y,
    DA_PEGA[2],
]);

/** O cano da luva, do pulso para trás: [distância do pulso, meia altura, meia largura]. */
const CANO = [
    [-0.02, 0.031, 0.022],
    [0, 0.0305, 0.025],
    [0.02, 0.0325, 0.0295],
    [0.05, 0.0385, 0.0375],
    [0.085, 0.0445, 0.0435],
    [0.112, 0.047, 0.046],
];
const FIM_DO_CANO = 0.105;
function cano(d) {
    const j = max(
        1,
        CANO.findIndex(([limite]) => limite >= d),
    );
    const [a, b] = d >= 0.112 ? [CANO.at(-1), CANO.at(-1)] : [CANO[j - 1], CANO[j]];
    const t =
        b[0] > a[0] ? suave(d, a[0], b[0]) * 0.35 + preso((d - a[0]) / (b[0] - a[0])) * 0.65 : 0;
    return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

function luvaCrua(x, y, z) {
    // Palma: quatro ossos fundidos numa chapa, mais grossa na base do polegar.
    let palma = 1;
    NO_PULSO.forEach((pulso, i) => {
        palma = unir(palma, gomo(x, y, z, pulso, DEDOS[i].no, 0.0165, 0.0128), 0.012);
    });
    palma = unir(palma, gomo(x, y, z, POLEGAR[0], POLEGAR[1], 0.0165, 0.0135), 0.016);
    // O volume do lado do mindinho.
    palma = unir(
        palma,
        gomo(x, y, z, [-0.05, -0.034, 0.022], [-0.016, -0.036, 0.023], 0.0125, 0.0115),
        0.014,
    );

    let dedos = 1;
    for (const { pontos, raio } of DEDOS) {
        let dedo = 1;
        for (let i = 0; i + 1 < pontos.length; i += 1) {
            const [ra, rb] = [raio * (1 - i * 0.035), raio * (1 - (i + 1) * 0.035)];
            dedo = unir(dedo, gomo(x, y, z, pontos[i], pontos[i + 1], ra, rb), 0.003);
        }
        dedos = unir(dedos, dedo, 0.0022);
    }
    let mao = unir(palma, dedos, 0.0085);

    const polegar = unir(
        gomo(x, y, z, POLEGAR[1], POLEGAR[2], 0.0132, 0.0118),
        gomo(x, y, z, POLEGAR[2], POLEGAR[3], 0.0118, 0.0102),
        0.004,
    );
    mao = unir(mao, polegar, 0.011);

    // O cano: um cone oval, oco na boca, por cima da manga.
    const d = DA_PEGA[0] - x;
    if (d > -0.035) {
        const [ry, rz] = cano(d);
        const [cy, cz] = [(y - DA_PEGA[1]) / ry, (z - DA_PEGA[2]) / rz];
        const r = hypot(cy, cz);
        const lado = (r - 1) * min(ry, rz);
        let tubo = max(lado, d - FIM_DO_CANO, -d - 0.012);
        tubo = max(tubo, -max(lado + 0.0062, FIM_DO_CANO - 0.018 - d));
        // A bainha dobrada na boca.
        const bainha = hypot(max(0, abs(d - FIM_DO_CANO + 0.0045) - 0.004), lado + 0.0004) - 0.0019;
        tubo = unir(tubo, bainha, 0.0012);
        mao = unir(mao, tubo, 0.018);
    }
    return mao;
}

/** Um risco fundo e estreito: fora dele é 0. */
const risco = (v, largura) => exp(-((v / largura) ** 2));

/** O relevo do pano sobre o volume: vincos, almofada dos nós e costuras de fora. */
function relevo(x, y, z) {
    const d = DA_PEGA[0] - x;
    const mole =
        ruido(x * 60, y * 60, z * 60) * 0.0009 + ruido(x * 130 + 9, y * 130, z * 130) * 0.0004;
    let h = mole;

    // Vincos em volta do pulso, onde a luva dobra.
    const fase = (d + 0.002) * 520 + ruido(x * 45, y * 45, z * 45) * 3.2;
    h +=
        (abs(sin(fase / 2)) - 0.64) *
        0.0022 *
        sino(d, 0.012, 0.024) *
        (0.5 + 0.5 * preso(1 - (z - DA_PEGA[2]) * 25));
    // Pano mais solto no cano, em diagonal.
    const solto = d * 150 + (y - DA_PEGA[1]) * 70 + ruido(x * 24, y * 24, z * 24) * 3;
    h += (abs(sin(solto / 2)) - 0.64) * 0.0018 * sino(d, 0.058, 0.03);

    // Nas costas da mão: a almofada dos nós, com um friso em volta.
    const costas = suave(z, 0.03, 0.04);
    const naAlmofada = max(abs(x + 0.006 + y * 0.12) - 0.017, abs(y) - 0.037);
    h +=
        costas *
        (0.0021 * (1 - suave(naAlmofada, -0.0035, 0.0005)) -
            0.0011 * risco(naAlmofada - 0.0012, 0.0011));
    for (const { no } of DEDOS.slice(1)) {
        // Gomos entre um dedo e outro, dentro da almofada.
        const vale = y - (no[1] + 0.0104);
        h -= costas * 0.0012 * risco(vale, 0.0016) * (1 - suave(naAlmofada, -0.004, 0));
    }

    // Dobras do couro na frente dos dedos, em cada junta.
    for (const { pontos, raio } of DEDOS) {
        for (const junta of [pontos[1], pontos[2]]) {
            const perto = hypot(x - junta[0], y - junta[1], z - junta[2]);
            if (perto < raio * 2) {
                const a = atan2(z, x) - atan2(junta[2], junta[0]);
                h -=
                    0.0008 *
                    (risco(a, 0.07) + risco(a - 0.2, 0.05) + risco(a + 0.2, 0.05)) *
                    suave(raio * 2 - perto, 0, raio * 0.6);
            }
        }
    }
    // Polegar: duas pregas na junta.
    const t = hypot(x - POLEGAR[2][0], y - POLEGAR[2][1], z - POLEGAR[2][2]);
    if (t < 0.022) {
        const ao = (y - POLEGAR[2][1]) * 0.8 - (z - POLEGAR[2][2]) * 0.55;
        h -=
            0.0009 *
            (risco(ao, 0.0012) + risco(ao - 0.0045, 0.001) + risco(ao + 0.0045, 0.001)) *
            suave(0.022 - t, 0, 0.008);
    }

    // A costura por fora, que corre do cano à base do polegar.
    const altura = y - (DA_PEGA[1] + 0.02 + 0.012 * suave(-d, -0.04, 0.02));
    const lado = z - (DA_PEGA[2] - 0.012);
    if (altura > 0 && d > -0.03 && d < FIM_DO_CANO - 0.012) {
        h += 0.0024 * risco(lado + 0.004 * sin(d * 40), 0.0017) * suave(d, -0.03, -0.015);
    }
    // O pesponto da bainha.
    h -= 0.0009 * risco(d - FIM_DO_CANO + 0.0125, 0.001);
    return h;
}
const luva = (x, y, z) => {
    const cru = luvaCrua(x, y, z);
    return abs(cru) > 0.008 ? cru : cru - relevo(x, y, z);
};

/** A casca do volume em cubos de `passo`, com um vértice por cubo ("surface nets"). */
function casca(f, [de, ate], passo) {
    const n = de.map((v, i) => Math.ceil((ate[i] - v) / passo) + 1);
    const campo = new Float32Array(n[0] * n[1] * n[2]);
    const em = (i, j, k) => (k * n[1] + j) * n[0] + i;
    for (let k = 0; k < n[2]; k += 1)
        for (let j = 0; j < n[1]; j += 1)
            for (let i = 0; i < n[0]; i += 1)
                campo[em(i, j, k)] = f(de[0] + i * passo, de[1] + j * passo, de[2] + k * passo);
    const vertice = new Int32Array(campo.length).fill(-1);
    const pontos = [];
    for (let k = 0; k + 1 < n[2]; k += 1)
        for (let j = 0; j + 1 < n[1]; j += 1)
            for (let i = 0; i + 1 < n[0]; i += 1) {
                const soma = [0, 0, 0];
                let cortes = 0;
                for (let e = 0; e < 12; e += 1) {
                    const eixo = e >> 2;
                    const a = [0, 0, 0];
                    a[(eixo + 1) % 3] = e & 1;
                    a[(eixo + 2) % 3] = (e >> 1) & 1;
                    const b = [...a];
                    b[eixo] = 1;
                    const [va, vb] = [a, b].map(([x, y, z]) => campo[em(i + x, j + y, k + z)]);
                    if (va < 0 === vb < 0) continue;
                    const t = va / (va - vb);
                    for (let c = 0; c < 3; c += 1) soma[c] += a[c] + (b[c] - a[c]) * t;
                    cortes += 1;
                }
                if (!cortes) continue;
                vertice[em(i, j, k)] = pontos.length / 3;
                pontos.push(...soma.map((s, c) => de[c] + ([i, j, k][c] + s / cortes) * passo));
            }
    const faces = [];
    for (let k = 1; k + 1 < n[2]; k += 1)
        for (let j = 1; j + 1 < n[1]; j += 1)
            for (let i = 1; i + 1 < n[0]; i += 1)
                for (let eixo = 0; eixo < 3; eixo += 1) {
                    const q = [i, j, k];
                    const r = [...q];
                    r[eixo] += 1;
                    const [dentro, fora] = [campo[em(...q)] < 0, campo[em(...r)] < 0];
                    if (dentro === fora) continue;
                    const [u, v] = [(eixo + 1) % 3, (eixo + 2) % 3];
                    const cantos = [
                        [1, 1],
                        [0, 1],
                        [0, 0],
                        [1, 0],
                    ].map(([a, b]) => {
                        const c = [...q];
                        c[u] -= a;
                        c[v] -= b;
                        return vertice[em(...c)];
                    });
                    const [a, b, c, d] = dentro ? cantos : cantos.reverse();
                    faces.push(a, b, c, a, c, d);
                }
    return { pontos: new Float32Array(pontos), faces: new Uint32Array(faces) };
}

const inclinacao = (f, x, y, z, e = 0.0004) => {
    const g = [
        f(x + e, y, z) - f(x - e, y, z),
        f(x, y + e, z) - f(x, y - e, z),
        f(x, y, z + e) - f(x, y, z - e),
    ];
    const n = hypot(...g) || 1;
    return g.map((v) => v / n);
};

/** Quanta luz chega: menos nas dobras e entre os dedos. */
function luz(f, p, n) {
    let falta = 0;
    let peso = 1;
    for (const s of [0.0015, 0.004, 0.009, 0.018]) {
        falta += (peso * max(0, s - f(p[0] + n[0] * s, p[1] + n[1] * s, p[2] + n[2] * s))) / s;
        peso *= 0.72;
    }
    return preso(1 - falta * 0.42, 0.12, 1);
}

class Malha {
    posicao = [];
    normal = [];
    uv = [];
    desenho = [];
    sombra = [];
    osso = [];
    peso = [];
    indice = [];
    vertice(p, n, uv, desenho, sombra, pesos) {
        this.posicao.push(...p);
        this.normal.push(...n);
        this.uv.push(...uv);
        this.desenho.push(...desenho);
        this.sombra.push(sombra);
        const maiores = pesos
            .filter(([, w]) => w > 0.004)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 4);
        const total = maiores.reduce((s, [, w]) => s + w, 0);
        for (let i = 0; i < 4; i += 1) {
            this.osso.push(maiores[i]?.[0] ?? 0);
            this.peso.push((maiores[i]?.[1] ?? 0) / total);
        }
        return this.sombra.length - 1;
    }
}

/** Do pulso ao cotovelo o antebraço torce aos poucos, como o de gente. */
function pesosDoBraco(x) {
    const noAntebraco = suave(x, COTOVELO - 0.06, COTOVELO + 0.06);
    const meio = COTOVELO + 0.1;
    const a = preso((x - COTOVELO - 0.02) / (meio - COTOVELO - 0.02));
    const b = preso((x - meio) / (PULSO - 0.02 - meio));
    return [
        [OSSO.OMBRO, 1 - noAntebraco],
        [OSSO.COTOVELO, noAntebraco * (1 - a)],
        [OSSO.MEIO, noAntebraco * a * (1 - b)],
        [OSSO.PULSO, noAntebraco * a * b],
    ];
}

function pesosDaLuva([x, y, z]) {
    const noBraco = x - DA_PEGA[0] + PULSO;
    const naMao = suave(noBraco, PULSO - 0.03, PULSO + 0.022);
    // Só o que passa dos nós, e nunca o polegar, abre com a grossura do punho.
    const polegar = min(
        gomo(x, y, z, POLEGAR[1], POLEGAR[2], 0.013, 0.012),
        gomo(x, y, z, POLEGAR[2], POLEGAR[3], 0.012, 0.01),
    );
    const dedo = suave(x, 0.012, 0.03) * suave(polegar, 0, 0.006);
    const daFrente =
        z < 0.02
            ? suave(-z + x * 0.4, -0.016, 0.004) *
              suave(polegar, 0.001, 0.006) *
              suave(x, -0.03, -0.02)
            : 0;
    const nosDedos = max(dedo, daFrente);
    const deCima = suave(y, -0.003, 0.002);
    return [
        ...pesosDoBraco(noBraco).map(([o, w]) => [o, w * (1 - naMao)]),
        [OSSO.MAO, naMao * (1 - nosDedos)],
        [OSSO.DEDOS, naMao * nosDedos * deCima],
        [OSSO.ANELAR, naMao * nosDedos * (1 - deCima)],
    ];
}

/** O desenho da luva abre em volta do braço: u na volta (0 é para fora), v do cano (0) aos dedos (1). */
const COMPRIDA = 0.225;
const naFolha = ([x, y, z]) => [
    atan2(y - DA_PEGA[1] - 0.016 * suave(x, DA_PEGA[0], 0), z - 0.018) / (2 * PI),
    (x - DA_PEGA[0] + FIM_DO_CANO) / COMPRIDA,
];

function fazerLuva(triangulos) {
    const { pontos, faces } = casca(
        luva,
        [
            [-0.185, -0.075, -0.052],
            [0.056, 0.085, 0.09],
        ],
        0.0016,
    );
    const normais = new Float32Array(pontos.length);
    for (let i = 0; i < pontos.length; i += 3)
        normais.set(inclinacao(luva, pontos[i], pontos[i + 1], pontos[i + 2]), i);
    const [indice] = MeshoptSimplifier.simplifyWithAttributes(
        faces,
        pontos,
        3,
        normais,
        3,
        [0.35, 0.35, 0.35],
        null,
        triangulos * 3,
        0.2,
    );
    const m = new Malha();
    const feitos = new Map();
    for (let t = 0; t < indice.length; t += 3) {
        const cantos = [0, 1, 2].map((k) => {
            const i = indice[t + k];
            return {
                i,
                p: [...pontos.subarray(i * 3, i * 3 + 3)],
                n: [...normais.subarray(i * 3, i * 3 + 3)],
            };
        });
        const media = [0, 1, 2].map((c) => abs(cantos[0].n[c] + cantos[1].n[c] + cantos[2].n[c]));
        const eixo = media.indexOf(max(...media));
        const us = cantos.map(({ p }) => naFolha(p));
        const primeiro = us[0][0];
        m.indice.push(
            ...cantos.map(({ i, p, n }, k) => {
                const [u, v] = us[k];
                const volta = u - primeiro > 0.5 ? -1 : u - primeiro < -0.5 ? 1 : 0;
                const chave = `${i}/${eixo}/${volta}`;
                if (!feitos.has(chave)) {
                    const tecido =
                        eixo === 0 ? [p[2], p[1]] : eixo === 1 ? [p[2], p[0]] : [p[1], p[0]];
                    const noBraco = [
                        p[0] - DA_PEGA[0] + PULSO,
                        p[1] - DA_PEGA[1],
                        p[2] - DA_PEGA[2],
                    ];
                    feitos.set(
                        chave,
                        m.vertice(
                            noBraco,
                            n,
                            tecido,
                            [u + volta, v],
                            luz(luva, p, n),
                            pesosDaLuva(p),
                        ),
                    );
                }
                return feitos.get(chave);
            }),
        );
    }
    return m;
}

// ---------- saída ----------

const paraTexto = (dados) => Buffer.from(dados.buffer).toString('base64');
/** Números inteiros curtos: posição em 1/40 de mm, o resto no que cabe sem se ver. */
function guardar(m) {
    const mil = (lista, escala) => paraTexto(Int16Array.from(lista, (v) => Math.round(v * escala)));
    return {
        posicao: mil(m.posicao, 40000),
        normal: paraTexto(Int8Array.from(m.normal, (v) => Math.round(v * 127))),
        uv: mil(m.uv, 40000),
        desenho: mil(m.desenho, 20000),
        sombra: paraTexto(Uint8Array.from(m.sombra, (v) => Math.round(v * 255))),
        osso: paraTexto(Uint8Array.from(m.osso)),
        peso: paraTexto(Uint8Array.from(m.peso, (v) => Math.round(v * 255))),
        indice: paraTexto(Uint16Array.from(m.indice)),
    };
}

await MeshoptSimplifier.ready;
const moldes = { completo: fazerLuva(5200), leve: fazerLuva(800) };
const texto = JSON.stringify(
    Object.fromEntries(Object.entries(moldes).map(([nome, m]) => [nome, guardar(m)])),
    null,
    2,
);
writeFileSync(SAIDA, `${texto}\n`);
for (const [nome, m] of Object.entries(moldes))
    console.log(nome, m.indice.length / 3, 'triângulos', m.sombra.length, 'vértices');
console.log(SAIDA, Math.round(texto.length / 1024), 'KB');
