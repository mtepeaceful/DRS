import {
  type CSSProperties,
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  type AcertoDoCarro,
  ANOS_DE_BASE,
  atributosComEvolucoes,
  baseLiberada,
  orcamentoComEvolucoes,
  PRECO_DE_OUTRA_BASE,
  BASES_GRATIS,
  type CarteiraDTO,
  cosmeticosQueFaltam,
  type DecalquesDTO,
  ESTILOS_DE_ACERTO,
  type EstiloDeAcerto,
  montagemDoEstilo,
  pecasQueFaltam,
} from '@drs/contracts';
import { Link, useBlocker, useLocation, useSearchParams } from 'react-router';
import { useConfirmar } from '../../shared/ui/Confirmar';
import { useIdioma, useLocale, useTextos, type Idioma } from '../../shared/i18n/idioma';
import botao from '../../shared/ui/botao.module.css';
import { SimboloDaEquipe } from '../equipes/SimboloDaEquipe';
import { FotoDoCarro } from '../garagem/FotoDoCarro';
import { preferePoucoMovimento, temWebgl } from '../garagem/suporte';
import { carroDaEquipe } from '../garagem/modelos';
import { adiantarEquipe, adiantarSeParar, adiantarVarios } from '../garagem/adiantar';
import {
  ATRIBUTOS,
  type Atributo,
  atributos,
  CATEGORIAS,
  deParametros,
  disponibilidade,
  EQUIPES,
  type EquipeDaGaragem,
  GRUPOS,
  type IdDoGrupo,
  type Ajustes,
  type IdDaCategoria,
  type Montagem,
  type Peca,
  montagemPadrao,
  montagemValida,
  notaGeral,
  paraParametros,
  pecaDaMontagem,
  volanteDaEquipe,
} from './catalogo';
import { ATRIBUTOS_EN, CATEGORIAS_EN, FABRICANTES_EN, PECAS_EN } from './catalogo.en';
import { CartaoDaPintura } from './CartaoDaPintura';
import { EscolhaDoVolante } from './EscolhaDoVolante';
import { MinhaGaragem } from './MinhaGaragem';
import { AcertoParaCorrida } from './AcertoParaCorrida';
import { cosmeticoNaTela } from '../oficina/cosmeticos';
import { GuardarCarro } from './GuardarCarro';
import { parametrosDoCarro, useMeusCarros } from './meus-carros';
import { PainelDoGodMode } from './PainelDoGodMode';
import { useGodMode } from '../conta/api';
import { ChaveDoGodMode } from '../conta/ChaveDoGodMode';
import { Montagem3D } from './Montagem3D';
import { ModoFoto } from './ModoFoto';
import type { Fundo, Garagem } from '../garagem/cena';
import { nomeDaPintura, outrasPinturas, pinturaDe } from './pintura-do-carro';
import { CompararPinturas } from './CompararPinturas';
import { EtiquetasDasPecas, ListaDasPecas } from './VistaExplodida';
import { LojaDaPeca } from './LojaDaPeca';
import { ProvaDaPeca, TestarNaPista } from './FichaDaPeca';
import { formatarCreditos, useCarteira, useLoja } from './loja';
import { SaldoDaGaragem } from './SaldoDaGaragem';
import { useMensagemDaConta } from '../conta/mensagens';
import { tintaPorId } from '../garagem/tintas';
import { tintaDoCarro } from '../garagem/sua-pintura';
import styles from './MontagemPage.module.css';

const CHAVE_SALVA = 'drs:montagem';
// A peça padrão de cada categoria não tem efeito provado (é a referência).
const CATEGORIAS_PADRAO = montagemPadrao();

