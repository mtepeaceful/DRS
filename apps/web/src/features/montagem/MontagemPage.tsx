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
  ANOS_DE_BASE,
  atributosComEvolucoes,
  baseLiberada,
  orcamentoComEvolucoes,
  PRECO_DE_OUTRA_BASE,
  BASES_GRATIS,
  type CarteiraDTO,
} from '@drs/contracts';
import { Link, useSearchParams } from 'react-router';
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
import { EscolhaDaPintura } from './EscolhaDaPintura';
import { EscolhaDoVolante } from './EscolhaDoVolante';
import { MinhaGaragem } from './MinhaGaragem';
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
import { formatarCreditos, useCarteira, useLoja } from './loja';
import { SaldoDaGaragem } from './SaldoDaGaragem';
import { useMensagemDaConta } from '../conta/mensagens';
import { tintaPorId } from '../garagem/tintas';
import { tintaDoCarro } from '../garagem/sua-pintura';
import styles from './MontagemPage.module.css';

const CHAVE_SALVA = 'drs:montagem';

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
  const t = useTextos(TEXTOS);
  // God mode ligado: qualquer peça, sem teto nem nível.
  const livre = useGodMode().ligado;

  const textoDosParametros = parametros.toString();
  const { equipe, montagem, tinta, volante, ajustes } = useMemo(() => {
    const pedidos = new URLSearchParams(textoDosParametros);
    const base = deParametros(pedidos, livre) ??
      lerSalva(livre) ?? {
        equipe: EQUIPES[0] as EquipeDaGaragem,
        montagem: montagemPadrao(),
        tinta: null,
        volante: null,
        ajustes: {},
      };
    // Da página do volante vem só ?volante=: ele entra no carro salvo.
    const soVolante = !pedidos.has('equipe') && pedidos.get('volante');
    return soVolante ? { ...base, volante: volanteDaEquipe(base.equipe, soVolante) } : base;
  }, [textoDosParametros, livre]);
  // A câmera vai ao cockpit quando a pessoa escolhe um volante.
  const [pertoDoVolante, setPertoDoVolante] = useState(() => parametros.has('volante'));

  const listaDeEquipes = useRef<HTMLDivElement>(null);
  // Quem chega da página do volante cai direto na aba da pintura e do volante.
  const [aba, setAba] = useState<IdDoGrupo>(() => (parametros.has('volante') ? 'pintura' : 'base'));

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

  const pintura = useMemo(
    () => pinturaDe(equipe, montagem, tinta, volante),
    [equipe, montagem, tinta, volante],
  );
  // A página toda ganha a cor de destaque da pintura especial.
  const acento = tintaDoCarro(tinta, pintura.modelo)?.acento;
  const carteira = useCarteira();
  const inventario = carteira && !livre ? carteira.inventario : null;
  const valores = atributosComEvolucoes(
    atributos(equipe, montagem, livre, ajustes),
    montagem,
    inventario,
  );
  const referencia = atributos(equipe, montagemPadrao(), livre);
  const nota = notaGeral(valores);
  const diferencaDaNota = nota - notaGeral(referencia);
  const { teto, gasto, sobra } = orcamentoComEvolucoes(montagem, inventario);
  const padrao = montagemPadrao();

  function trocasNoGrupo(grupo: IdDoGrupo) {
    if (grupo === 'pintura') {
      return (tinta ? 1 : 0) + (volante ? 1 : 0);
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
  ) {
    const novos = paraParametros(
      novaEquipe,
      montagemValida(novaEquipe, novaMontagem, livre),
      novaTinta,
      novoVolante,
      livre ? novosAjustes : {},
    );
    if (novaEquipe.id !== equipe.id) {
      setComparando(false);
    }
    setParametros(novos, { replace: true, preventScrollReset: true });
    salvar(novos);
    setCopiado(null);
  }

  const sairDaFoto = useCallback(() => {
    setFoto(null);
    palco?.fundo('estudio');
    palco?.girar(girando);
  }, [palco, girando]);

  async function copiarLink() {
    const endereco = new URL(window.location.href);
    endereco.search = paraParametros(equipe, montagem, tinta, volante, ajustes).toString();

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
              legenda={`DRS · ${equipe.nome} · ${nomeDaPintura(tinta, idioma) ?? t.oficial}`}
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
              onClick={() => aplicar(equipe, montagemPadrao(), null, null)}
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
            <div className={styles.nota}>
              <dt>{t.nota}</dt>
              <dd>
                {nota}
                {diferencaDaNota !== 0 && (
                  <span className={diferencaDaNota > 0 ? styles.ganho : styles.perda}>
                    {' '}
                    {sinal(diferencaDaNota)}
                  </span>
                )}
              </dd>
            </div>
            {ATRIBUTOS.map(({ id, nome }) => {
              const diferenca = valores[id] - referencia[id];

              return (
                <div key={id} className={styles.atributo}>
                  <dt>{idioma === 'en' ? ATRIBUTOS_EN[id] : nome}</dt>
                  <dd>
                    <span className={styles.barra} aria-hidden="true">
                      <span style={{ width: `${valores[id]}%` }} />
                    </span>
                    <span className={styles.valor}>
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
          <MinhaGaragem
            equipe={equipe}
            montagem={montagem}
            tinta={tinta}
            volante={volante}
            ajustes={ajustes}
            godMode={livre}
          />
        </section>

        <div className={styles.pecas}>
          <div className={styles.abas} role="tablist" aria-label={t.partes}>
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
                <fieldset className={styles.equipes}>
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
                {carteira && !carteira.godMode && (
                  <BaseDaEquipe equipe={equipe} carteira={carteira} />
                )}
              </>
            )}
            {aba === 'pintura' && (
              <>
                <EscolhaDaPintura
                  equipe={equipe}
                  tinta={tinta}
                  equipes={EQUIPES}
                  aoEscolher={(novaEquipe, novaTinta) =>
                    aplicar(
                      novaEquipe,
                      novaEquipe.id === equipe.id ? montagem : montagemPadrao(),
                      novaTinta,
                    )
                  }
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
            {GRUPOS.find((grupo) => grupo.id === aba)?.categorias.map((id) => (
              <Categoria
                key={id}
                id={id}
                equipe={equipe}
                montagem={montagem}
                livre={livre}
                carteira={carteira}
                aoEscolher={(peca) => aplicar(equipe, { ...montagem, [id]: peca })}
              />
            ))}
          </div>
        </div>
      </div>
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
  aoEscolher: (peca: string) => void;
}

function Categoria({ id, equipe, montagem, livre, carteira, aoEscolher }: PropsDaCategoria) {
  const { nome, pecas } = CATEGORIAS.find((item) => item.id === id) ?? { nome: id, pecas: [] };
  const idioma = useIdioma();
  const t = useTextos(TEXTOS);

  return (
    <fieldset className={styles.categoria}>
      <legend className={styles.legenda}>{nomeDaCategoria(id, nome, idioma)}</legend>
      {pecas.map((peca) => {
        const escolhida = montagem[id] === peca.id;
        const situacao =
          escolhida || livre
            ? ({ liberada: true } as const)
            : disponibilidade(equipe, montagem, id, peca, idioma);
        const texto = textoDaPeca(id, peca, idioma);
        const idDoMotivo = `motivo-${id}-${peca.id}`;
        const preco = peca.custo > 0 ? t.custo(peca.custo) : null;
        const efeitos = Object.entries(peca.efeito) as [Atributo, number][];

        return (
          <Fragment key={peca.id}>
            <label
              className={
                escolhida ? styles.pecaAtiva : situacao.liberada ? styles.peca : styles.pecaTravada
              }
            >
              <input
                type="radio"
                name={id}
                value={peca.id}
                checked={escolhida}
                disabled={!situacao.liberada}
                aria-describedby={situacao.liberada ? undefined : idDoMotivo}
                onChange={() => aoEscolher(peca.id)}
              />
              <span className={styles.textoDaPeca}>
                <span className={styles.nomeDaPeca}>
                  {!situacao.liberada && <span aria-hidden="true">🔒 </span>}
                  {texto.nome}
                  {preco && <span className={styles.preco}> · {preco}</span>}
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
    </fieldset>
  );
}

/** Se a base da equipe já é da pessoa e, se não, o botão de liberar. */
function BaseDaEquipe({ equipe, carteira }: { equipe: EquipeDaGaragem; carteira: CarteiraDTO }) {
  const t = useTextos(TEXTOS);
  const locale = useLocale();
  const { base } = useLoja();
  const mensagem = useMensagemDaConta();
  const { bases } = carteira.inventario;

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
        onClick={() => base.mutate(equipe.id)}
      >
        {t.liberarBase(equipe.nome, formatarCreditos(PRECO_DE_OUTRA_BASE, locale))}
      </button>
      {base.isError && (
        <span className={styles.motivo} role="alert">
          {mensagem(base.error)}
        </span>
      )}
    </div>
  );
}
