import { carroMontadoSchema, nomeDaPinturaLimpo, suaPinturaParaTexto } from '@drs/contracts';
import { describe, expect, it } from 'vitest';
import {
  carroDaEquipe,
  MODELOS_ESPECIAIS,
  type ModeloDoSite,
} from '../src/features/garagem/modelos';
import {
  suaPinturaInicial,
  tintaDaSuaPintura,
  tintaDoCarro,
} from '../src/features/garagem/sua-pintura';
import {
  deParametros,
  EQUIPES,
  montagemPadrao,
  paraParametros,
} from '../src/features/montagem/catalogo';
import {
  carroDaMontagem,
  montagemDoCarro,
  parametrosDoCarro,
} from '../src/features/montagem/meus-carros';
import { nomeDaPintura, pinturaDe } from '../src/features/montagem/pintura-do-carro';
import { comOVisual } from '../src/features/personalizar/carro-da-vez';
import { comecarEdicao, editarVisual } from '../src/features/personalizar/edicao';

const CODIGO = suaPinturaParaTexto({
  principal: '#ff8000',
  secundaria: '#111114',
  detalhes: '#f2f2f2',
  logos: '#ffffff',
  acabamento: 'metalico',
  desenho: 'listras',
  corDoDesenho: '#ffffff',
});

describe('Sua pintura no carro', () => {
  it('pinta os 11 carros, cada um com as cores certas da textura dele', () => {
    for (const equipe of EQUIPES) {
      const modelo = carroDaEquipe(equipe.id);
      const tinta = tintaDaSuaPintura(CODIGO, modelo);

      expect(tinta, equipe.id).toBeDefined();
      expect(tinta?.id).toBe(`${CODIGO}@${modelo}`);
      expect(tinta?.cores.length).toBeLessThanOrEqual(6);
      expect((tinta?.cores.length ?? 0) + (tinta?.cinzas ? 1 : 0)).toBeGreaterThan(0);
      expect(tinta?.acabamento).toBe('metalico');
      expect(tinta?.logos).toBe('#ffffff');
      expect(tinta?.desenho?.length).toBeGreaterThan(0);
    }
  });

  it('código quebrado não pinta nada, e a especial serve em outro carro', () => {
    expect(tintaDoCarro('sua.quebrada', 'r26')).toBeUndefined();
    expect(tintaDoCarro('audi-sao-paulo-2026', 'mcl40')?.lisa).toBe('#173a2c');
    expect(tintaDoCarro('audi-sao-paulo-2026', 'r26')?.id).toBe('audi-sao-paulo-2026');
  });

  it('vai e volta pelo link da garagem em qualquer equipe', () => {
    const equipe = EQUIPES[3];
    if (!equipe) throw new Error('sem equipe');
    const lido = deParametros(paraParametros(equipe, montagemPadrao(), CODIGO));
    expect(lido?.tinta).toBe(CODIGO);
    const comCapacete = paraParametros(
      equipe,
      montagemPadrao(),
      null,
      null,
      {},
      null,
      null,
      'galaxia',
    );
    expect(deParametros(comCapacete)?.capacete).toBe('galaxia');
    comCapacete.set('capacete', 'nao-existe');
    expect(deParametros(comCapacete)?.capacete).toBeNull();
    expect(
      deParametros(new URLSearchParams({ equipe: equipe.id, pintura: 'sua.quebrada' }))?.tinta,
    ).toBeNull();
  });

  it('o editor começa nas cores da equipe', () => {
    expect(suaPinturaInicial('#ff8000', '#111114')).toMatchObject({
      principal: '#ff8000',
      secundaria: '#111114',
      desenho: null,
    });
  });
});