const TEXTOS = {
  pt: {
    garagem: 'Garagem com peças',
    titulo: 'Monte o carro da equipe',
    resumo:
      'Escolha a base do carro e troque pintura, volante, aerodinâmica, mecânica, potência e acerto. Cada equipe só usa o que a tecnologia dela permite, e tudo cabe num teto de gastos. Peças, preços e níveis são fictícios.',
    equipe: 'Equipe',
    nivel: (nivel: number, proprio: boolean) =>
      `Nível ${nivel} · ${proprio ? 'motor próprio' : 'motor cliente'}`,
    carroMontado: 'Carro montado',
    descricao: (equipe: string, pecas: string) => `Carro da ${equipe} montado com ${pecas}.`,
    girar: (girando: boolean): string => (girando ? 'Parar de girar' : 'Girar sozinho'),
    telaCheia: 'Tela cheia',
    copiar: 'Copiar link da montagem',
    padrao: 'Voltar ao padrão',
    copiado: 'Link copiado. Quem abrir vê este mesmo carro.',
    naoCopiado: 'Não deu para copiar. O endereço desta página já é o link da montagem.',
    motor: (fabricante: string, proprio: boolean) =>
      `Motor ${fabricante}${proprio ? ', feito pela própria equipe.' : ', comprado de fornecedor.'}`,
    desempenho: 'Desempenho',
    teto: 'Teto de gastos',
    gasto: (gasto: number, teto: number) => `US$ ${gasto} de ${teto} mi`,
    sobram: (sobra: number) =>
      sobra < 0
        ? `Passa do teto em US$ ${-sobra} mi (god mode). Veja `
        : `Sobram US$ ${sobra} mi. Veja `,
    oQueETeto: 'o que é o teto de gastos',
    e: ' e ',
    cadaPeca: 'o que cada peça faz',
    nota: 'Nota geral',
    custo: (custo: number) => `US$ ${custo} mi`,
    comPintura: (nome: string, corrida: string) => `Pintura especial ${nome}, do ${corrida}.`,
    comVolante: (equipe: string) => `Volante da ${equipe}.`,
    verVolante: (perto: boolean): string => (perto ? 'Ver o carro inteiro' : 'Ver o volante'),
    partes: 'Partes do carro',
    abas: {
      base: 'Base',
      pintura: 'Pintura',
      aerodinamica: 'Aerodinâmica',
      mecanica: 'Mecânica',
      potencia: 'Potência',
      acerto: 'Acerto',
    },
    trocas: (quantas: number) => (quantas === 1 ? '1 troca' : `${quantas} trocas`),
    ano: 'Ano',
    outrosAnos: 'Carros de outros anos chegam depois, um modelo 3D de cada vez.',
    efeito: {
      reta: 'reta',
      curva: 'curvas',
      tracao: 'tração',
      frenagem: 'frenagem',
      energia: 'energia',
      confiabilidade: 'confiab.',
    },
    entenderVolante: 'Entender os botões',
    modoFoto: 'Modo foto',
    oficial: 'Pintura oficial',
    comparar: 'Comparar pinturas',
    comSuaPintura: 'Com a sua pintura.',
    explodir: (aberta: boolean): string => (aberta ? 'Montar o carro' : 'Vista explodida'),
    baseLiberada: 'Esta base é sua.',
    baseGratis: (equipe: string) =>
      `Guardar um carro da ${equipe} libera esta base de graça (${BASES_GRATIS} primeiras).`,
    liberarBase: (equipe: string, preco: string) => `Liberar a base da ${equipe} · ${preco}`,
    baseTravada: 'Para guardar ou correr com este carro, libere a base primeiro.',
    perguntaBase: (equipe: string) => `Liberar a base da ${equipe}?`,
    textoBase: (preco: string, depois: string) =>
      `Você gasta ${preco} e fica com ${depois}. Créditos gastos não voltam.`,
    simBase: (preco: string) => `Liberar por ${preco}`,
    perguntaPadrao: 'Voltar ao padrão?',
    textoPadrao: (equipe: string) =>
      `As peças trocadas, a pintura, o volante e os ajustes voltam aos de fábrica da ${equipe}. Os carros guardados nas vagas não mudam.`,
    simPadrao: 'Voltar ao padrão',
    atalhos: 'Acerto pronto',
    dicaDosAtalhos: 'Troca as peças de uma vez, dentro do teto. Dá para desfazer.',
    estilos: {
      nota: 'Melhor nota',
      equilibrado: 'Equilibrado',
      reta: 'Pista rápida',
      curvas: 'Pista travada',
      confiavel: 'À prova de quebra',
    } as Record<EstiloDeAcerto, string>,
    estiloAplicado: (nome: string, nota: number) => `Acerto "${nome}" aplicado: nota ${nota}.`,
    padraoAplicado: 'O carro voltou ao padrão.',
    desfazer: 'Desfazer',
    desfeito: 'Voltou ao carro de antes.',
    guardadoNa: (vaga: number) => `Guardado na vaga ${vaga}`,
    naoGuardado: 'Ainda não guardado',
    perguntaSair: 'Sair sem guardar?',
    textoSair:
      'Este carro continua aqui na garagem quando você voltar, mas não está em nenhuma vaga nem no seu perfil.',
    simSair: 'Sair sem guardar',
    naoSair: 'Continuar montando',
    verBloqueadas: (quantas: number) =>
      quantas === 1 ? 'Ver 1 peça bloqueada' : `Ver ${quantas} peças bloqueadas`,
    esconderBloqueadas: 'Esconder as bloqueadas',
    naNota: (diferenca: number) =>
      diferenca === 0 ? 'mesma nota' : `${diferenca > 0 ? '+' : ''}${diferenca} na nota`,
    previa: (valor: number) => `com a peça: ${valor}`,
  },
  en: {
    garagem: 'Garage with parts',
    titulo: 'Build the team’s car',
    resumo:
      'Pick the car’s base and swap the livery, steering wheel, aero, mechanical parts, power and setup. Each team can only use what its technology allows, and everything has to fit under a cost cap. Parts, prices and levels are fictional.',
    equipe: 'Team',
    nivel: (nivel: number, proprio: boolean) =>
      `Level ${nivel} · ${proprio ? 'works engine' : 'customer engine'}`,
    carroMontado: 'Built car',
    descricao: (equipe: string, pecas: string) => `${equipe} car built with ${pecas}.`,
    girar: (girando: boolean): string => (girando ? 'Stop spinning' : 'Spin on its own'),
    telaCheia: 'Full screen',
    copiar: 'Copy build link',
    padrao: 'Reset to standard',
    copiado: 'Link copied. Anyone who opens it sees this same car.',
    naoCopiado: 'Could not copy. The address of this page is already the build link.',
    motor: (fabricante: string, proprio: boolean) =>
      `${fabricante} engine${proprio ? ', built by the team itself.' : ', bought from a supplier.'}`,
    desempenho: 'Performance',
    teto: 'Cost cap',
    gasto: (gasto: number, teto: number) => `US$ ${gasto}M of ${teto}M`,
    sobram: (sobra: number) =>
      sobra < 0 ? `US$ ${-sobra}M over the cap (god mode). See ` : `US$ ${sobra}M left. See `,
    oQueETeto: 'what the cost cap is',
    e: ' and ',
    cadaPeca: 'what each part does',
    nota: 'Overall rating',
    custo: (custo: number) => `US$ ${custo}M`,
    comPintura: (nome: string, corrida: string) => `Special ${nome} livery from the ${corrida}.`,
    comVolante: (equipe: string) => `${equipe} steering wheel.`,
    verVolante: (perto: boolean): string => (perto ? 'See the whole car' : 'See the wheel'),
    partes: 'Car parts',
    abas: {
      base: 'Base',
      pintura: 'Livery',
      aerodinamica: 'Aero',
      mecanica: 'Mechanical',
      potencia: 'Power',
      acerto: 'Setup',
    },
    trocas: (quantas: number) => (quantas === 1 ? '1 change' : `${quantas} changes`),
    ano: 'Year',
    outrosAnos: 'Cars from other years come later, one 3D model at a time.',
    efeito: {
      reta: 'straight',
      curva: 'corners',
      tracao: 'traction',
      frenagem: 'braking',
      energia: 'energy',
      confiabilidade: 'reliab.',
    },
    entenderVolante: 'What the buttons do',
    modoFoto: 'Photo mode',
    oficial: 'Official livery',
    comparar: 'Compare liveries',
    comSuaPintura: 'With your own livery.',
    explodir: (aberta: boolean): string => (aberta ? 'Put the car together' : 'Exploded view'),
    baseLiberada: 'This base is yours.',
    baseGratis: (equipe: string) =>
      `Keeping a ${equipe} car unlocks this base for free (first ${BASES_GRATIS}).`,
    liberarBase: (equipe: string, preco: string) => `Unlock the ${equipe} base · ${preco}`,
    baseTravada: 'To keep or race this car, unlock the base first.',
    perguntaBase: (equipe: string) => `Unlock the ${equipe} base?`,
    textoBase: (preco: string, depois: string) =>
      `You spend ${preco} and keep ${depois}. Spent credits don’t come back.`,
    simBase: (preco: string) => `Unlock for ${preco}`,
    perguntaPadrao: 'Reset to standard?',
    textoPadrao: (equipe: string) =>
      `The swapped parts, livery, steering wheel and tweaks go back to the ${equipe} factory ones. Cars kept in your slots don’t change.`,
    simPadrao: 'Reset to standard',
    atalhos: 'Ready-made setup',
    dicaDosAtalhos: 'Swaps the parts in one go, under the cap. You can undo it.',
    estilos: {
      nota: 'Best rating',
      equilibrado: 'Balanced',
      reta: 'Fast track',
      curvas: 'Twisty track',
      confiavel: 'Bulletproof',
    } as Record<EstiloDeAcerto, string>,
    estiloAplicado: (nome: string, nota: number) => `"${nome}" setup applied: rating ${nota}.`,
    padraoAplicado: 'The car is back to standard.',
    desfazer: 'Undo',
    desfeito: 'Back to the car you had.',
    guardadoNa: (vaga: number) => `Kept in slot ${vaga}`,
    naoGuardado: 'Not kept yet',
    perguntaSair: 'Leave without keeping?',
    textoSair:
      'This car stays here in the garage when you come back, but it isn’t in any slot or on your profile.',
    simSair: 'Leave without keeping',
    naoSair: 'Keep building',
    verBloqueadas: (quantas: number) =>
      quantas === 1 ? 'See 1 locked part' : `See ${quantas} locked parts`,
    esconderBloqueadas: 'Hide locked parts',
    naNota: (diferenca: number) =>
      diferenca === 0 ? 'same rating' : `${diferenca > 0 ? '+' : ''}${diferenca} rating`,
    previa: (valor: number) => `with the part: ${valor}`,
  },
};

