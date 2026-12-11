import sharp from 'sharp';

/**
 * Alisa as bordas em "escadinha" de logos e números.
 *
 * Os autores dos carros ampliaram muitos logos a partir de imagens pequenas:
 * mesmo no arquivo 4K, as bordas são degraus de 4 a 8 pixels. Aqui a imagem
 * é reduzida a 1/4, ampliada de volta com um filtro suave (as bordas viram
 * curvas, mas borradas) e cada pixel borrado é trocado pela cor original mais
 * parecida da vizinhança. Resultado: as mesmas cores, nítidas, com o contorno
 * da versão suave. Logos que já eram lisos saem praticamente iguais.
 *
 * @param {Buffer} rgba pixels RGBA (largura × altura × 4)
 * @returns {Promise<Buffer>} pixels RGBA alisados, do mesmo tamanho
 */
export async function suavizarLogos(rgba, largura, altura, fator = 4) {
    const total = largura * altura;
    // Cor pré-multiplicada pela transparência: um pixel invisível não puxa a
    // borda para a cor que ele guarda por baixo.
    const pre = new Uint8Array(total * 4);
    for (let i = 0; i < total * 4; i += 4) {
        const a = rgba[i + 3];
        pre[i] = (rgba[i] * a) / 255;
        pre[i + 1] = (rgba[i + 1] * a) / 255;
        pre[i + 2] = (rgba[i + 2] * a) / 255;
        pre[i + 3] = a;
    }

    const formato = { raw: { width: largura, height: altura, channels: 4 } };
    const pequena = await sharp(pre, formato)
        .resize(Math.round(largura / fator), Math.round(altura / fator), { kernel: 'mitchell' })
        .raw()
        .toBuffer();
    const guia = await sharp(pequena, {
        raw: {
            width: Math.round(largura / fator),
            height: Math.round(altura / fator),
            channels: 4,
        },
    })
        .resize(largura, altura, { kernel: 'lanczos3' })
        .raw()
        .toBuffer();

    const saida = Buffer.from(rgba);
    const raio = fator;
    for (let y = 0; y < altura; y++) {
        for (let x = 0; x < largura; x++) {
            const i = (y * largura + x) * 4;
            const g0 = guia[i];
            const g1 = guia[i + 1];
            const g2 = guia[i + 2];
            const g3 = guia[i + 3];
            // Longe de bordas, o pixel já é a melhor escolha.
            let melhor =
                (pre[i] - g0) ** 2 +
                (pre[i + 1] - g1) ** 2 +
                (pre[i + 2] - g2) ** 2 +
                (pre[i + 3] - g3) ** 2;
            if (melhor < 64) continue;
            let escolhido = i;
            const y0 = Math.max(0, y - raio);
            const y1 = Math.min(altura - 1, y + raio);
            const x0 = Math.max(0, x - raio);
            const x1 = Math.min(largura - 1, x + raio);
            for (let yy = y0; yy <= y1; yy++) {
                let j = (yy * largura + x0) * 4;
                for (let xx = x0; xx <= x1; xx++, j += 4) {
                    const d =
                        (pre[j] - g0) ** 2 +
                        (pre[j + 1] - g1) ** 2 +
                        (pre[j + 2] - g2) ** 2 +
                        (pre[j + 3] - g3) ** 2;
                    if (d < melhor) {
                        melhor = d;
                        escolhido = j;
                    }
                }
            }
            saida[i] = rgba[escolhido];
            saida[i + 1] = rgba[escolhido + 1];
            saida[i + 2] = rgba[escolhido + 2];
            saida[i + 3] = rgba[escolhido + 3];
        }
    }

    // Um antisserrilhado leve nas bordas novas.
    const lisa = await sharp(saida, formato).blur(0.6).raw().toBuffer();

    // Só entra onde havia escadinha. Texto pequeno já suavizado no original
    // (como o selo da FIA) borraria: ali fica o pixel original. A decisão é
    // feita em blocos e a passagem de um para o outro é gradual.
    const mascara = await mascaraDeEscadinha(rgba, largura, altura);
    const resultado = Buffer.alloc(total * 4);
    for (let i = 0; i < total; i++) {
        const peso = mascara[i] / 255;
        for (let c = 0; c < 4; c++) {
            const k = i * 4 + c;
            resultado[k] = Math.round(lisa[k] * peso + rgba[k] * (1 - peso));
        }
    }
    return resultado;
}

const BLOCO = 64;

/**
 * Em cada bloco de 64 px, procura degraus: numa imagem ampliada sem filtro,
 * a cor muda de uma vez, sem os meios-tons de uma borda antisserrilhada.
 * Devolve 255 onde há escadinha e 0 onde não há, por pixel e com transição suave.
 */
async function mascaraDeEscadinha(rgba, largura, altura) {
    const colunas = Math.ceil(largura / BLOCO);
    const linhas = Math.ceil(altura / BLOCO);
    const blocos = new Uint8Array(colunas * linhas);

    for (let by = 0; by < linhas; by++) {
        for (let bx = 0; bx < colunas; bx++) {
            let bordas = 0;
            let suaves = 0;
            const yMax = Math.min(altura, (by + 1) * BLOCO);
            const xMax = Math.min(largura, (bx + 1) * BLOCO) - 1;
            for (let y = by * BLOCO; y < yMax; y++) {
                for (let x = bx * BLOCO; x < xMax; x++) {
                    const i = (y * largura + x) * 4;
                    let d = 0;
                    for (let c = 0; c < 4; c++) d += Math.abs(rgba[i + c] - rgba[i + 4 + c]);
                    if (d > 60) {
                        bordas++;
                    } else if (d > 8) {
                        // Meio-tom: sinal de borda que já tem antisserrilhado.
                        suaves++;
                    }
                }
            }
            // Escadinha: muitas bordas duras e poucos meios-tons. Logos com
            // antisserrilhado de verdade têm mais meios-tons que bordas duras.
            const escadinha = bordas >= 24 && suaves < bordas * 0.8;
            blocos[by * colunas + bx] = escadinha ? 255 : 0;
        }
    }

    return sharp(blocos, { raw: { width: colunas, height: linhas, channels: 1 } })
        .resize(largura, altura, { kernel: 'cubic' })
        .extractChannel(0)
        .raw()
        .toBuffer();
}