describe('a pintura se adapta à base', () => {
  it('nenhum carro de coleção vira um bloco de uma cor só', () => {
    const tinta = tintaDaSuaPintura(CODIGO, 'rb19');
    expect(tinta?.lisa).toBeUndefined();
    expect(tinta?.tons?.para).toEqual(['#ff8000', '#111114', '#f2f2f2']);
    // O assoalho e a suspensão dele vêm na mesma textura da pintura.
    expect(tinta?.guardaEscuro).toBe(true);
  });

  it('todo carro do site sabe onde vai a cor principal', () => {
    const modelos = [
      ...EQUIPES.map(({ id }) => carroDaEquipe(id)),
      ...Object.keys(MODELOS_ESPECIAIS),
    ] as ModeloDoSite[];
    for (const modelo of modelos) {
      const tinta = tintaDaSuaPintura(CODIGO, modelo);
      const usa: boolean =
        tinta?.tons?.para[0] === '#ff8000' ||
        tinta?.cores.some(([, para]) => para === '#ff8000') ||
        Boolean(tinta?.cinzas?.includes('#ff8000'));
      expect(usa, modelo).toBe(true);
    }
  });

  it('o carbono à vista na carenagem entra na pintura', () => {
    expect(tintaDaSuaPintura(CODIGO, 'mcl40')?.carbono).toBe('#f2f2f2');
    expect(tintaDaSuaPintura(CODIGO, 'mac26')?.carbono).toBe('#ff8000');
    expect(tintaDoCarro('tributo-senna', 'mcl40')?.carbono).toBe('#f4f4f2');
    // Fora do carro dela, a pintura também se ajusta às medidas do outro.
    expect(tintaDoCarro('tributo-senna', 'fw16')?.adaptada).toBe(true);
    expect(tintaDoCarro('tributo-senna', 'mcl40')?.adaptada).toBeUndefined();
  });
});

describe('o nome da pintura', () => {
  const equipe = EQUIPES[0];
  if (!equipe) throw new Error('sem equipe');
  const carro = carroDaMontagem('Foguete', equipe, montagemPadrao(), CODIGO, null);
  const nomeada = (nome: string | null) =>
    editarVisual(comecarEdicao({ pintura: CODIGO }), { tipo: 'nomear', nome }).agora;

  it('é criado, salvo, lido de volta e mudado', () => {
    const salvo = comOVisual(carro, nomeada('  Onça   Pintada '), false);
    expect(salvo.nomeDaPintura).toBe('Onça Pintada');
    // Como a conta e o navegador guardam.
    const guardado = carroMontadoSchema.parse(JSON.parse(JSON.stringify(salvo)));
    const lido = montagemDoCarro(guardado);
    expect(nomeDaPintura(lido?.tinta ?? null, 'pt', lido?.nomeDaPintura)).toBe('Onça Pintada');
    // O link da garagem leva o nome junto.
    expect(deParametros(parametrosDoCarro(guardado))?.nomeDaPintura).toBe('Onça Pintada');
    expect(comOVisual(guardado, nomeada('Trovão'), false).nomeDaPintura).toBe('Trovão');
    expect(comOVisual(guardado, nomeada(null), false).nomeDaPintura).toBeUndefined();
  });

  it('sem nome, e nos carros já salvos, continua "Sua pintura"', () => {
    expect(carroMontadoSchema.parse(carro).nomeDaPintura).toBeUndefined();
    expect(nomeDaPintura(CODIGO, 'pt', null)).toBe('Sua pintura');
    expect(nomeDaPintura(CODIGO, 'en')).toBe('Your livery');
  });

  it('não vai para uma pintura pronta, e o servidor recusa nome malfeito', () => {
    const pronta = { ...nomeada('Onça'), pintura: 'audi-sao-paulo-2026' };
    expect(comOVisual(carro, pronta, false).nomeDaPintura).toBeUndefined();
    expect(nomeDaPinturaLimpo('a\u200bb\u202e'.padEnd(80, 'c'))).toHaveLength(24);
    expect(nomeDaPinturaLimpo(' \n ')).toBeNull();
    for (const nome of ['', ' x', 'x'.repeat(25), 'a\u202eb']) {
      expect(carroMontadoSchema.safeParse({ ...carro, nomeDaPintura: nome }).success).toBe(false);
    }
  });
});

describe('a faixa do pneu', () => {
  const equipe = EQUIPES[0];
  if (!equipe) throw new Error('sem equipe');
  const pneus = (carro: string | null, pneu?: 'macio' | 'duro') =>
    pinturaDe(equipe, montagemPadrao(), null, null, null, carro, null, null, pneu).visual?.pneus;

  it('no kart é a do pneu escolhido, e não a do médio', () => {
    expect(pneus('carro:kart-padrao')).toBeNull();
    expect(pneus('carro:kart-padrao', 'macio')).toBe('macio');
    expect(pneus(null)).toBe('medio');
    expect(pneus(null, 'duro')).toBe('duro');
  });
});