function nomeDaCategoria(id: IdDaCategoria, nome: string, idioma: Idioma) {
  return idioma === 'en' ? CATEGORIAS_EN[id] : nome;
}

function textoDaPeca(categoria: IdDaCategoria, peca: Peca, idioma: Idioma) {
  const traduzida = idioma === 'en' ? PECAS_EN[`${categoria}:${peca.id}`] : undefined;

  return traduzida ?? { nome: peca.nome, descricao: peca.descricao };
}

function fabricanteNo(idioma: Idioma, fabricante: string) {
  return idioma === 'en' ? (FABRICANTES_EN[fabricante] ?? fabricante) : fabricante;
}

function lerSalva(livre: boolean) {
  try {
    return deParametros(new URLSearchParams(localStorage.getItem(CHAVE_SALVA) ?? ''), livre);
  } catch {
    return null;
  }
}

function salvar(parametros: URLSearchParams) {
  try {
    localStorage.setItem(CHAVE_SALVA, parametros.toString());
  } catch {
    // Sem armazenamento (aba anônima, por exemplo): o link continua valendo.
  }
}

// O carro 3D aparece sempre que o navegador tem WebGL. Quem prefere menos
// movimento vê o mesmo carro, só que parado; a imagem de lado fica para
// navegadores sem 3D.
function modoInicial() {
  return temWebgl() ? ('3d' as const) : ('sem-3d' as const);
}

function sinal(valor: number) {
  return valor > 0 ? `+${valor}` : String(valor);
}

function vagaDoEstado(estado: unknown) {
  const vaga = (estado as { vaga?: unknown } | null)?.vaga;
  return typeof vaga === 'number' ? vaga : null;
}

/** Os parâmetros em ordem, para comparar dois carros pelo link. */
function chaveDe(parametros: URLSearchParams) {
  return [...parametros.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([chave, valor]) => `${chave}=${valor}`)
    .join('&');
}

/** Quanto tempo o "Desfazer" de um acerto fica na tela. */
const TEMPO_PARA_DESFAZER = 8000;

export function MontagemPage() {
  const [parametros, setParametros] = useSearchParams();
  const [modo] = useState(modoInicial);
  const [girando, setGirando] = useState(() => !preferePoucoMovimento());
  const [copiado, setCopiado] = useState<'sim' | 'erro' | null>(null);
  // O palco 3D, para o modo foto; e o fundo da foto enquanto ele está aberto.
  const [palco, setPalco] = useState<Garagem | null>(null);
  const [foto, setFoto] = useState<Fundo | null>(null);
  const [comparando, setComparando] = useState(false);
  const [explodida, setExplodida] = useState(false);

  useEffect(() => {
    palco?.explodir(explodida);
  }, [palco, explodida]);
  const idioma = useIdioma();
  const locale = useLocale();
  const t = useTextos(TEXTOS);
  // God mode ligado: qualquer peça, sem teto nem nível.
  const livre = useGodMode().ligado;
  const location = useLocation();
  const meus = useMeusCarros();
  const [janela, confirmar] = useConfirmar();
  // A vaga de onde a pessoa abriu o carro ("Abrir" na Minha garagem).
  const [vagaAberta, setVagaAberta] = useState<number | null>(() => vagaDoEstado(location.state));
  const [estadoVisto, setEstadoVisto] = useState<unknown>(location.state);
  if (location.state !== estadoVisto) {
    setEstadoVisto(location.state);
    const vaga = vagaDoEstado(location.state);
    if (vaga !== null) setVagaAberta(vaga);
  }
  const [avisoDeGuardar, setAvisoDeGuardar] = useState<{ texto: string; vez: number } | null>(null);
  const [avisoDoAcerto, setAvisoDoAcerto] = useState('');
  const [antes, setAntes] = useState<URLSearchParams | null>(null);
  const [previa, setPrevia] = useState<{ categoria: IdDaCategoria; peca: string } | null>(null);
  useEffect(() => {
    if (!antes) return;
    const relogio = window.setTimeout(() => setAntes(null), TEMPO_PARA_DESFAZER);
    return () => window.clearTimeout(relogio);
  }, [antes]);

  const textoDosParametros = parametros.toString();
  const {
    equipe,
    montagem,
    tinta,
    nomeDaPintura: nomeDado,
    volante,
    ajustes,
    acerto,
    decalques,
    capacete,
  } = useMemo(() => {
    const pedidos = new URLSearchParams(textoDosParametros);
    const base = deParametros(pedidos, livre) ??
      lerSalva(livre) ?? {
        equipe: EQUIPES[0] as EquipeDaGaragem,
        montagem: montagemPadrao(),
        tinta: null,
        nomeDaPintura: null,
        volante: null,
        ajustes: {},
        acerto: null,
        decalques: null,
        capacete: null,
      };
    // Da página do volante vem só ?volante=: ele entra no carro salvo.
    const soVolante = !pedidos.has('equipe') && pedidos.get('volante');
    return soVolante ? { ...base, volante: volanteDaEquipe(base.equipe, soVolante) } : base;
  }, [textoDosParametros, livre]);
  // A câmera vai ao cockpit quando a pessoa escolhe um volante.
  const [pertoDoVolante, setPertoDoVolante] = useState(() => parametros.has('volante'));

  const listaDeEquipes = useRef<HTMLDivElement>(null);
  // Quem chega da página do volante cai direto na aba da pintura e do volante.
  const [aba, setAba] = useState<IdDoGrupo>(() =>
    (location.state as { aba?: unknown } | null)?.aba === 'acerto'
      ? 'acerto'
      : parametros.has('volante')
        ? 'pintura'
        : 'base',
  );

  // Com a página parada, as versões leves de todas as equipes descem em
  // segundo plano (só com conexão boa): a troca de equipe fica instantânea.
  useEffect(() => {
    adiantarVarios(EQUIPES.map((item) => carroDaEquipe(item.id)));
  }, []);

  useEffect(() => {
    const lista = listaDeEquipes.current;
    const marcada = lista?.querySelector<HTMLElement>(`[value="${equipe.id}"]`)?.parentElement;

    if (lista && marcada && lista.scrollWidth > lista.clientWidth) {
      lista.scrollLeft = marcada.offsetLeft - 8;
    }
  }, [equipe.id, aba]);

  const carteira = useCarteira();
  const pintura = useMemo(
    () => pinturaDe(equipe, montagem, tinta, volante, decalques),
    [equipe, montagem, tinta, volante, decalques],
  );
  // A página toda ganha a cor de destaque da pintura especial.
  const acento = tintaDoCarro(tinta, pintura.modelo)?.acento;
  const inventario = carteira && !livre ? carteira.inventario : null;
  // Peças montadas que ainda não foram compradas: a conta recusa guardar o carro.
  const faltam = inventario
    ? pecasQueFaltam(montagem, inventario).map((chave) => {
        const [id, peca] = chave.split(':') as [IdDaCategoria, string];
        const daCategoria = CATEGORIAS.find((item) => item.id === id);
        const encontrada = daCategoria?.pecas.find((item) => item.id === peca);
        return daCategoria && encontrada
          ? `${textoDaPeca(id, encontrada, idioma).nome} (${nomeDaCategoria(id, daCategoria.nome, idioma).toLowerCase()})`
          : peca;
      })
    : [];
  // Pintura, brilho ou adesivo que ainda não saiu num baú.
  const faltaGanhar = livre
    ? []
    : cosmeticosQueFaltam(
        { pintura: tinta, decalques: decalques ?? undefined, capacete },
        carteira?.inventario.colecao,
      ).map((id) => cosmeticoNaTela(id, idioma).nome);
  // A 3ª base em diante custa créditos: sem ela liberada, a conta recusa guardar.
  const baseTravada =
    inventario && !baseLiberada(inventario, equipe.id)
      ? formatarCreditos(PRECO_DE_OUTRA_BASE, locale)
      : null;
  const valores = atributosComEvolucoes(
    atributos(equipe, montagem, livre, ajustes),
    montagem,
    inventario,
  );
  const referencia = atributos(equipe, montagemPadrao(), livre);
  const nota = notaGeral(valores);
  const diferencaDaNota = nota - notaGeral(referencia);
  const valoresCom = (categoria: IdDaCategoria, peca: string) =>
    atributosComEvolucoes(
      atributos(equipe, { ...montagem, [categoria]: peca }, livre, ajustes),
      { ...montagem, [categoria]: peca },
      inventario,
    );
  const valoresDaPrevia = previa ? valoresCom(previa.categoria, previa.peca) : null;
  const notaCom = (categoria: IdDaCategoria, peca: string) =>
    notaGeral(valoresCom(categoria, peca));

  // Já está guardado? O carro montado é igual a algum das vagas.
  const parametrosAtuais = paraParametros(
    equipe,
    montagem,
    tinta,
    volante,
    livre ? ajustes : {},
    acerto,
    decalques,
    capacete,
    nomeDado,
  );
  const chaveAtual = chaveDe(parametrosAtuais);
  const guardado = meus.vagas.findIndex(
    (carro) => carro !== null && chaveDe(parametrosDoCarro(carro)) === chaveAtual,
  );
  const guardadoNa = guardado === -1 ? null : guardado;
  const vagaDoCarro = vagaAberta !== null && meus.vagas[vagaAberta] ? vagaAberta : null;
  const mudado =
    tinta !== null ||
    volante !== null ||
    decalques !== null ||
    capacete !== null ||
    acerto !== null ||
    Object.keys(livre ? ajustes : {}).length > 0 ||
    chaveDe(paraParametros(equipe, montagem)) !== chaveDe(paraParametros(equipe, montagemPadrao()));

  // Sair da garagem com um carro montado e não guardado pergunta antes.
  const bloqueio = useBlocker(
    ({ currentLocation, nextLocation }) =>
      guardadoNa === null &&
      mudado &&
      currentLocation.pathname !== nextLocation.pathname &&
      // A tela de pintura e adesivos recebe o carro como está.
      nextLocation.pathname !== '/personalizar',
  );
  useEffect(() => {
    if (bloqueio.state !== 'blocked') return;
    void confirmar({
      titulo: t.perguntaSair,
      texto: <p>{t.textoSair}</p>,
      confirmar: t.simSair,
      cancelar: t.naoSair,
    }).then((sim) => (sim ? bloqueio.proceed() : bloqueio.reset()));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bloqueio.state]);
  const { teto, gasto, sobra } = orcamentoComEvolucoes(montagem, inventario);
  const padrao = montagemPadrao();

  function trocasNoGrupo(grupo: IdDoGrupo) {
    if (grupo === 'pintura') {
      return (
        (tinta ? 1 : 0) + (volante ? 1 : 0) + (decalques?.camadas.length ?? 0) + (capacete ? 1 : 0)
      );
    }
    return (GRUPOS.find((item) => item.id === grupo)?.categorias ?? []).filter(
      (id) => montagem[id] !== padrao[id],
    ).length;
  }

  function aplicar(
    novaEquipe: EquipeDaGaragem,
    novaMontagem: Montagem,
    novaTinta: string | null = novaEquipe.id === equipe.id ? tinta : null,
    novoVolante: string | null = volante,
    novosAjustes: Ajustes = ajustes,
    novoAcerto: AcertoDoCarro | null = acerto,
    novosDecalques: DecalquesDTO | null = novaEquipe.id === equipe.id ? decalques : null,
    novoCapacete: string | null = capacete,
  ) {
    const novos = paraParametros(
      novaEquipe,
      montagemValida(novaEquipe, novaMontagem, livre),
      novaTinta,
      novoVolante,
      livre ? novosAjustes : {},
      novoAcerto,
      novosDecalques,
      novoCapacete,
      novaTinta === tinta ? nomeDado : null,
    );
    if (novaEquipe.id !== equipe.id) {
      setComparando(false);
    }
    setParametros(novos, { replace: true, preventScrollReset: true });
    salvar(novos);
    setCopiado(null);
    setPrevia(null);
  }

  /** Troca o carro todo de uma vez e deixa desfazer por alguns segundos. */
  function trocarTudo(novaMontagem: Montagem, aviso: (nova: Montagem) => string, limpar = false) {
    setAntes(new URLSearchParams(parametrosAtuais));
    aplicar(
      equipe,
      novaMontagem,
      limpar ? null : tinta,
      limpar ? null : volante,
      limpar ? {} : ajustes,
      acerto,
      limpar ? null : decalques,
      limpar ? null : capacete,
    );
    setAvisoDoAcerto(aviso(novaMontagem));
  }

  async function voltarAoPadrao() {
    if (mudado) {
      const sim = await confirmar({
        titulo: t.perguntaPadrao,
        texto: <p>{t.textoPadrao(equipe.nome)}</p>,
        confirmar: t.simPadrao,
        perigo: true,
      });
      if (!sim) return;
    }
    trocarTudo(montagemPadrao(), () => t.padraoAplicado, true);
  }

  function aplicarEstilo(estilo: EstiloDeAcerto) {
    trocarTudo(montagemDoEstilo(equipe, estilo, livre), (nova) =>
      t.estiloAplicado(
        t.estilos[estilo],
        notaGeral(atributosComEvolucoes(atributos(equipe, nova, livre, ajustes), nova, inventario)),
      ),
    );
  }

  function desfazerTroca() {
    if (!antes) return;
    setParametros(antes, { replace: true, preventScrollReset: true });
    salvar(antes);
    setAntes(null);
    setAvisoDoAcerto(t.desfeito);
  }

  const sairDaFoto = useCallback(() => {
    setFoto(null);
    palco?.fundo('estudio');
    palco?.girar(girando);
  }, [palco, girando]);

  async function copiarLink() {
    const endereco = new URL(window.location.href);
    endereco.search = paraParametros(
      equipe,
      montagem,
      tinta,
      volante,
      ajustes,
      acerto,
      decalques,
      capacete,
      nomeDado,
    ).toString();

    try {
      await navigator.clipboard.writeText(endereco.href);
      setCopiado('sim');
    } catch {
      setCopiado('erro');
    }
  }

  const descricao = t.descricao(
    equipe.nome,
    CATEGORIAS.map(({ id }) =>
      textoDaPeca(id, pecaDaMontagem(montagem, id), idioma).nome.toLowerCase(),
    ).join(', '),
  );
  const especial = tintaPorId(tinta);
  const doVolante = EQUIPES.find((item) => item.id === volante);
  const descricaoCompleta = [
    descricao,
    especial && t.comPintura(especial.nome[idioma], especial.corrida[idioma]),
    !especial && nomeDaPintura(tinta, idioma) && t.comSuaPintura,
    doVolante && t.comVolante(doVolante.nome),
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <>
      <title>{`${t.garagem} · DRS`}</title>

      <header className={styles.topo}>
        <p className={styles.sobretitulo}>{t.garagem}</p>
        <h1 className={styles.titulo}>{t.titulo}</h1>
        <p className={styles.resumo}>{t.resumo}</p>
        <ChaveDoGodMode />
        <SaldoDaGaragem />
      </header>

      <div
        // A animação de entrada da página prende o palco em tela cheia dentro da grade.
        className={foto ? `${styles.layout} ${styles.semAnimacao}` : styles.layout}
        style={acento ? ({ '--acento-da-pintura': acento } as CSSProperties) : undefined}
      >
        <section className={styles.vitrine} aria-label={t.carroMontado}>
          {modo === '3d' ? (
            <Montagem3D
              pintura={pintura}
              girando={girando}
              descricao={descricaoCompleta}
              pertoDoVolante={pertoDoVolante}
              aoFicarParado={() => setGirando(false)}
              aoMontar={setPalco}
              telaCheia={foto}
            >
              {explodida && !foto && <EtiquetasDasPecas garagem={palco} aoEscolher={setAba} />}
            </Montagem3D>
          ) : (
            <FotoDoCarro modelo={pintura.modelo} />
          )}
          <div className={styles.barraDoCarro}>
            <p className={styles.notaCurta}>
              <span>{t.nota}</span>
              <strong>{nota}</strong>
              {diferencaDaNota !== 0 && (
                <span className={diferencaDaNota > 0 ? styles.ganho : styles.perda}>
                  {sinal(diferencaDaNota)}
                </span>
              )}
            </p>
            <p className={styles.estadoDoCarro}>
              <span>{t.gasto(gasto, teto)}</span>
              <span className={guardadoNa === null ? styles.naoGuardado : styles.guardado}>
                {guardadoNa === null ? t.naoGuardado : t.guardadoNa(guardadoNa + 1)}
              </span>
            </p>
            <GuardarCarro
              equipe={equipe}
              montagem={montagem}
              tinta={tinta}
              volante={volante}
              ajustes={ajustes}
              acerto={acerto}
              decalques={decalques}
              capacete={capacete}
              nomeDaPintura={nomeDado}
              faltaGanhar={faltaGanhar}
              godMode={livre}
              meus={meus}
              vagaAberta={vagaDoCarro}
              guardadoNa={guardadoNa}
              faltam={faltam}
              baseTravada={baseTravada}
              aoIrParaBase={() => setAba('base')}
              aoGuardar={(texto) =>
                setAvisoDeGuardar((anterior) => ({ texto, vez: (anterior?.vez ?? 0) + 1 }))
              }
            />
          </div>
          {explodida && modo === '3d' && <ListaDasPecas aoEscolher={setAba} />}
          {comparando && modo === '3d' && (
            <CompararPinturas
              equipe={equipe}
              tinta={tinta}
              garagem={palco}
              aoFechar={() => setComparando(false)}
            />
          )}
          {foto && (
            <ModoFoto
              garagem={palco}
              legenda={`DRS · ${equipe.nome} · ${nomeDaPintura(tinta, idioma, nomeDado) ?? t.oficial}`}
              fundo={foto}
              aoMudarFundo={setFoto}
              aoSair={sairDaFoto}
            />
          )}

          <div className={styles.controles}>
            {modo === '3d' && !pertoDoVolante && (
              <button
                type="button"
                className={botao.secundario}
                aria-pressed={girando}
                onClick={() => setGirando((ativo) => !ativo)}
              >
                {t.girar(girando)}
              </button>
            )}
            {modo === '3d' && (
              <button
                type="button"
                className={botao.secundario}
                aria-pressed={pertoDoVolante}
                onClick={() => setPertoDoVolante((perto) => !perto)}
              >
                {t.verVolante(pertoDoVolante)}
              </button>
            )}
            {modo === '3d' && document.fullscreenEnabled && (
              <button
                type="button"
                className={botao.secundario}
                disabled={!palco}
                onClick={() => palco?.telaCheia()}
              >
                {t.telaCheia}
              </button>
            )}
            {modo === '3d' && pertoDoVolante && (
              <Link className={botao.secundario} to={`/volante?equipe=${volante ?? equipe.id}`}>
                {t.entenderVolante}
              </Link>
            )}
            {modo === '3d' && (
              <button
                type="button"
                className={botao.secundario}
                aria-pressed={explodida}
                disabled={!palco}
                onClick={() => {
                  setPertoDoVolante(false);
                  if (!explodida) {
                    palco?.vista('tres-quartos');
                  }
                  setExplodida((aberta) => !aberta);
                }}
              >
                {t.explodir(explodida)}
              </button>
            )}
            {modo === '3d' && (
              <button
                type="button"
                className={botao.secundario}
                aria-pressed={comparando}
                disabled={!palco || outrasPinturas(equipe, tinta).length === 0}
                onClick={() => {
                  setPertoDoVolante(false);
                  setComparando((ativo) => !ativo);
                }}
              >
                {t.comparar}
              </button>
            )}
            {modo === '3d' && (
              <button
                type="button"
                className={botao.secundario}
                disabled={!palco}
                onClick={() => {
                  setPertoDoVolante(false);
                  setFoto('estudio');
                }}
              >
                {t.modoFoto}
              </button>
            )}
            <button type="button" className={botao.primario} onClick={() => void copiarLink()}>
              {t.copiar}
            </button>
            <button
              type="button"
              className={botao.secundario}
              aria-haspopup={mudado ? 'dialog' : undefined}
              onClick={() => void voltarAoPadrao()}
            >
              {t.padrao}
            </button>
          </div>
          <p className={styles.dica} role="status">
            {copiado === 'sim' && t.copiado}
            {copiado === 'erro' && t.naoCopiado}
          </p>

          <p className={styles.motor}>
            {t.motor(fabricanteNo(idioma, equipe.motor.fabricante), equipe.motor.proprio)}
          </p>

          <dl className={styles.atributos} aria-label={t.desempenho}>
            {ATRIBUTOS.map(({ id, nome }) => {
              const diferenca = valores[id] - referencia[id];
              const comPeca = valoresDaPrevia?.[id];
              const mudaNaPrevia = comPeca !== undefined && comPeca !== valores[id];

              return (
                <div key={id} className={styles.atributo}>
                  <dt>{idioma === 'en' ? ATRIBUTOS_EN[id] : nome}</dt>
                  <dd>
                    <span className={styles.barra} aria-hidden="true">
                      {mudaNaPrevia && (
                        <span
                          className={comPeca > valores[id] ? styles.previaSobe : styles.previaDesce}
                          style={{ width: `${Math.max(comPeca, valores[id])}%` }}
                        />
                      )}
                      <span style={{ width: `${Math.min(valores[id], comPeca ?? 100)}%` }} />
                    </span>
                    <span className={styles.valor}>
                      {mudaNaPrevia && (
                        <span className={styles.valorDaPrevia}>
                          {t.previa(comPeca)}
                          {' · '}
                        </span>
                      )}
                      {valores[id]}
                      {diferenca !== 0 && (
                        <span className={diferenca > 0 ? styles.ganho : styles.perda}>
                          {' '}
                          {sinal(diferenca)}
                        </span>
                      )}
                    </span>
                  </dd>
                </div>
              );
            })}
            <div className={styles.atributo}>
              <dt>{t.teto}</dt>
              <dd>
                <span className={styles.barra} aria-hidden="true">
                  <span
                    className={styles.gasto}
                    style={{ width: `${Math.min(100, (gasto / teto) * 100)}%` }}
                  />
                </span>
                <span className={styles.valor}>{t.gasto(gasto, teto)}</span>
              </dd>
            </div>
          </dl>
          <p className={styles.dica}>
            {t.sobram(sobra)}
            <Link to="/glossario#teto-de-gastos" className={styles.saibaMais}>
              {t.oQueETeto}
            </Link>
            {t.e}
            <Link to="/carro" className={styles.saibaMais}>
              {t.cadaPeca}
            </Link>
            .
          </p>
          <TestarNaPista
            equipe={equipe}
            montagem={montagem}
            atributos={valores}
            acerto={acerto}
            guardado={
              vagaDoCarro !== null && meus.vagas[vagaDoCarro]
                ? { vaga: vagaDoCarro, carro: meus.vagas[vagaDoCarro] }
                : null
            }
            inventario={inventario}
          />
        </section>

        <div className={styles.pecas}>
          {livre && (
            <PainelDoGodMode
              equipe={equipe}
              montagem={montagem}
              ajustes={ajustes}
              aoAplicar={(novaEquipe, novaMontagem, novosAjustes) =>
                aplicar(
                  novaEquipe,
                  novaMontagem,
                  novaEquipe.id === equipe.id ? tinta : null,
                  volante,
                  novosAjustes,
                )
              }
            />
          )}
          <fieldset className={styles.faixaDeEquipes}>
            <legend className={styles.legenda}>{t.equipe}</legend>
            <div ref={listaDeEquipes} className={styles.listaDeEquipes}>
              {EQUIPES.map((item) => (
                <label
                  key={item.id}
                  className={item.id === equipe.id ? styles.equipeAtiva : styles.equipe}
                  // O carro começa a descer quando a pessoa aponta para a equipe.
                  onPointerEnter={(evento) => {
                    const cancelar = adiantarSeParar(carroDaEquipe(item.id));
                    evento.currentTarget.addEventListener('pointerleave', cancelar, {
                      once: true,
                    });
                  }}
                  onTouchStart={() => adiantarEquipe(carroDaEquipe(item.id))}
                  onFocus={() => adiantarEquipe(carroDaEquipe(item.id))}
                >
                  <input
                    type="radio"
                    name="equipe"
                    value={item.id}
                    checked={item.id === equipe.id}
                    onChange={() => {
                      setPertoDoVolante(false);
                      aplicar(item, montagem);
                    }}
                    className="apenas-leitor"
                  />
                  <SimboloDaEquipe
                    nome={item.nome}
                    cor={item.cor}
                    corSecundaria={item.corSecundaria}
                  />
                  <span>
                    <span className={styles.nomeDaEquipe}>{item.nome}</span>
                    <span className={styles.nivel}>
                      {t.nivel(item.tecnologia, item.motor.proprio)}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset className={styles.acertoPronto}>
            <legend className={styles.legenda}>{t.atalhos}</legend>
            <p className={styles.descricao}>{t.dicaDosAtalhos}</p>
            <div className={styles.botoesDosAtalhos}>
              {ESTILOS_DE_ACERTO.map((estilo) => (
                <button
                  key={estilo}
                  type="button"
                  className={styles.botaoDeAcerto}
                  onClick={() => aplicarEstilo(estilo)}
                >
                  {t.estilos[estilo]}
                </button>
              ))}
            </div>
            <div className={styles.avisoDoAcerto}>
              <p className={styles.dica} role="status">
                {avisoDoAcerto}
              </p>
              {antes && (
                <button type="button" className={botao.secundario} onClick={desfazerTroca}>
                  {t.desfazer}
                </button>
              )}
            </div>
          </fieldset>
          <div
            className={styles.abas}
            role="tablist"
            aria-label={t.partes}
            onKeyDown={(evento) => {
              const ordem = GRUPOS.map((grupo) => grupo.id);
              const agora = ordem.indexOf(aba);
              const proxima =
                evento.key === 'ArrowRight' || evento.key === 'ArrowDown'
                  ? (agora + 1) % ordem.length
                  : evento.key === 'ArrowLeft' || evento.key === 'ArrowUp'
                    ? (agora - 1 + ordem.length) % ordem.length
                    : evento.key === 'Home'
                      ? 0
                      : evento.key === 'End'
                        ? ordem.length - 1
                        : null;
              const id = proxima === null ? undefined : ordem[proxima];
              if (!id) return;
              evento.preventDefault();
              setAba(id);
              document.getElementById(`aba-${id}`)?.focus();
            }}
          >
            {GRUPOS.map((grupo) => {
              const trocas = trocasNoGrupo(grupo.id);
              return (
                <button
                  key={grupo.id}
                  type="button"
                  role="tab"
                  id={`aba-${grupo.id}`}
                  aria-selected={aba === grupo.id}
                  aria-controls={`painel-${grupo.id}`}
                  tabIndex={aba === grupo.id ? 0 : -1}
                  className={aba === grupo.id ? styles.abaAtiva : styles.aba}
                  onClick={() => setAba(grupo.id)}
                >
                  {t.abas[grupo.id]}
                  {trocas > 0 && (
                    <>
                      <span className={styles.trocas} aria-hidden="true">
                        {trocas}
                      </span>
                      <span className="apenas-leitor"> {t.trocas(trocas)}</span>
                    </>
                  )}
                </button>
              );
            })}
          </div>
          <div
            role="tabpanel"
            id={`painel-${aba}`}
            tabIndex={0}
            aria-labelledby={`aba-${aba}`}
            className={styles.painel}
          >
            {aba === 'base' && (
              <>
                <fieldset className={styles.categoria}>
                  <legend className={styles.legenda}>{t.ano}</legend>
                  <div className={styles.anos}>
                    {ANOS_DE_BASE.map((ano) => (
                      <label key={ano} className={styles.anoAtivo}>
                        <input type="radio" name="ano" value={ano} checked readOnly />
                        {ano}
                      </label>
                    ))}
                  </div>
                  <p className={styles.descricao}>{t.outrosAnos}</p>
                </fieldset>
                {carteira && !carteira.godMode && (
                  <BaseDaEquipe equipe={equipe} carteira={carteira} />
                )}
              </>
            )}
            {aba === 'pintura' && (
              <>
                <CartaoDaPintura
                  nome={nomeDaPintura(tinta, idioma, nomeDado) ?? t.oficial}
                  adesivos={decalques?.camadas.length ?? 0}
                  para={`/personalizar?${parametrosAtuais.toString()}`}
                  vaga={vagaDoCarro ?? guardadoNa}
                />
                <EscolhaDoVolante
                  equipe={equipe}
                  volante={volante}
                  equipes={EQUIPES}
                  aoEscolher={(novo) => {
                    setPertoDoVolante(true);
                    aplicar(equipe, montagem, tinta, novo);
                  }}
                />
              </>
            )}
            {aba === 'acerto' && (
              <AcertoParaCorrida
                acerto={acerto}
                aoMudar={(novo) => aplicar(equipe, montagem, tinta, volante, ajustes, novo)}
              />
            )}
            {GRUPOS.find((grupo) => grupo.id === aba)?.categorias.map((id) => (
              <Categoria
                key={id}
                id={id}
                equipe={equipe}
                montagem={montagem}
                livre={livre}
                carteira={carteira}
                nota={nota}
                notaCom={(peca) => notaCom(id, peca)}
                aoPrever={(peca) => setPrevia(peca ? { categoria: id, peca } : null)}
                aoEscolher={(peca) => aplicar(equipe, { ...montagem, [id]: peca })}
              />
            ))}
          </div>
        </div>
      </div>

      <MinhaGaragem meus={meus} vagaAberta={vagaDoCarro} aviso={avisoDeGuardar} />
      {janela}
    </>
  );
}

interface PropsDaCategoria {
  id: IdDaCategoria;
  equipe: EquipeDaGaragem;
  montagem: Montagem;
  /** God mode: nenhuma peça fica travada. */
  livre: boolean;
  /** Os créditos e as peças de quem entrou (null sem conta). */
  carteira: CarteiraDTO | null;
  /** A nota do carro agora e a nota com cada peça, para o "+2 na nota". */
  nota: number;
  notaCom: (peca: string) => number;
  /** A peça sob o mouse ou o foco, para a prévia nas barras (null ao sair). */
  aoPrever: (peca: string | null) => void;
  aoEscolher: (peca: string) => void;
}

function Categoria({
  id,
  equipe,
  montagem,
  livre,
  carteira,
  nota,
  notaCom,
  aoPrever,
  aoEscolher,
}: PropsDaCategoria) {
  const { nome, pecas } = CATEGORIAS.find((item) => item.id === id) ?? { nome: id, pecas: [] };
  const idioma = useIdioma();
  const t = useTextos(TEXTOS);
  const [verBloqueadas, setVerBloqueadas] = useState(false);
  const situacoes = pecas.map((peca) =>
    montagem[id] === peca.id || livre
      ? ({ liberada: true } as const)
      : disponibilidade(equipe, montagem, id, peca, idioma),
  );
  const bloqueadas = situacoes.filter((situacao) => !situacao.liberada).length;

  return (
    <fieldset className={styles.categoria}>
      <legend className={styles.legenda}>{nomeDaCategoria(id, nome, idioma)}</legend>
      {pecas.map((peca, indice) => {
        const escolhida = montagem[id] === peca.id;
        const situacao = situacoes[indice] ?? ({ liberada: true } as const);
        if (!situacao.liberada && !verBloqueadas) {
          return null;
        }
        const texto = textoDaPeca(id, peca, idioma);
        const idDoMotivo = `motivo-${id}-${peca.id}`;
        const idDoEfeito = `efeito-${id}-${peca.id}`;
        const preco = peca.custo > 0 ? t.custo(peca.custo) : null;
        const efeitos = Object.entries(peca.efeito) as [Atributo, number][];
        const naNota = escolhida ? 0 : notaCom(peca.id) - nota;

        return (
          <Fragment key={peca.id}>
            <label
              className={
                escolhida ? styles.pecaAtiva : situacao.liberada ? styles.peca : styles.pecaTravada
              }
              onPointerEnter={() => situacao.liberada && !escolhida && aoPrever(peca.id)}
              onPointerLeave={() => aoPrever(null)}
            >
              <input
                type="radio"
                name={id}
                value={peca.id}
                checked={escolhida}
                disabled={!situacao.liberada}
                aria-describedby={
                  [situacao.liberada ? null : idDoMotivo, escolhida ? null : idDoEfeito]
                    .filter(Boolean)
                    .join(' ') || undefined
                }
                onFocus={() => situacao.liberada && !escolhida && aoPrever(peca.id)}
                onBlur={() => aoPrever(null)}
                onChange={() => aoEscolher(peca.id)}
              />
              <span className={styles.textoDaPeca}>
                <span className={styles.nomeDaPeca}>
                  {!situacao.liberada && <span aria-hidden="true">🔒 </span>}
                  {texto.nome}
                  {preco && <span className={styles.preco}> · {preco}</span>}
                  {!escolhida && situacao.liberada && (
                    <span
                      id={idDoEfeito}
                      className={
                        naNota > 0
                          ? styles.naNotaSobe
                          : naNota < 0
                            ? styles.naNotaDesce
                            : styles.naNotaIgual
                      }
                    >
                      {t.naNota(naNota)}
                    </span>
                  )}
                </span>
                <span className={styles.descricao}>{texto.descricao}</span>
                {efeitos.length > 0 && (
                  <span className={styles.efeitos}>
                    {efeitos.map(([atributo, valor]) => (
                      <span
                        key={atributo}
                        className={valor > 0 ? styles.efeitoBom : styles.efeitoRuim}
                      >
                        {sinal(valor)} {t.efeito[atributo]}
                      </span>
                    ))}
                  </span>
                )}
                {peca.id !== CATEGORIAS_PADRAO[id] && <ProvaDaPeca categoria={id} peca={peca.id} />}
                {!situacao.liberada && (
                  <span id={idDoMotivo} className={styles.motivo}>
                    {situacao.motivo}
                  </span>
                )}
              </span>
            </label>
            {!livre && (
              <LojaDaPeca categoria={id} peca={peca} nome={texto.nome} carteira={carteira} />
            )}
          </Fragment>
        );
      })}
      {bloqueadas > 0 && (
        <button
          type="button"
          className={styles.verBloqueadas}
          aria-expanded={verBloqueadas}
          onClick={() => setVerBloqueadas((ver) => !ver)}
        >
          {verBloqueadas ? t.esconderBloqueadas : t.verBloqueadas(bloqueadas)}
        </button>
      )}
    </fieldset>
  );
}

/** Se a base da equipe já é da pessoa e, se não, o botão de liberar. */
function BaseDaEquipe({ equipe, carteira }: { equipe: EquipeDaGaragem; carteira: CarteiraDTO }) {
  const t = useTextos(TEXTOS);
  const locale = useLocale();
  const { base } = useLoja();
  const mensagem = useMensagemDaConta();
  const [janela, confirmar] = useConfirmar();
  const { bases } = carteira.inventario;
  const preco = formatarCreditos(PRECO_DE_OUTRA_BASE, locale);

  if (bases.includes(equipe.id)) {
    return <p className={styles.descricao}>{t.baseLiberada}</p>;
  }

  if (baseLiberada(carteira.inventario, equipe.id)) {
    return <p className={styles.descricao}>{t.baseGratis(equipe.nome)}</p>;
  }

  return (
    <div className={styles.loja}>
      <span>{t.baseTravada}</span>
      <button
        type="button"
        className={styles.botaoDaLoja}
        disabled={base.isPending || carteira.creditos < PRECO_DE_OUTRA_BASE}
        aria-haspopup="dialog"
        onClick={() =>
          void confirmar({
            titulo: t.perguntaBase(equipe.nome),
            texto: (
              <p>
                {t.textoBase(
                  preco,
                  formatarCreditos(carteira.creditos - PRECO_DE_OUTRA_BASE, locale),
                )}
              </p>
            ),
            confirmar: t.simBase(preco),
          }).then((sim) => sim && base.mutate(equipe.id))
        }
      >
        {t.liberarBase(equipe.nome, preco)}
      </button>
      {janela}
      {base.isError && (
        <span className={styles.motivo} role="alert">
          {mensagem(base.error)}
        </span>
      )}
    </div>
  );
}
