// 1ª pessoa: a corrida do 2D vista de dentro do carro, em 3D (three.js).
// As partes da cena ficam em módulos próprios (contexto, céu, pista, cenário, carros, câmeras,
// efeitos); aqui fica a corrida: carros na pista, relógio, painel, Pit Pop e o laço.
/* eslint-disable @typescript-eslint/no-non-null-assertion -- tabelas numéricas da pista e das malhas: os índices são sempre válidos */
import { decalquesDeTexto } from '@drs/contracts';
import * as THREE from 'three';
import type { ModeloDoSite } from '../../garagem/modelos';
import './estilo.css';
// A ordem importa: cada parte monta a cena em cima da anterior.
import './contexto';
import './cena';
import './ceu';
import './texturas';
import './tracado3d';
import './chao';
import './muros';
import './arquibancadas';
import './predio-dos-boxes';
import './marcos';
import './paisagem';
import './sinalizacao';
import './pista-detalhes';
import './ambientacao';
import './assentar';
import './caminho';
import './carros';
import './cameras';
import './luz';
import './efeitos';
import './chuva';
import './corrida3d';
import './piloto';
import './classificacao3d';
import { VISUAL } from './controle-visual';
import { PERFIL_VISUAL } from './perfil-da-pista';
import { fotosChegaram } from './ativos3d';
import { quadroDaCorrida, type QuadroDaCorrida } from '../ao-vivo/quadro';
import { posicaoNoRelogio, tempoEm } from '../ao-vivo/relogio';
import { ANTES_DO_PIT_POP, CenaDoPitPop, DEPOIS_DO_PIT_POP } from '../ao-vivo/pitPop';
import { boxDaEquipe } from '../ao-vivo/box';
import { lugarDoBox } from '../ao-vivo/pit-lane';
import { type CameraDoBox, filmarParada, VOLTA_PARA_O_CARRO } from './pit/camera-do-box';
import {
  casarComACena,
  gingarOCarro,
  medirRodas,
  porNoMacaco,
  soltarDoMacaco,
} from './pit/carro-no-box';
import { criarGinga, gingar, PATINA } from './pit/ginga-do-carro';
import { EquipeNoBox3D } from './pit/equipe';
import { EQUIPE_ENTRA, EQUIPE_SUMIU } from './pit/tempo';
import type { ColegaNoBox } from './pit/tipos';
import { lugarNoMundo } from './pit/lugar';
import { fotoDoCarro, TEXTOS_DO_PIT_POP } from '../ao-vivo/pitPopNaTela';
import { type Adesivos, criarAdesivos } from '../../garagem/decalques';
import { modeloDoCarro } from '../../garagem/modelos';
import { veiculoDoModelo } from '../../garagem/veiculos-do-site';
import { paletaDaPintura } from '../../garagem/paleta';
import { pintarVeiculo } from '../../garagem/pintura-do-veiculo';
import { tintaDoCarro } from '../../garagem/sua-pintura';
import {
  CHUVA,
  COMPRIMENTO,
  DA_TELA,
  FOTO,
  MEDIR,
  NIVEL,
  NX,
  NZ,
  VOCE,
  alturaEm,
  circuito,
  hora,
  linhaEm,
  meiaEm,
  pista,
  q,
  ALTURA,
  CHAO,
  LINHA_LISA,
  M,
  MEIA,
  MEIA_EM,
  N,
  PASSO,
  PERFIL,
  PERFIL_ANTIGO,
  PONTE,
  X,
  Z,
  curvaLisa,
  kmhEm,
  INGLES,
} from './contexto';
import { cena, leve, renderer } from './cena';
import { FPS_ALVO, QUALIDADE } from './qualidade';
import { MODO_FOTO, salvarSePedido } from './modo-foto';
import { ehTeclaDo3D } from './ponte';
import { atualizarTeloes, empolgar } from './ambientacao';
import {
  LANE,
  ATE,
  BRITA,
  DOIS,
  LIVRE,
  MURO,
  RUA,
  TEM_MURO,
  ZEBRA,
  muroEm,
  pitDist,
  pitFora,
  pitSeparado,
} from './tracado3d';
import { noTunel } from './marcos';
import { noCaminho, LXs, LZs } from './caminho';
import { baixar, montarCarro, type Carro } from './carros';
import { contraEsterco, girarVolante, moverMaos } from './maos';
import { rolar } from './rodas';
import { inclinar, inclinarCarroceria } from './carroceria';
import { type Sensacao, sentir, tremida } from './sensacao';
import { abrirSimulacao } from '../simulacao/cliente/na-tela';
import type { CarroNaSimulacao } from '../simulacao/contrato/snapshot';
import { limitarGuinada } from '../simulacao/fisica/curva-fechada';
import { veiculoDaCorrida } from '../ao-vivo/veiculo2d';
import { animarCarro, pneusDoCarro, vestirCarro } from './efeitos-do-carro';
import { faiscaEm } from './faiscas-do-assoalho';
import { compressaoEm } from './raspadas';
import { POSES, camera, focoDaCamera, orbita, pedidosDoDrone } from './cameras';
import { espacoDoDrone, lenteDaBeira, lugarNaBeira } from './beira-da-pista';
import { mexerCabeca, novaCabeca } from './capacete';
import { trechoAoVivo, trechosDaCorrida } from './diretor';
import { criarDrone } from './drone';
import {
  REPLAY,
  cameraDoQuadro,
  fonteDoReplay,
  sairDoReplay,
  verDeNovo,
  verMelhores,
} from './replay';
import {
  ajustarQualidade,
  compilarTudo,
  compositor,
  degrau,
  escalaAgora,
  escalaAutomatica,
} from './efeitos';
import { soltarSpray } from './chuva';
import { CLIMA } from './clima';
import { LUZ_DO_BOX } from './luz';
import {
  CORES,
  DTO,
  EQUIPE,
  EQUIPES,
  MEU_MODELO,
  FIM_DAS_VOLTAS,
  GRAVAR,
  MODO,
  PARADAS,
  SESSAO,
  TOTAL,
  VOLTAS,
  acompanharVoltas,
  calmo,
  PIT_ATE,
  PIT_DE,
  mapa,
  noPitLane,
  ondeNoPit3D,
  planoDe,
  planoDoColega,
  SESSOES,
} from './corrida3d';
import { RPM_MAX, RPM_SOBE, marchaCerta, rpmDe, rpmDoKart } from './cambio';
import {
  atualizarEtiquetas,
  atualizarTorre,
  avisoDoClima,
  type InfoDoCarro,
} from './hud-transmissao';
import {
  DENTRO,
  LADO_DA_VAGA_3D,
  PILOTO,
  idx,
  ladoDoPiloto,
  ladoPeloMotor,
  ladosDoQuadro,
  limiteDoLado,
} from './piloto';
import { asaQuebradaEm, mostrarAsa } from './asa-quebrada';
import { riscar, soltarNuvem } from './rastros';
import { type Encenacao, encenar } from '../ao-vivo/deslize';
import { foraNoDeslize } from '../ao-vivo/lado-da-curva';
import type { ParadaNoPit } from '../ao-vivo/pit-lane';
import {
  DURACAO_Q,
  INICIO_Q,
  fracao,
  MELHOR_Q,
  RES,
  melhoresAte,
  naSessao,
  naVoltaRapida3D,
  type NaSessao,
} from './classificacao3d';
// ---------- os carros na cena ----------
interface Carro3D extends Carro {
  k: number;
  /** Força longitudinal do quadro (g): freada < 0. */
  gLong?: number;
  /** Já trocou para o modelo completo (perto da câmera). */
  completo?: boolean;
  /** O caminho (m) no quadro anterior e a velocidade de verdade nele (m/s). */
  sAlvoAntes?: number;
  vNoCaminho?: number;
  /** Velocidade de lado suavizada (só para o rumo do bico). */
  vlRumo?: number;
  /** Rumo filtrado (alfa-beta) e o giro dele (rad/s). */
  rumoF?: number;
  giroF?: number;
  /** Progresso suave (m) e velocidade (m/s): segue o quadro sem o degrau da troca de setor. */
  p3?: number;
  v3: number;
  modelo: string;
  alvoLado: number;
  noPit: boolean;
  kmh: number;
  sAnterior?: number;
  /** Metros que o carro tirou o pé para não encostar no da frente. */
  atraso?: number;
  atrasoAlvo?: number;
  va?: number;
  /** O erro de pilotagem de agora e o lado de fora dele (+1 = esquerda). */
  erro?: { cena: Encenacao; fora: 1 | -1 } | undefined;
  /** Onde está de lado, a partir do meio da pista (m), e a partir da linha ideal. */
  naPista?: number;
  desvio?: number;
  /** Quanto a hitbox ainda pode empurrar neste quadro (m). */
  folga?: number;
  folgaDeLado?: number;
  /** Em que ponto da onda da zebra o carro está (rad). */
  ondaDaZebra?: number;
  /** O quanto a zebra (ou a grama) sacode o carro, e de que lado: 0 = nada. */
  zebra?: number;
}
let eu: Carro3D;
const outros: Carro3D[] = [];
/** O seu e os outros, nesta ordem (montada quando os carros chegam). */
const todos: Carro3D[] = [];
/** O carro em que a câmera está: o seu, ou outro que você escolheu (aqui ou na tela da corrida). */
let focoK: number | null = null;
function carroEmFoco(): Carro3D {
  const k = REPLAY.trecho ? REPLAY.carro : DA_TELA?.foco ? DA_TELA.foco() : focoK;
  if (k === null || k === undefined || !eu || k === eu.k) return eu;
  return outros.find((c) => c.k === k) ?? eu;
}
/** O próximo (ou o anterior) na ordem da corrida, entre os carros que têm modelo. */
function focarProximo(passo: 1 | -1) {
  if (!eu) return;
  const posicao = (k: number) => ultimoQuadro?.carros[k]?.posicao ?? k;
  const lista = [eu, ...outros].sort((a, b) => posicao(a.k) - posicao(b.k));
  const agora = lista.indexOf(carroEmFoco());
  const proximo = lista[(agora + passo + lista.length) % lista.length]!;
  const k = proximo === eu ? null : proximo.k;
  if (DA_TELA?.focar) DA_TELA.focar(k);
  else focoK = k;
}
focoDaCamera.focarProximo = focarProximo;
const VER_ATRAS = 150;
const VER_FRENTE = QUALIDADE.verFrente;

/** Rumo do caminho (rad) com o carro num lado fixo: base para a curvatura que o piloto vê à frente. */
const rumoNo = (s: number, lado: number) => noCaminho(s, lado).rumo;
function curvaturaEm(s: number, lado: number, meia = 3) {
  let d = rumoNo(s + meia, lado) - rumoNo(s - meia, lado);
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d / (meia * 2);
}
const MOLAS_DO_CHASSI = ['deriva', 'rumoAnterior'] as const;
const MOLAS_DO_CAMINHO = ['lado', 'vl', 'atraso', 'atrasoAlvo', 'va', 'vNoCaminho'] as const;
/** Quanto da escorregada o piloto corrige na roda da frente. */
const CONTRA_NA_SAIDA = 0.8;
const EIXOS = 3.6; // entre-eixos de um F1 (m)

/**
 * Põe o carro no ponto do caminho: pneu no asfalto, subida e descida, rodas e volante.
 * O chassi aponta para onde o carro ANDA (caminho + troca de lado), com deriva na curva,
 * rolagem pela força lateral e mergulho na freada. O volante vem da curva que o piloto vê
 * logo à frente (não da diferença quadro a quadro, que tremia as rodas).
 */
function colocar(
  c: Carro3D,
  x: number,
  z: number,
  sPista: number,
  rumoDir: number | null,
  ds: number,
  dt: number,
  kmh = 0,
  emCurva = 0,
  sim: CarroNaSimulacao | null = null,
) {
  const y = alturaEm(sPista);
  const inclina = Math.atan2(alturaEm(sPista + 2) - alturaEm(sPista - 2), 4);
  c.raiz.position.set(x, c.altura + y, z);
  let rumo = rumoDir ?? c.rumoAnterior ?? 0;
  if (c.rumoAnterior !== undefined) {
    while (rumo - c.rumoAnterior > Math.PI) rumo -= Math.PI * 2;
    while (rumo - c.rumoAnterior < -Math.PI) rumo += Math.PI * 2;
  }
  c.rumoAnterior = rumo;
  // Filtro alfa-beta no rumo: tira o tremido de quadro a quadro (o caminho anda aos
  // degrauzinhos) sem atrasar o bico na curva (ele acompanha o giro constante).
  if (c.rumoF === undefined || dt <= 0 || Math.abs(rumo - c.rumoF) > 0.6) {
    c.rumoF = rumo;
    c.giroF = 0;
  } else {
    const previsto = c.rumoF + (c.giroF ?? 0) * dt;
    const erro = rumo - previsto;
    const antes = c.rumoF;
    c.rumoF = previsto + 0.3 * erro;
    c.giroF = (c.giroF ?? 0) + (0.05 * erro) / dt;
    // O bico não vira mais depressa que um carro de verdade (a 8x o tempo anda 8 vezes mais).
    if (sim && !c.noPit && dtCorrida > 0) {
      c.rumoF = limitarGuinada(antes, c.rumoF, dtCorrida);
      c.giroF = limitarGuinada(0, c.giroF, dtCorrida / dt);
    }
  }
  if (Number.isFinite(c.rumoF)) rumo = c.rumoF;
  else delete c.rumoF;
  const v = kmh / 3.6;
  // Força lateral (g) e longitudinal (g) do que o carro está fazendo agora.
  const gLat = (sim ? sim.aceleracaoLateral : v * v * emCurva) / 9.81;
  const gLong = sim
    ? sim.aceleracao / 9.81
    : c.kmhAntes === undefined || dt <= 0
      ? 0
      : (kmh - c.kmhAntes) / 3.6 / dt / 9.81;
  c.kmhAntes = kmh;
  if (dt > 0) c.gLong = (c.gLong ?? 0) + (gLong - (c.gLong ?? 0)) * Math.min(1, dt * 8);
  const k = Math.min(1, dt * 6);
  // Deriva: o bico aponta um pouco para dentro da curva (mais na chuva).
  const derivaAlvo = Math.max(-0.07, Math.min(0.07, gLat * (CHUVA ? 0.014 : 0.0065)));
  c.deriva = (c.deriva ?? 0) + (derivaAlvo - (c.deriva ?? 0)) * k;
  c.inclinacao = inclinar(
    c.inclinacao ?? { arfa: 0, rola: 0 },
    c.noPit ? 0 : (c.gLong ?? 0),
    c.noPit ? 0 : gLat,
    dt,
    dt > 0 ? dtCorrida / dt : 1,
  );
  for (const chave of MOLAS_DO_CHASSI) if (!Number.isFinite(c[chave] ?? 0)) c[chave] = 0;
  if (!Number.isFinite(rumo)) rumo = c.rumoAnterior ?? 0;
  c.raiz.rotation.order = 'YZX';
  // Na rodada o carro gira em volta de si, sem mudar para onde anda.
  const rodando = sim ? sim.giro : c.erro ? c.erro.cena.giro * c.erro.fora : 0;
  // Saída da curva fechada: a traseira escapa um pouco, o bico aponta mais para dentro.
  const escapa = sim && !c.noPit ? sim.slipAngle : 0;
  c.raiz.rotation.set(0, rumo + c.deriva + rodando + escapa, inclina);
  inclinarCarroceria(c, c.inclinacao);
  // Roda da frente: só a geometria da curva (a curvatura já vem média de um trecho). Sem o
  // contra-esterço da deriva, que fazia a roda ir e voltar; reta = roda reta.
  const geometria = Math.atan(EIXOS * emCurva);
  const alvo = Math.abs(geometria) < 0.006 ? 0 : Math.max(-0.38, Math.min(0.38, geometria));
  const suave = c.esterco + (alvo - c.esterco) * Math.min(1, dt * 4);
  const passo = 1.2 * dt; // velocidade máxima de giro da roda (rad/s), como uma caixa de direção
  c.esterco += Math.max(-passo, Math.min(passo, suave - c.esterco));
  // Rolamento: só um ângulo, guardado no carro; a pose de cada roda sai inteira dele (rodas.ts).
  const real = Math.abs(ds) / c.raioRoda;
  // O giro de verdade do pneu (distância ÷ raio) até ~0,9 rad por quadro (~70 km/h a 60
  // quadros). Acima disso a tela não consegue mostrar o giro real (a roda pareceria voltar,
  // o "efeito carroça"): o giro continua subindo devagar e o borrão do aro
  // (efeitos-do-carro.ts) mostra o resto, como numa câmera de TV. Antes, acima de ~35 km/h a
  // roda passava a girar MAIS devagar e ficava em ~1 volta por segundo a 300 km/h.
  const giraRoda = real <= 0.9 ? real : 0.9 + 0.5 * (1 - Math.exp(-(real - 0.9) / 1.5));
  c.angRoda = ((c.angRoda ?? 0) - giraRoda) % (Math.PI * 2);
  for (const r of c.rodas) rolar(r, c.angRoda);
  // Só quando a traseira escapa de verdade (erro na pista) o piloto vira para o outro lado.
  c.contra =
    (c.contra ?? 0) +
    (contraEsterco(rodando) - CONTRA_NA_SAIDA * escapa - (c.contra ?? 0)) * Math.min(1, dt * 9);
  for (const r of c.dianteiras) r.rotation.y = c.esterco + c.contra;
  girarVolante(c, { dt, kmh, gLat, gLong: c.gLong ?? 0, zebra: c.zebra ?? 0, calmo });
  c.sombra.position.set(x, y + 0.035, z);
  c.sombra.rotation.order = 'YZX';
  c.sombra.rotation.set(0, rumo + c.deriva + rodando + escapa, inclina);
}
// ---------- o relógio ----------
let relogio = 0;
let decorrido = 0;
let dtCorrida = 0;
const largadaDe = (k: number) => tempoEm(VOLTAS, k, 0) ?? 0;
function relogioInicial() {
  if (FOTO) return FOTO.relogio;
  if (q.get('box') === '1' && PARADAS[0]![0])
    return PARADAS[0]![0].entrada - Number(q.get('antes') ?? '2');
  const volta = Math.max(1, Math.min(TOTAL, Number(q.get('volta') ?? '2')));
  const inicio = tempoEm(VOLTAS, 0, volta - 1) ?? largadaDe(0);
  if (q.has('em')) {
    // Começa quando o seu carro chega nessa fração da volta (distância).
    const alvo = volta - 1 + Number(q.get('em'));
    let a = inicio - 5,
      b = inicio + circuito.tempoDaVolta * 1.6;
    for (let k = 0; k < 40; k += 1) {
      const m = (a + b) / 2;
      if (posicaoNoRelogio(VOLTAS, 0, m, circuito.tempoDaVolta, mapa).progresso < alvo) a = m;
      else b = m;
    }
    return a;
  }
  return inicio + Number(q.get('t') ?? '0') * circuito.tempoDaVolta;
}

// ---------- a simulação ----------
// Na tela da corrida é a mesma do 2D; na página própria, uma daqui. Gravando quadro a quadro o
// relógio não é o de verdade: aí vale o caminho sem ela.
const propria =
  DA_TELA || GRAVAR || MODO !== 'corrida'
    ? null
    : abrirSimulacao({
        circuito: DTO.circuito,
        tempoDaVolta: DTO.tempoDaVolta,
        pitCompleto: DTO.pitCompleto,
        equipes: EQUIPES,
        carros: DTO.carros.map((carro) => ({
          equipe: carro.equipe,
          veiculo: veiculoDaCorrida(carro).veiculo,
          modificadores: carro.modificadores,
        })),
      });
const simulacaoAgora = () => (DA_TELA ? (DA_TELA.simulacao?.() ?? null) : propria);
/**
 * O replay de um lance recente passa pela mesma física que ele teve ao vivo. O que já saiu da
 * memória (os melhores momentos) sai inteiro do motor da corrida: sem trocar no meio do trecho.
 */
let trechoVisto: (typeof REPLAY)['trecho'] = null;
let trechoNaFisica = false;
function replayNaFisica() {
  if (!REPLAY.ativo || !REPLAY.trecho) return true;
  if (REPLAY.trecho !== trechoVisto) {
    trechoVisto = REPLAY.trecho;
    trechoNaFisica = Boolean(simulacaoAgora()?.carroEm(VOCE, trechoVisto.de));
  }
  return trechoNaFisica;
}
let sensacao: Sensacao = { fov: 0, freada: 0 };
let overtakeNoFoco = false;
/** Os planos de parada que o minigame mudou, já contados à simulação. */
const planosAvisados = new Map<string, string>();
function avisarPlano(k: number, parada: ParadaNoPit, plano: ReturnType<typeof planoDe>) {
  const qual = `${k}/${parada.volta}`;
  const antes = planosAvisados.get(qual);
  const agora = `${plano.largou}/${plano.saida}`;
  if (antes === agora || (antes === undefined && plano === parada.plano)) return;
  planosAvisados.set(qual, agora);
  simulacaoAgora()?.mudarParada(k, parada.volta, plano);
}

// ---------- painel ----------
const el = (id: string) => document.getElementById(id)!;
// O painel só mexe na página quando o valor muda: escrever o mesmo texto de novo refaz o
// desenho dele, e são uns quinze campos por quadro.
const peca = new Map<string, { no: HTMLElement; texto?: string; some?: boolean }>();
function pecaDoPainel(id: string) {
  let p = peca.get(id);
  if (!p) peca.set(id, (p = { no: el(id) }));
  return p;
}
function escrever(id: string, texto: string) {
  const p = pecaDoPainel(id);
  if (p.texto === texto) return;
  p.texto = texto;
  p.no.textContent = texto;
}
function esconder(id: string, some: boolean) {
  const p = pecaDoPainel(id);
  if (p.some === some) return;
  p.some = some;
  p.no.hidden = some;
}
/** Uma variável do CSS (barra da bateria, luzes do giro), com três casas. */
function medida(id: string, nome: string, valor: number) {
  const p = pecaDoPainel(id);
  const texto = valor.toFixed(3);
  if (p.texto === texto) return;
  p.texto = texto;
  p.no.style.setProperty(nome, texto);
}
const NOME_DA_CAMERA = {
  livre: 'CÂMERA: LIVRE 360°',
  cima: 'DE CIMA',
  cockpit: 'CÂMERA: OLHOS DO PILOTO',
  halo: 'CÂMERA: ACIMA DO HALO',
  tcam: 'CÂMERA: T-CAM',
  chase: 'CÂMERA: ATRÁS',
  drone: 'CÂMERA: DRONE',
  capacete: 'CÂMERA: CAPACETE',
  beira: 'CÂMERA: BEIRA DA PISTA',
};
const INFO_DO_CARRO: InfoDoCarro = {
  sigla: (k) =>
    (DTO.carros[k]?.piloto?.sigla ?? DTO.carros[k]?.nome.slice(0, 10) ?? `#${k + 1}`).toUpperCase(),
  cor: (k) => CORES[k] ?? '#fff',
};
// Tela limpa: os botões de câmera somem 2,5 s depois do último movimento do mouse/toque.
let ocioso = 0;
const acordarHud = () => {
  document.body.dataset.ocioso = 'nao';
  clearTimeout(ocioso);
  ocioso = window.setTimeout(() => (document.body.dataset.ocioso = 'sim'), 2500);
};
for (const ev of ['pointermove', 'pointerdown', 'keydown'] as const)
  window.addEventListener(ev, acordarHud, { passive: true });
acordarHud();
const hud = document.getElementById('hud')!;
let marcha = 1;
/** Kart: sem marchas e sem bateria no painel. */
const UMA_MARCHA = veiculoDoModelo(MEU_MODELO).categoria === 'KART';
const rpmAgoraDe = (kmh: number) => (UMA_MARCHA ? rpmDoKart(kmh) : rpmDe(kmh, marcha));
let trocando = 0;
/** Tranco da troca de marcha (1 na hora da troca, some em ~0,2 s). */
let tranco = 0;
let gLong = 0;
let cabeca = 0;
function cambio(kmh: number, dt: number) {
  if (UMA_MARCHA) return;
  trocando = Math.max(0, trocando - dt);
  if (trocando > 0) return;
  if (marcha < 8 && rpmDe(kmh, marcha) > RPM_SOBE) {
    marcha += 1;
    trocando = 0.05;
    tranco = 1;
  } else if (marcha > 1 && rpmDe(kmh, marcha - 1) < RPM_SOBE * 0.86) {
    marcha -= 1;
    trocando = 0.08;
  }
}
/** A marcha é a da simulação; daqui sai só o tranco da troca. */
function acompanharCambio(nova: number, dt: number) {
  if (UMA_MARCHA) return;
  trocando = Math.max(0, trocando - dt);
  if (nova === marcha) return;
  if (nova > marcha) tranco = 1;
  trocando = nova > marcha ? 0.05 : 0.08;
  marcha = nova;
}
function pintarTela(c: Carro, kmh: number, limitador: boolean) {
  if (!c.tela) return;
  const texto = `${marcha}|${Math.round(kmh)}|${limitador}`;
  if (texto === c.tela.ultimo) return;
  c.tela.ultimo = texto;
  const g = c.tela.ctx;
  g.fillStyle = limitador ? '#0a1a3a' : '#05070a';
  g.fillRect(0, 0, 256, 128);
  const rpm = rpmAgoraDe(kmh);
  for (let k = 0; k < 15; k += 1) {
    const aceso = limitador ? Math.floor(decorrido * 6) % 2 === 0 : rpm > 9000 + k * 200;
    g.fillStyle = aceso
      ? limitador
        ? '#4b7bff'
        : k < 5
          ? '#1fd655'
          : k < 10
            ? '#e10600'
            : '#4b7bff'
      : '#1a1d22';
    g.fillRect(8 + k * 16.2, 6, 12, 12);
  }
  g.fillStyle = '#f5c400';
  g.font = 'bold 84px system-ui, sans-serif';
  g.textAlign = 'center';
  g.fillText(
    limitador ? 'L' : UMA_MARCHA || trocando > 0 ? '' : kmh < 1 ? 'N' : String(marcha),
    128,
    108,
  );
  g.fillStyle = '#ffffff';
  g.font = 'bold 30px system-ui, sans-serif';
  g.textAlign = 'left';
  g.fillText(String(Math.round(kmh)), 10, 70);
  g.textAlign = 'right';
  g.fillText(String(Math.round(rpm / 100) * 100), 246, 70);
  c.tela.tex.needsUpdate = true;
}

// Mini-mapa com os pontos do quadro do 2D: o carro do 3D tem que estar no ponto.
const mini = el('mini') as HTMLCanvasElement;
const miniCtx = mini.getContext('2d')!;
const caixa2D = (() => {
  let a = Infinity,
    b = -Infinity,
    c = Infinity,
    d = -Infinity;
  for (let i = 0; i < 400; i += 1) {
    const [x, y] = pista.pontoEm(i / 400);
    a = Math.min(a, x);
    b = Math.max(b, x);
    c = Math.min(c, y);
    d = Math.max(d, y);
  }
  return { a, b, c, d };
})();
const escalaDoMini = Math.min(
  (mini.width - 16) / (caixa2D.b - caixa2D.a),
  (mini.height - 16) / (caixa2D.d - caixa2D.c),
);
const miniX = (x: number) => 8 + (x - caixa2D.a) * escalaDoMini;
const miniY = (y: number) => 8 + (y - caixa2D.c) * escalaDoMini;
/** O traçado do mini-mapa não muda: uma vez só (eram 300 pontos por quadro). */
const tracadoDoMini = new Path2D();
for (let i = 0; i <= 300; i += 1) {
  const [x, y] = pista.pontoEm(i / 300);
  if (i) tracadoDoMini.lineTo(miniX(x), miniY(y));
  else tracadoDoMini.moveTo(miniX(x), miniY(y));
}
interface PontoDoMini {
  x: number;
  y: number;
  cor: string;
  eu: boolean;
}
function pontoNoMini(p: PontoDoMini) {
  miniCtx.fillStyle = p.cor;
  miniCtx.beginPath();
  miniCtx.arc(miniX(p.x), miniY(p.y), p.eu ? 6 : 3.5, 0, Math.PI * 2);
  miniCtx.fill();
  if (!p.eu) return;
  miniCtx.strokeStyle = '#fff';
  miniCtx.lineWidth = 2;
  miniCtx.stroke();
}
function desenharMini(pontos: readonly PontoDoMini[]) {
  miniCtx.clearRect(0, 0, mini.width, mini.height);
  miniCtx.strokeStyle = '#ffffffcc';
  miniCtx.lineWidth = 3;
  miniCtx.stroke(tracadoDoMini);
  // O seu por cima dos outros.
  for (const p of pontos) if (!p.eu) pontoNoMini(p);
  for (const p of pontos) if (p.eu) pontoNoMini(p);
}

// Pit Pop dentro do 3D: na sua parada a câmera vai para o box (sem corte), a equipe
// troca os pneus em volta do carro no relógio da corrida e o anel de cada porca aparece
// por cima, na roda de verdade. O minigame é o mesmo (CenaDoPitPop).
const telaPop = el('pitpop') as HTMLCanvasElement;
let pop: { volta: number; trabalho: number; cena: CenaDoPitPop } | null = null;
/** A sua equipe, montada com a corrida (null na classificação). */
let equipeDoBox: EquipeNoBox3D | null = null;
/** A última parada: a cena já fechou e a equipe ainda volta para a garagem. */
let ultimaParada: { volta: number; trabalho: number; cena: CenaDoPitPop } | null = null;
/** 0 = câmera de sempre, 1 = câmera do box (anda em tempo real, não no relógio da corrida). */
let naCameraDoBox = 0;
/** Mais longe que isto do box (m), a câmera dele não segue mais o carro. */
const LONGE_DO_BOX = 70;
const cameraDoBox = new THREE.PerspectiveCamera(46, 1, 0.1, 4000);
function apertarPorca() {
  if (DA_TELA?.apertarPorca) return DA_TELA.apertarPorca();
  if (!pop) return false;
  return pop.cena.apertar(relogio - pop.trabalho);
}
addEventListener('keydown', (e) => {
  if (e.key !== ' ' || e.repeat || !popNaTela()) return;
  e.preventDefault();
  apertarPorca();
});
// Com o foco dentro do 3D (depois de tocar numa câmera), as teclas da corrida continuam valendo.
// Na captura: o Esc que fecha o replay não pausa a corrida junto.
addEventListener(
  'keydown',
  (e) => {
    if (e.repeat || ehTeclaDo3D(e) || MODO_FOTO.ativo) return;
    if ((e.key === ' ' && popNaTela()) || (e.key === 'Escape' && REPLAY.ativo)) return;
    DA_TELA?.tecla?.(e);
  },
  { capture: true },
);
telaPop.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  apertarPorca();
});
/** A parada que já acabou e a hora em que o carro saiu: a cena dela não começa de novo. */
let popFeito: { volta: number; saida: number } | null = null;
/** Quem está no caminho do pit agora: onde, e o plano da parada. */
type PlanosNoPit = Map<
  number,
  { onde: ReturnType<typeof ondeNoPit3D>; plano: ReturnType<typeof planoDe> }
>;
/**
 * No ritmo da corrida, mas em cima da rampa: antes do ponto de frear ou logo depois de alcançar
 * a corrida. Sem isto o carro ficava na linha ideal e pulava uns 15 m para o lado.
 */
function naRampaDoPit(
  k: number,
  volta: number,
  plano: ReturnType<typeof planoDe>,
  planos: PlanosNoPit,
  noPit: Set<number>,
) {
  const naVolta = (t: number) =>
    (posicaoNoRelogio(VOLTAS, k, t, circuito.tempoDaVolta, mapa).progresso - (volta - 1)) *
    COMPRIMENTO;
  const x = naVolta(relogio);
  if (x <= PIT_DE || x >= PIT_ATE) return;
  const v = Math.max(0, (x - naVolta(relogio - 0.05)) / 0.05);
  planos.set(k, { onde: { x, v, parado: false, limitador: false, trabalho: null }, plano });
  noPit.add(k);
}
/** A sua parada agora (u = relógio - trabalho) enquanto a cena dela dura. */
function popNaTela() {
  if (!pop) return null;
  const u = relogio - pop.trabalho;
  const acabou = pop.cena.liberado !== undefined && u > pop.cena.liberado + DEPOIS_DO_PIT_POP;
  return u >= -ANTES_DO_PIT_POP && !acabou ? { ...pop, u } : null;
}
function acharPitPop(p: ParadaNoPit | undefined) {
  if (REPLAY.ativo) {
    // No replay a parada só passa: sem minigame.
    pop = null;
    return;
  }
  if (DA_TELA) {
    // Na tela da corrida o minigame é o do 2D (que manda a jogada ao servidor).
    pop = DA_TELA.pitPop?.() ?? null;
    // A hora em que a equipe soltou vale até o fim da parada. Sem ela, quando o minigame fechava o
    // carro voltava para o plano antigo, pulava de lugar e a câmera ia atrás.
    if (pop?.cena.liberado !== undefined)
      popFeito = { volta: pop.volta, saida: pop.trabalho + pop.cena.liberado };
    else if (p && popFeito?.volta === p.volta && relogio < p.trabalho - ANTES_DO_PIT_POP)
      popFeito = null;
    return;
  }
  // A equipe começa quando o carro do 3D chega ao box (e espera o colega, se houver).
  const trabalho = p ? p.trabalho : 0;
  const comecou = p !== undefined && relogio >= trabalho - ANTES_DO_PIT_POP;
  // O relógio voltou para antes da parada: ela vale de novo.
  if (p && !comecou && popFeito?.volta === p.volta) popFeito = null;
  if (p && comecou && popFeito?.volta !== p.volta && (!pop || pop.volta !== p.volta)) {
    pop = {
      volta: p.volta,
      trabalho,
      cena: new CenaDoPitPop({
        foto: fotoDoCarro({
          equipe: EQUIPE,
          veiculo: veiculoDoModelo(MEU_MODELO).id,
          pintura: DTO.carros[VOCE]?.pintura ?? q.get('pintura'),
          adesivos: DTO.carros[VOCE]?.adesivos ?? q.get('adesivos'),
          kit: DTO.carros[VOCE]?.kit ?? q.get('kit'),
          capacete: DTO.carros[VOCE]?.capacete ?? q.get('capacete'),
          piloto: DTO.carros[VOCE]?.piloto,
        }),
        cor: CORES[VOCE] ?? '#ff8000',
        cor2: '#17171b',
        base: p.parado,
        parado: p.parado,
        lenta: p.lenta,
        antigo: p.antigo,
        novo: p.novo,
        jogavel: !GRAVAR,
        hora: hora === 'noite' ? 'noite' : hora === 'entardecer' ? 'entardecer' : 'dia',
        leve,
        textos: TEXTOS_DO_PIT_POP.pt,
      }),
    };
  }
  if (pop && !popNaTela() && pop.cena.liberado !== undefined) {
    popFeito = { volta: pop.volta, saida: pop.trabalho + pop.cena.liberado };
    pop = null;
  }
}
/** Quando o seu carro sai do box: na hora em que a equipe libera (Infinity enquanto trabalha). */
function saidaDoMeuBox(p: ParadaNoPit) {
  const agora = popNaTela();
  if (!agora || agora.volta !== p.volta)
    return popFeito?.volta === p.volta ? popFeito.saida : undefined;
  const liberado = agora.cena.liberado;
  return liberado === undefined ? Infinity : agora.trabalho + liberado;
}
/** O plano de cada carro com a hora do minigame: o seu sai quando a equipe solta, o colega espera. */
function planoAgora(k: number, parada: ParadaNoPit, minha: ParadaNoPit | undefined) {
  if (k === VOCE) return planoDe(k, parada, saidaDoMeuBox(parada));
  if (!minha) return planoDe(k, parada);
  return planoDoColega(k, parada, minha, planoDe(VOCE, minha, saidaDoMeuBox(minha)).largou);
}
/** Mede o carro e monta a equipe na vaga dela (uma vez, antes de a corrida aparecer). */
function montarEquipeDoBox() {
  equipeDoBox = new EquipeNoBox3D({
    lugar: lugarNoMundo(lugarDoBox(LANE, boxDaEquipe(EQUIPES, DTO.carros[VOCE]!.equipe))),
    rodas: medirRodas(eu),
    cor: CORES[VOCE] ?? '#ff8000',
    cor2: '#17171b',
    // Com pintura do jogador a equipe veste a cor dela, não o uniforme oficial.
    equipe: DTO.carros[VOCE]?.pintura ? undefined : DTO.carros[VOCE]?.equipe,
    nivel: NIVEL,
  });
  cena.add(equipeDoBox.grupo, equipeDoBox.cenario.grupo);
}
const colegaNoBox: ColegaNoBox = { chega: 0, saiu: 0 };
/** O outro carro da equipe, se ele usa o box colado na sua parada (em segundos dela). */
function colegaDaParada(
  trabalho: number,
  saiu: number | undefined,
  minha: ParadaNoPit | undefined,
) {
  const equipe = DTO.carros[VOCE]?.equipe;
  for (let k = 0; k < PARADAS.length; k += 1) {
    if (k === VOCE || DTO.carros[k]?.equipe !== equipe) continue;
    for (const parada of PARADAS[k] ?? []) {
      const plano = planoAgora(k, parada, minha);
      // Quem espera na fila só entra na vaga 2 s antes da equipe; os outros, freando.
      const chega = Math.max(plano.chegou, plano.trabalho) - 2 - trabalho;
      const sai = plano.largou - trabalho;
      const antes = chega < 0 && sai > EQUIPE_ENTRA && sai < 0;
      const depois = chega >= 0 && saiu !== undefined && chega < saiu + EQUIPE_SUMIU;
      if (!antes && !depois) continue;
      colegaNoBox.chega = chega;
      colegaNoBox.saiu = sai;
      return colegaNoBox;
    }
  }
  return undefined;
}
const ginga = criarGinga();
/** A equipe em volta do carro (antes da câmera): levanta o carro e tira e põe as rodas. */
function equipeNoBox(p: ParadaNoPit | undefined) {
  for (const r of eu.rodas) r.visible = true;
  if (!equipeDoBox) return;
  const agora = popNaTela();
  if (agora && agora.cena !== ultimaParada?.cena) {
    ultimaParada = { volta: agora.volta, trabalho: agora.trabalho, cena: agora.cena };
    casarComACena(equipeDoBox.rodas, agora.cena);
  }
  // Antes de o minigame abrir, a hora marcada da parada; depois de fechar, a que passou.
  const feita = p && ultimaParada?.volta !== p.volta ? null : ultimaParada;
  const trabalho = feita?.trabalho ?? p?.trabalho;
  let q = null;
  if (trabalho !== undefined) {
    // Liberado, o carro ainda pode esperar o trânsito do pit lane: ninguém cruza na frente dele.
    const largou = p && feita ? planoDe(VOCE, p, saidaDoMeuBox(p)).largou - trabalho : undefined;
    const saiu = feita?.cena.liberado === undefined ? undefined : (largou ?? feita.cena.liberado);
    q = equipeDoBox.atualizar(
      feita?.cena ?? null,
      relogio - trabalho,
      largou,
      colegaDaParada(trabalho, saiu, p),
    );
  }
  if (q) {
    porNoMacaco(eu, q, equipeDoBox.rodas);
    gingarOCarro(eu, gingar(q, equipeDoBox.lugar.garagem, ginga, calmo), q, equipeDoBox.rodas);
  } else {
    equipeDoBox.esconder();
    soltarDoMacaco(eu, equipeDoBox.rodas);
  }
}
/** Quem risca o asfalto no box: na freada final e na arrancada. */
const freada = { rodas: [0, 1], pontos: [new THREE.Vector3(), new THREE.Vector3()] };
const arrancada = { rodas: [2, 3], pontos: [new THREE.Vector3(), new THREE.Vector3()] };
/** Borracha e fumaça de um eixo; `porSegundo` = nuvens de cada roda. */
function queimarNoBox(eixo: typeof freada, liga: boolean, porSegundo: number, tamanho: number) {
  if (liga) {
    eixo.pontos.forEach((p, i) => {
      const r = equipeDoBox?.rodas[eixo.rodas[i] ?? 0];
      const roda = r && eu.rodas[r.noCarro];
      if (!roda) return;
      // O pé do pneu: ele fica no asfalto mesmo com a carroceria mergulhando.
      roda.getWorldPosition(p).y -= r.y - 0.012;
      if (Math.random() < porSegundo) soltarNuvem('fumaca', p.x, p.y + 0.2, p.z, 0, 0, tamanho);
    });
  }
  riscar(eixo, eixo.pontos, liga);
}
const naPorca = new THREE.Vector3();
/** Fumaça do carro e das pistolas: trava ao chegar, patina ao sair, porca que espana. */
function fumacaNoBox(dt: number) {
  const q = equipeDoBox?.grupo.visible ? equipeDoBox.quadro : null;
  const andando = dt > 0;
  if (q && andando) eu.raiz.updateMatrixWorld(true);
  const seco = CLIMA.molhado.value < 0.4;
  queimarNoBox(freada, Boolean(q) && andando && seco && ginga.travada, dt * 15, 0.32);
  const ha = q?.saiu === undefined ? -1 : q.u - q.saiu;
  const patina = andando && seco && ha > 0 && ha < PATINA;
  queimarNoBox(arrancada, patina, dt * 48 * (1 - ha / PATINA), 0.85);
  if (!q || !andando || !equipeDoBox) return;
  for (let i = 0; i < 4; i += 1) {
    const t = q.rodas[i];
    const r = equipeDoBox.rodas[i];
    if (!t || !r || t.nota !== 'espanou' || t.apertou === undefined) continue;
    const desde = q.u - t.apertou;
    if (desde <= 0 || desde > 0.9 || Math.random() > dt * 30 * (1 - desde)) continue;
    naPorca.set(r.x, r.y + 0.15, Math.sign(r.z) * (r.face + 0.05));
    equipeDoBox.grupo.localToWorld(naPorca);
    soltarNuvem('fumaca', naPorca.x, naPorca.y, naPorca.z, 0, 0, 0.36);
  }
}
const vistaDoBox: CameraDoBox = {
  onde: { x: 0, y: 0, z: 0 },
  olha: { x: 0, y: 0, z: 0 },
  fov: 46,
  segue: 0,
};
const alvoDoBox = new THREE.Vector3();
/** Leva a câmera, sem corte, para onde o pit manda (pit/camera-do-box.ts) e de volta. */
function camerasNoBox(emTempoReal: number) {
  const agora = popNaTela();
  // Acelerada, a câmera volta no mesmo pedaço de pista: em tempo real ela ficava para trás e
  // atravessava o cenário atrás do carro.
  const dt = Math.max(emTempoReal, dtCorrida);
  const parada = equipeDoBox?.grupo.visible ? equipeDoBox.quadro : null;
  // Liberado mas preso no trânsito do pit lane, o carro segue no meio da equipe: a câmera
  // espera ele andar.
  const alvo =
    parada &&
    (parada.saiu === undefined
      ? agora || parada.liberado !== undefined
      : parada.u < parada.saiu + VOLTA_PARA_O_CARRO)
      ? 1
      : 0;
  naCameraDoBox = Math.max(
    0,
    Math.min(1, naCameraDoBox + (Math.sign(alvo - naCameraDoBox) * dt) / 1.1),
  );
  // À noite as réguas do pórtico iluminam a troca.
  LUZ_DO_BOX.acesa = equipeDoBox ? naCameraDoBox : 0;
  if (naCameraDoBox <= 0 || !equipeDoBox) return 0;
  const { grupo, quadro: q, lugar } = equipeDoBox;
  grupo.updateMatrixWorld(true);
  // O carro já está longe (pulou a parada, ou mudou o plano): corta, sem viagem pela pista.
  if (grupo.position.distanceTo(eu.raiz.position) > LONGE_DO_BOX) {
    naCameraDoBox = 0;
    return 0;
  }
  LUZ_DO_BOX.onde.set(0.4, 5.6, 0).applyMatrix4(grupo.matrixWorld);
  const { onde, olha, fov, segue } = filmarParada(
    q,
    lugar.garagem,
    vistaDoBox,
    camera.aspect,
    calmo,
  );
  cameraDoBox.fov = fov;
  cameraDoBox.position.set(onde.x, onde.y, onde.z).applyMatrix4(grupo.matrixWorld);
  cameraDoBox.up.set(0, 1, 0);
  alvoDoBox.set(olha.x, olha.y, olha.z).applyMatrix4(grupo.matrixWorld);
  cameraDoBox.lookAt(alvoDoBox.lerp(eu.raiz.position, segue));
  const k = naCameraDoBox * naCameraDoBox * (3 - 2 * naCameraDoBox);
  const de = camera.position.clone();
  const giro = camera.quaternion.clone();
  camera.position.lerpVectors(de, cameraDoBox.position, k);
  // Um arco para cima no meio da troca: a câmera não atravessa o carro nem o muro.
  camera.position.y += Math.sin(Math.PI * k) * 1.6;
  camera.quaternion.slerpQuaternions(giro, cameraDoBox.quaternion, k);
  return k;
}
/** Por cima do 3D: o anel nas porcas, a nota de cada aperto e o placar da parada. */
function desenharPitPop(k: number) {
  const agora = popNaTela();
  const visivel = Boolean(agora && k > 0.5 && equipeDoBox);
  telaPop.hidden = !visivel;
  if (!agora || !visivel || !equipeDoBox) return;
  const densidade = Math.min(2, devicePixelRatio || 1);
  const largura = Math.round(innerWidth * densidade);
  const altura = Math.round(innerHeight * densidade);
  if (telaPop.width !== largura || telaPop.height !== altura) {
    telaPop.width = largura;
    telaPop.height = altura;
  }
  telaPop.style.opacity = String(Math.min(1, (k - 0.5) * 4));
  eu.raiz.updateMatrixWorld(true);
  camera.updateMatrixWorld(true);
  const { rodas } = equipeDoBox;
  const naTela = (j: number) => {
    const r = rodas.find((x) => x.daCena === j);
    if (!r) return null;
    const centro = eu.raiz.localToWorld(new THREE.Vector3(r.x, 0, r.z));
    const borda = centro.clone().add(new THREE.Vector3(0, eu.raioRoda, 0));
    const a = centro.project(camera);
    const b = borda.project(camera);
    if (a.z > 1) return null;
    const x = (a.x * 0.5 + 0.5) * largura;
    const y = (-a.y * 0.5 + 0.5) * altura;
    const raio = Math.hypot((b.x - a.x) * 0.5 * largura, (b.y - a.y) * 0.5 * altura);
    return { x, y, raio: Math.max(10 * densidade, raio) };
  };
  agora.cena.desenharPorCima(
    telaPop.getContext('2d')!,
    largura,
    altura,
    agora.u,
    densidade,
    naTela,
  );
}

// ---------- laço ----------
const tempos: number[] = [];
let ultimo = performance.now();
let giro = 0;
let rolagem = 0;
let arfagem = 0;
// Câmera de trás: segue o rumo do carro com atraso (mola), na altura do carro e com o
// horizonte reto. Na curva o carro escorrega para o lado da tela e mostra a lateral, e a
// carroceria rola e quica na frente da câmera (antes a câmera era presa no carro: tudo
// parecia andar num trilho).
const PARA_CIMA = new THREE.Vector3(0, 1, 0);
const PARA_A_FRENTE = new THREE.Vector3(1, 0, 0);
const giroDaCamera = new THREE.Quaternion();
const baseDaCamera = new THREE.Vector3();
const balanco = new THREE.Vector3();
const olhar = new THREE.Vector3();
const camDeTras = { rumo: 0, vel: 0, y: 0, k: -1, corte: 0 };
let kmhAnterior = 0;
let ultimoQuadro: QuadroDaCorrida | null = null;
const fmt = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(3).padStart(6, '0')}`;
const pontosDoMini: PontoDoMini[] = [];

/** De lado o carro anda no máximo isto (m por segundo de corrida), em qualquer velocidade da tela. */
const LADO_POR_SEGUNDO = 2.4;
/** Mola amortecida em passos curtos de tempo de corrida: a 8× ela não estoura nem pula. */
function mola(
  x: number,
  v: number,
  alvo: number,
  w: number,
  aMax: number,
  vMax: number,
  tempo: number,
) {
  const passos = Math.max(1, Math.ceil(tempo / 0.05));
  const h = tempo / passos;
  for (let k = 0; k < passos; k += 1) {
    const a = Math.max(-aMax, Math.min(aMax, w * w * (alvo - x) - 2 * w * v));
    v = Math.max(-vMax, Math.min(vMax, v + a * h));
    x += v * h;
  }
  return [x, v] as const;
}
/** Para onde o erro leva o carro (m a partir do meio da pista). */
function ladoNoErro(c: Carro3D, s: number, normal: number) {
  const { cena: e, fora } = c.erro!;
  const i = idx(s);
  const meiaAqui = meiaEm(s);
  let lado = fora;
  // Batida e raspada procuram o muro que está perto.
  const livre = (l: 1 | -1) => (TEM_MURO[l][i] ? muroEm(l, i) : ATE[l][i]!);
  const outro = -fora as 1 | -1;
  if (e.noMuro && livre(fora) > meiaAqui + 14 && livre(outro) < meiaAqui + 8) lado = outro;
  // O carro tem 1 m para cada lado e 2,8 m para cada ponta: atravessado ocupa mais.
  const corpo = 1 + 1.8 * Math.abs(Math.sin(e.giro));
  const noMuro = livre(lado) - corpo;
  const alvo = e.noMuro
    ? Math.min(noMuro, meiaAqui + Math.max(e.borda, 14 - corpo))
    : Math.min(noMuro, meiaAqui + e.borda);
  return normal + (lado * alvo - normal) * e.peso;
}
const TRAS = [-1.75, 0.8] as const;
const FRENTE = [1.75, 0.8] as const;
const SEM_RODAS: readonly THREE.Vector3[] = [];
/** Fumaça, poeira, faísca e borracha do erro de agora. */
function rastroDoErro(c: Carro3D, kmh: number, dt: number) {
  const e = c.erro?.cena;
  if (!e) {
    riscar(c, SEM_RODAS, false);
    return;
  }
  const perto =
    c.raiz.visible && c.raiz.position.distanceToSquared(camera.position) < VER_FRENTE * VER_FRENTE;
  const roda = (x: number, z: number) =>
    new THREE.Vector3(x, 0, z).applyEuler(c.raiz.rotation).add(c.sombra.position);
  const queima = e.fumaca > 0.3 && kmh > 15 && perto;
  riscar(
    c,
    queima ? [FRENTE, TRAS].flatMap(([x, z]) => [roda(x, z), roda(x, -z)]) : SEM_RODAS,
    queima && Math.abs(c.naPista ?? 0) < meiaEm(c.sAnterior ?? 0) + 1,
  );
  if (!perto || dt <= 0) return;
  const v = kmh / 3.6;
  const vx = Math.cos(c.rumoF ?? 0) * v;
  const vz = -Math.sin(c.rumoF ?? 0) * v;
  if (Math.random() < e.fumaca * dt * 75) {
    const [rx, rz] = Math.abs(e.giro) > 0.1 ? TRAS : FRENTE;
    const p = roda(rx, Math.random() < 0.5 ? rz : -rz);
    soltarNuvem('fumaca', p.x, p.y + 0.25, p.z, vx, vz);
  }
  if (e.poeira && !RUA && Math.random() < e.poeira * dt * 70) {
    const l = ((c.naPista ?? 0) < 0 ? -1 : 1) as 1 | -1;
    const naBrita = BRITA[l][idx(c.sAnterior ?? 0)]! > 1.5;
    const p = roda(-1.75, l * 0.8);
    soltarNuvem(naBrita ? 'brita' : 'grama', p.x, p.y + 0.3, p.z, vx, vz);
  }
  if (e.faisca) {
    const l = Math.sign(c.naPista ?? 1) || 1;
    const p = roda(0.4, -l * 1);
    for (let k = 0; k < 14; k += 1) faiscaEm(p.x, p.y + 0.35, p.z, vx, vz);
  }
}

/** Onde o carro da simulação fica na cena: os muros são só daqui, e ele não entra neles. */
function ladoNaCena(c: Carro3D, s: number, lateralOffset: number) {
  if (c.erro?.cena.noMuro) return ladoNoErro(c, s, lateralOffset);
  const l = (Math.sign(lateralOffset) || 1) as 1 | -1;
  const i = idx(s);
  const corpo = 1 + 1.8 * Math.abs(Math.sin(c.erro?.cena.giro ?? 0));
  const livre = Math.max(0, (TEM_MURO[l][i] ? muroEm(l, i) : ATE[l][i]!) - corpo);
  return l * Math.min(Math.abs(lateralOffset), livre);
}

function moverCarro(
  c: Carro3D,
  sAlvo: number,
  lado: number,
  kmh: number,
  dt: number,
  /** No pit lane: metros a partir da linha, o box, quanto entra na garagem e onde espera a vaga. */
  pit: { x: number; box: number; fundo?: number; fila?: number } | null,
  /** O carro na simulação: velocidade, lado e forças já vêm prontos. */
  sim: CarroNaSimulacao | null = null,
) {
  let x: number, z: number, sPista: number, rumo: number | null;
  // Rede de segurança: número inválido nunca entra na cena (um NaN fica grudado nas molas e
  // apaga o carro e a câmera de vez). Sem posição válida, o carro fica onde estava.
  if (!Number.isFinite(sAlvo) || !Number.isFinite(dt)) return;
  if (!Number.isFinite(kmh)) kmh = c.kmh ?? 0;
  if (!Number.isFinite(lado)) lado = Number.isFinite(c.lado) ? c.lado : 0;
  for (const chave of MOLAS_DO_CAMINHO)
    if (c[chave] !== undefined && !Number.isFinite(c[chave])) c[chave] = 0;
  if (c.sAlvoAntes !== undefined && !Number.isFinite(c.sAlvoAntes)) delete c.sAlvoAntes;
  // O tempo que passou na corrida (a 8× o carro anda 8 vezes mais por quadro, também de lado).
  const tempo = dt > 0 ? dtCorrida : 0;
  // Lado: mola amortecida, sem tranco e sem pulo.
  if (sim) {
    c.lado = lado;
    c.vl = sim.velocidadeLateral;
    c.atraso = c.atrasoAlvo = c.va = 0;
  } else if (c.sAnterior === undefined) {
    c.lado = lado;
    c.vl = 0;
  } else if (tempo > 0) {
    const antes = c.lado;
    [c.lado, c.vl] = mola(c.lado, c.vl ?? 0, lado, 2.2, 6, LADO_POR_SEGUNDO, tempo);
    c.folgaDeLado = Math.max(0, 0.33 - Math.abs(c.lado - antes));
  }
  const v = Math.max(1, kmh / 3.6);
  if (pit) {
    const a = noPitLane(pit.x, pit.box, c.lado, pit.fundo, pit.fila);
    const b = noPitLane(pit.x + 0.6, pit.box, c.lado, pit.fundo, pit.fila);
    c.erro = undefined;
    delete c.sAlvoAntes;
    delete c.desvio;
    x = a.x;
    z = a.z;
    sPista = a.s;
    rumo = Math.hypot(b.x - a.x, b.z - a.z) > 1e-4 ? -Math.atan2(b.z - a.z, b.x - a.x) : null;
  } else if (sim) {
    c.naPista = linhaEm(sAlvo) + lado;
    // O lado já vem dentro da pista (ou do erro): o caminho não corta de novo.
    const p = noCaminho(sAlvo, lado, true);
    x = p.x;
    z = p.z;
    sPista = sAlvo;
    c.desvio = lado;
    delete c.sAlvoAntes;
    // Aponta para onde anda: a frente pelo caminho e o que ele se afasta da linha ideal.
    const frente = Math.max(1, sim.velocidade);
    const linhaAbre = ((linhaEm(sAlvo + 2) - linhaEm(sAlvo - 2)) / 4) * sim.velocidade;
    const deLado = Math.max(-14, Math.min(14, sim.velocidadeLateral - linhaAbre));
    c.vlRumo = deLado;
    const i = idx(sAlvo);
    rumo = -Math.atan2(
      -frente * Math.sin(p.rumo) + deLado * NZ(i),
      frente * Math.cos(p.rumo) + deLado * NX(i),
    );
  } else {
    const linha = linhaEm(sAlvo);
    const limite = limiteDoLado(idx(sAlvo));
    const normal = Math.max(-limite, Math.min(limite, linha + c.lado));
    c.naPista = c.erro ? ladoNoErro(c, sAlvo, normal) : normal;
    const desvio = c.naPista - linha;
    const p = noCaminho(sAlvo, desvio, Boolean(c.erro));
    x = p.x;
    z = p.z;
    sPista = sAlvo;
    // O carro aponta para onde anda: frente pelo caminho + o tanto que está indo de lado.
    // A frente é a velocidade de verdade no caminho (com o "tirar o pé" e a hitbox), não o
    // km/h do quadro: senão o carro anda de lado como caranguejo quando freia por trás de outro.
    if (tempo > 0 && c.sAlvoAntes !== undefined) {
      const andou = sAlvo - c.sAlvoAntes;
      // Suavizada: o caminho anda aos degraus (correções do quadro) e o bico tremia
      // de um quadro para o outro.
      if (Math.abs(andou) < 60)
        c.vNoCaminho =
          c.vNoCaminho === undefined
            ? andou / tempo
            : c.vNoCaminho + (andou / tempo - c.vNoCaminho) * Math.min(1, tempo * 5);
    }
    if (tempo > 0) c.sAlvoAntes = sAlvo;
    const frente = Math.max(1, c.vNoCaminho ?? v);
    const i = idx(sAlvo);
    const tx = Math.cos(p.rumo),
      tz = -Math.sin(p.rumo);
    if (tempo > 0) {
      const andouDeLado = Math.max(-14, Math.min(14, (desvio - (c.desvio ?? desvio)) / tempo));
      c.desvio = desvio;
      c.vlRumo = (c.vlRumo ?? 0) + (andouDeLado - (c.vlRumo ?? 0)) * Math.min(1, tempo * 5);
    }
    if (!Number.isFinite(c.vlRumo)) c.vlRumo = 0;
    const deLado = c.vlRumo ?? 0;
    rumo = -Math.atan2(frente * tz + deLado * NZ(i), frente * tx + deLado * NX(i));
  }
  const ds =
    c.sAnterior === undefined ? 0 : Math.hypot(x - c.raiz.position.x, z - c.raiz.position.z);
  c.sAnterior = sPista;
  // Curva que o piloto vê ~0,15 s à frente (com o lado em que ele está), média de ~16 m
  // de pista: um ponto só tinha ruído e a roda tremia.
  const olhar = Math.max(4, Math.min(20, v * 0.15));
  const emCurva = pit ? 0 : curvaturaEm(sAlvo + olhar, c.lado, 8);
  c.noPit = Boolean(pit);
  colocar(c, x, z, sPista, rumo, ds, dt, kmh, emCurva, sim);
  // Compressão: o carro no fundo de uma descida/ondulação (a pista sobe dos dois lados).
  const compressao = pit ? 0 : compressaoEm(alturaEm, sPista);
  const raspa = !pit && veiculoDoModelo(c.modelo).categoria !== 'KART';
  animarCarro(c, c.gLong ?? 0, kmh, dt, compressao, sPista, raspa, sim?.bateria);
  // Zebra: a roda de um lado sobe e desce nos dentes (a carroceria rola e quica,
  // como nos vídeos onboard).
  if (!calmo) {
    const naPista = c.naPista ?? 0;
    const l = (Math.sign(naPista) || 1) as 1 | -1;
    const borda = Math.abs(naPista) - meiaEm(sPista);
    // Fora da zebra (grama, brita) o carro pula mais e sem ritmo.
    const naZebra = ZEBRA[l][idx(sPista)] === 1 && borda > -1.35 && borda < 1.2;
    const pula = !pit && kmh > 25 && (naZebra || borda > 0.4);
    const alvo = pula ? l * (naZebra ? 1 : 1.7 * Math.min(1, kmh / 90)) : 0;
    // Entra e sai da zebra em ~0,1 s: de uma vez, o carro dava um tranco num quadro só.
    c.zebra = (c.zebra ?? 0) + (alvo - (c.zebra ?? 0)) * Math.min(1, dt * 10);
    if (Math.abs(c.zebra) > 0.01) {
      // Ondas de ~3 m, no máximo 5 batidas por segundo: rápido, o carro cruzava uma onda em
      // menos de 3 quadros e ele inteiro, com as rodas, tremia de um quadro para o outro.
      c.ondaDaZebra = (c.ondaDaZebra ?? 0) + Math.min(ds * 2.1, dt * Math.PI * 10);
      const batida = Math.sin(c.ondaDaZebra) * (0.6 + 0.4 * Math.sin(c.ondaDaZebra / 3));
      c.raiz.rotation.x += 0.012 * batida * c.zebra;
      // Sobe na zebra e sacode de leve em cima dela.
      c.raiz.position.y += Math.abs(c.zebra) * (0.02 + 0.014 * batida);
    }
  }
  if (dt > 0) rastroDoErro(c, kmh, dt);
  c.kmh = kmh;
  soltarSpray(c.raiz, kmh);
}

interface NaPista {
  c: Carro3D;
  s: number;
  lado: number;
  kmh: number;
  devagar?: boolean;
}
/** A caixa de cada carro (m): ~5,6 de comprido e 2 de largo, com uma folguinha. */
const HITBOX_COMPRIMENTO = 5.7;
const HITBOX_LARGURA = 2.05;
/** Onde cada carro da pista estava no começo da conta (s e lado), reaproveitados. */
const baseS = new Float64Array(64);
const baseLado = new Float64Array(64);
/** Quantos metros `para` está na frente de `de` (negativo: atrás), pelo lado mais curto. */
function dist(de: number, para: number) {
  const d = para - de;
  return (((d % COMPRIMENTO) + COMPRIMENTO * 1.5) % COMPRIMENTO) - COMPRIMENTO / 2;
}
/** Gasta até `quanto` da folga que o carro ainda tem neste quadro. */
function usar(c: Carro3D, qual: 'folga' | 'folgaDeLado', quanto: number) {
  const pode = Math.min(quanto, c[qual] ?? 0);
  c[qual] = (c[qual] ?? 0) - pode;
  return pode;
}
/** Lados de todos os carros na pista: piloto, espaço entre eles e o "tirar o pé" sem tranco. */
function resolverPista(pendentes: NaPista[], dt: number, peloMotor = false) {
  // Cada empurrão da hitbox cabe num quadro: o que faltar, o próximo quadro faz.
  for (const x of pendentes) x.c.folga = 0.28;
  // Dois carros nunca no mesmo lugar: o 2D deixa encostar (carros colados a 0,1 s se sobrepõem
  // em 3D). Quem está até 7,5 m atrás e na mesma faixa vai para o lado com espaço.
  pendentes.sort((a, b) => b.s - a.s);
  if (PILOTO) {
    pendentes.forEach((x, i) => {
      baseS[i] = x.s;
      baseLado[i] = linhaEm(x.s) + (x.c.lado ?? 0);
    });
    for (let i = 0; i < pendentes.length; i += 1) {
      const a = pendentes[i]!;
      let frente: { d: number; lado: number } | undefined,
        atras: { d: number; lado: number; azul: boolean } | undefined;
      let lado_a_lado = false;
      for (let j = 0; j < pendentes.length; j += 1) {
        if (j === i) continue;
        const s = baseS[j]!;
        const lado = baseLado[j]!;
        const d = dist(a.s, s);
        if (Math.abs(d) < 7 && Math.abs(lado - baseLado[i]!) < 4) lado_a_lado = true;
        if (d > 0.5 && d < 60 && (!frente || d < frente.d)) frente = { d, lado };
        // Atrás na pista mas uma volta (ou mais) na frente na corrida: bandeira azul.
        if (d < -0.5 && d > -70 && (!atras || -d < atras.d))
          atras = { d: -d, lado, azul: s - a.s > COMPRIMENTO / 2 };
      }
      // Roda com roda: ninguém joga o carro em cima do outro, cada um segura a sua linha.
      // Quem está devagar (volta de saída ou de desaceleração, na classificação) fica fora da linha.
      if (a.devagar || a.c.erro) continue;
      a.lado =
        lado_a_lado && a.c.sAnterior !== undefined && !peloMotor
          ? a.c.lado
          : ladoDoPiloto(a.c.k, a.s, a.lado, frente, atras, peloMotor);
    }
  }
  for (let i = 1; i < pendentes.length; i += 1) {
    const a = pendentes[i]!;
    for (let j = 0; j < i; j += 1) {
      const b = pendentes[j]!;
      let ds = b.s - a.s;
      ds = (((ds % COMPRIMENTO) + COMPRIMENTO * 1.5) % COMPRIMENTO) - COMPRIMENTO / 2;
      if (ds < -1 || ds > 14) continue;
      const la = linhaEm(a.s) + a.lado,
        lb = linhaEm(b.s) + b.lado;
      // Também olha onde os dois ESTÃO agora (o lado anda com mola e leva ~1 s para chegar).
      const agoraA = linhaEm(a.s) + a.c.lado,
        agoraB = linhaEm(b.s) + b.c.lado;
      if (
        Math.abs(la - lb) >= 2.6 &&
        Math.abs(la - agoraB) >= 2.6 &&
        (ds > 7.5 || Math.abs(agoraA - agoraB) >= 2.4)
      )
        continue;
      const opcoes = [Math.max(lb, agoraB) + 2.6, Math.min(lb, agoraB) - 2.6].filter(
        (x) => Math.abs(x) <= meiaEm(a.s) - 1.3,
      );
      if (!opcoes.length) continue;
      const melhor = opcoes.sort((x, y) => Math.abs(x - la) - Math.abs(y - la))[0]!;
      a.lado = melhor - linhaEm(a.s);
    }
  }
  // O "tirar o pé" é suave: o atraso segue o alvo com mola (no máximo 0,8 g a mais de freada).
  for (const x of pendentes) {
    const c = x.c;
    const tempo = dt > 0 ? dtCorrida : 0;
    c.atrasoAlvo = Math.max(0, (c.atrasoAlvo ?? 0) - 1.2 * tempo);
    if (tempo > 0) {
      const [atraso, va] = mola(c.atraso ?? 0, c.va ?? 0, c.atrasoAlvo, 4, 12, 5, tempo);
      c.va = va;
      c.atraso = Math.max(0, atraso);
    }
  }
  for (const x of pendentes) moverCarro(x.c, x.s - (x.c.atraso ?? 0), x.lado, x.kmh, dt, null);
  // Encostou mesmo assim (no 2D dá para andar a 0,2 s, que na chicane lenta é menos que um
  // carro)? Quem vem atrás abre de lado (até 12 cm por quadro) e, se não couber, tira o pé
  // um pouco (até 6 m atrás do 2D, devolvidos devagar quando abre espaço).
  for (let i = 1; i < pendentes.length; i += 1) {
    const a = pendentes[i]!;
    for (let j = 0; j < i; j += 1) {
      const b = pendentes[j]!;
      let ds = b.s - a.s;
      ds = (((ds % COMPRIMENTO) + COMPRIMENTO * 1.5) % COMPRIMENTO) - COMPRIMENTO / 2;
      if (ds < -1 || ds > 20) continue;
      const pa = a.c.raiz.position,
        pb = b.c.raiz.position;
      const dx = pb.x - pa.x,
        dz = pb.z - pa.z,
        r = a.c.raiz.rotation.y;
      const lon = dx * Math.cos(r) - dz * Math.sin(r);
      const lat = -(dx * Math.sin(r) + dz * Math.cos(r));
      if (Math.abs(lon) >= 11 || Math.abs(lat) >= 2.4 || a.c.erro || b.c.erro) continue;
      // Vai encostar: pede para tirar o pé já (a mola leva uns 0,5 s).
      a.c.atrasoAlvo = Math.max(
        a.c.atrasoAlvo ?? 0,
        Math.min(
          6,
          (a.c.atrasoAlvo ?? 0) +
            Math.min(0.4, 11 - Math.abs(lon)) *
              (Math.abs(lat) < 1.9 ? 1 : 0.3) *
              Math.min(3, dtCorrida * 60),
        ),
      );
      if (Math.abs(lon) >= 5.6 || Math.abs(lat) >= 2.1) continue;
      const la = linhaEm(a.s) + a.c.lado,
        lb = linhaEm(b.s) + b.c.lado;
      let lado = la >= lb ? 1 : -1;
      const lim2 = meiaEm(a.s) - 1.3;
      if (Math.abs(la + lado * 0.2) > lim2) lado = -lado;
      // Abre de lado empurrando a velocidade de lado (sem pulo de posição).
      if (Math.abs(la + lado) <= lim2)
        a.c.vl = Math.max(
          -LADO_POR_SEGUNDO,
          Math.min(LADO_POR_SEGUNDO, (a.c.vl ?? 0) + lado * Math.min(1.5, 30 * dtCorrida)),
        );
      moverCarro(a.c, a.s - (a.c.atraso ?? 0), a.lado, a.kmh, 0, null);
    }
  }
  // A hitbox: nada atravessa um carro. Se as molas acima não deram conta (chicane lenta,
  // fila na linha de chegada), separa na hora pelo lado mais curto: encostou de lado, abre
  // de lado o que falta; encostou de frente, quem vem atrás recua o que falta. Como isso
  // roda todo quadro, cada correção é do tamanho do que entrou num quadro (sem pulo).
  for (let i = 1; i < pendentes.length; i += 1) {
    const a = pendentes[i]!;
    for (let vez = 0; vez < 3; vez += 1) {
      const pa = a.c.raiz.position;
      const r = a.c.raiz.rotation.y;
      let pior: { lon: number; lat: number; b: NaPista } | null = null;
      let fundo = 0;
      for (let j = 0; j < i; j += 1) {
        const b = pendentes[j]!;
        const pb = b.c.raiz.position;
        const dx = pb.x - pa.x;
        const dz = pb.z - pa.z;
        if (dx * dx + dz * dz > 64) continue;
        const lon = dx * Math.cos(r) - dz * Math.sin(r);
        const lat = -(dx * Math.sin(r) + dz * Math.cos(r));
        const entrouLon = HITBOX_COMPRIMENTO - Math.abs(lon);
        const entrouLat = HITBOX_LARGURA - Math.abs(lat);
        if (entrouLon <= 0 || entrouLat <= 0) continue;
        const quanto = Math.min(entrouLon, entrouLat);
        if (quanto > fundo) {
          fundo = quanto;
          pior = { lon, lat, b };
        }
      }
      if (!pior) break;
      const entrouLat = HITBOX_LARGURA - Math.abs(pior.lat) + 0.02;
      const entrouLon = HITBOX_COMPRIMENTO - pior.lon + 0.05;
      // De lado: o lado de a (no caminho) se afasta de b, se couber na pista.
      const la = linhaEm(a.s) + a.c.lado;
      const lb = linhaEm(pior.b.s) + pior.b.c.lado;
      const sentido = la >= lb ? 1 : -1;
      const lim = meiaEm(a.s) - 1.3;
      const cabeDeLado = Math.abs(la + sentido * entrouLat) <= lim;
      const cabeOutro = Math.abs(lb - sentido * entrouLat) <= lim;
      // Quem está errando segue o caminho do erro: aí só o de trás tira o pé.
      const errando = Boolean(a.c.erro ?? pior.b.c.erro);
      if (!errando && entrouLat < entrouLon && cabeDeLado) {
        a.c.lado += sentido * usar(a.c, 'folgaDeLado', entrouLat);
        if ((a.c.vl ?? 0) * sentido < 0) a.c.vl = 0;
      } else if (!errando && entrouLat < entrouLon && cabeOutro) {
        // Sem espaço do lado de a (na beira da pista): quem abre é o outro.
        const b = pior.b;
        b.c.lado -= sentido * usar(b.c, 'folgaDeLado', entrouLat);
        if ((b.c.vl ?? 0) * sentido > 0) b.c.vl = 0;
        moverCarro(b.c, b.s - (b.c.atraso ?? 0), b.lado, b.kmh, 0, null);
      } else {
        a.c.atraso = (a.c.atraso ?? 0) + usar(a.c, 'folga', entrouLon);
        a.c.atrasoAlvo = Math.max(a.c.atrasoAlvo ?? 0, a.c.atraso);
        a.c.va = Math.min(0, a.c.va ?? 0);
      }
      moverCarro(a.c, a.s - (a.c.atraso ?? 0), a.lado, a.kmh, 0, null);
    }
  }
}

// Leve e celular: 30 quadros por segundo (gasta metade e não esquenta).
const LIMITE_30 = FPS_ALVO === 30;
let ultimoTelao = -10;
let posDoFocoAntes = 0;
let posDoFocoK = -1;
// Alto e ultra: o rival que chega perto da câmera troca, uma vez, para o modelo completo
// (o mesmo do seu carro). Um de cada vez, sem travar o quadro.
/** Os adesivos de cada carro: o modelo leve e o completo usam os mesmos. */
const adesivosProntos = new Map<string, Adesivos>();
/** A pintura e os adesivos da garagem (de quem tiver), por cima do carro da equipe. */
function pintarComoNaGaragem(
  raiz: THREE.Object3D,
  modelo: string,
  {
    pintura,
    adesivos,
  }: { pintura?: string | null | undefined; adesivos?: string | null | undefined },
) {
  const decalques = decalquesDeTexto(adesivos);
  if (!pintura && !decalques) return;
  let colados: Adesivos | undefined;
  if (adesivos && decalques) {
    colados = adesivosProntos.get(adesivos) ?? criarAdesivos(decalques);
    adesivosProntos.set(adesivos, colados);
  }
  pintarVeiculo(raiz, {
    tinta: pintura ? tintaDoCarro(pintura, modelo as ModeloDoSite) : null,
    paleta: paletaDaPintura(pintura),
    adesivos: colados,
  });
}
// ---------- replay ----------
/** O relógio da corrida de verdade enquanto o replay está na tela (null: sem replay). */
let aoVivo: number | null = null;
/** Leva a cena para outra hora. Num pulo, cada carro nasce de novo no lugar, sem mola esticada. */
function irPara(t: number) {
  const andou = t - relogio;
  relogio = t;
  if (andou >= 0 && andou < 0.5) {
    dtCorrida = andou;
    return;
  }
  dtCorrida = 0;
  for (const c of todos) esquecerOQuadro(c);
}
/** O carro mudou de lugar de uma vez: as molas e os riscos do quadro anterior não valem mais. */
function esquecerOQuadro(c: Carro3D) {
  riscar(c, SEM_RODAS, false);
  for (const chave of DO_QUADRO_ANTERIOR) Reflect.deleteProperty(c, chave);
}
const DO_QUADRO_ANTERIOR = [
  'sAnterior',
  'sAlvoAntes',
  'vNoCaminho',
  'vlRumo',
  'rumoAnterior',
  'rumoF',
  'giroF',
  'p3',
  'atraso',
  'atrasoAlvo',
  'va',
  'desvio',
  'kmhAntes',
  'gLong',
  'zebra',
] as const;
{
  const corrida = () => ({ voltas: VOLTAS, tempoDaVolta: circuito.tempoDaVolta, mapa });
  fonteDoReplay.aoVivo = () => (eu ? [trechoAoVivo(corrida(), carroEmFoco().k, relogio)] : []);
  fonteDoReplay.melhores = () =>
    eu ? trechosDaCorrida(corrida(), VOCE, (k) => todos.some((c) => c.k === k)) : [];
  REPLAY.naCena = (k) => todos.some((c) => c.k === k);
}

// ---------- drone, capacete e beira da pista ----------
const drone = criarDrone(
  veiculoDoModelo(MEU_MODELO).camera.corrida.livre.distancia /
    veiculoDoModelo('mcl40').camera.corrida.livre.distancia,
);
const cabecaDoPiloto = novaCabeca();
/** O plano que a câmera está filmando: mudou, ela começa do zero. */
let planoDaCamera = '';
let tripe = new THREE.Vector3();
const vizinhos: THREE.Vector3[] = [];
/** Põe a câmera no lugar e devolve a lente; null: não é uma destas. */
function camerasDeTransmissao(cam: ReturnType<typeof cameraDoQuadro>, foco: Carro3D, dt: number) {
  const chave = `${cam}|${foco.k}|${REPLAY.corte}|${pedidosDoDrone.vez}`;
  const cortou = chave !== planoDaCamera;
  planoDaCamera = chave;
  const v = foco.kmh / 3.6;
  const forcas = {
    gLado: (v * v * Math.tan(foco.esterco)) / EIXOS / 9.81,
    gReta: foco.gLong ?? 0,
  };
  const { position: p } = foco.raiz;
  if (cam === 'drone') {
    if (cortou) drone.decolar(comecoDoVoo());
    vizinhos.length = 0;
    for (const c of todos) if (c !== foco && c.raiz.visible) vizinhos.push(c.raiz.position);
    const vista = drone.voar(
      {
        x: p.x,
        y: p.y,
        z: p.z,
        rumo: foco.rumoF ?? foco.raiz.rotation.y,
        kmh: foco.kmh,
        ...forcas,
      },
      espacoDoDrone(foco.sAnterior ?? 0, foco.noPit, vizinhos),
      dt,
      calmo,
    );
    camera.position.copy(vista.posicao);
    camera.up.copy(vista.cima);
    camera.lookAt(vista.olha);
    return vista.fov;
  }
  if (cam === 'beira') {
    if (cortou) {
      // Fincada onde o lance acontece (ou no meio do que o plano mostra).
      const { trecho, plano } = REPLAY;
      const quando = trecho?.instante ?? ((plano?.de ?? relogio) + (plano?.ate ?? relogio)) / 2;
      const la = posicaoNoRelogio(VOLTAS, foco.k, quando, circuito.tempoDaVolta, mapa);
      tripe = lugarNaBeira(la.progresso * COMPRIMENTO);
    }
    camera.position.copy(tripe);
    camera.up.set(0, 1, 0);
    camera.lookAt(olhar.copy(p).setY(p.y + 0.3));
    return lenteDaBeira(tripe.distanceTo(p), camera.aspect);
  }
  if (cam === 'capacete') {
    if (cortou) Object.assign(cabecaDoPiloto, novaCabeca());
    const c = mexerCabeca(
      cabecaDoPiloto,
      {
        ...forcas,
        esterco: foco.esterco,
        zebra: (foco.zebra ?? 0) * Math.sin(foco.ondaDaZebra ?? 0),
      },
      dt,
      calmo,
    );
    const { pos, olha, fov } = POSES.capacete;
    const { matrixWorld } = foco.raiz;
    camera.position
      .copy(pos)
      .add(balanco.set(c.frente, c.cima, 0))
      .applyMatrix4(matrixWorld);
    camera.up.set(0, 1, 0).applyAxisAngle(PARA_A_FRENTE, -c.deita).transformDirection(matrixWorld);
    olhar.copy(olha).sub(pos).applyAxisAngle(PARA_CIMA, c.vira);
    olhar.y -= c.abaixa * olhar.length();
    camera.lookAt(olhar.add(pos).applyMatrix4(matrixWorld));
    return fov;
  }
  return null;
}
/** No replay cada voo começa num ponto da volta em torno do carro; no lance, do alto: os dois cabem. */
function comecoDoVoo() {
  const { trecho, plano } = REPLAY;
  // Ao vivo, cada toque no botão do drone começa na vista seguinte.
  if (!plano) return Math.max(0, pedidosDoDrone.vez);
  const lance = trecho?.instante;
  return lance !== undefined && lance > plano.de && lance < plano.ate ? 2.6 : REPLAY.corte % 5;
}
const daqui = new THREE.Vector3();
const dali = new THREE.Vector3();
/** A lente fica aberta isto (s): o fundo corre este tanto atrás do carro. */
const OBTURADOR = 1 / 100;
/** Drone e beira seguem o carro: quanto o fundo anda na tela com a lente aberta. */
function arrastoDoFundo(foco: Carro3D, arrasto: THREE.Vector2) {
  const anda = (foco.kmh / 3.6) * OBTURADOR;
  const rumo = foco.rumoF ?? foco.raiz.rotation.y;
  camera.updateMatrixWorld(true);
  daqui.copy(foco.raiz.position);
  dali.set(Math.cos(rumo) * anda, 0, -Math.sin(rumo) * anda).add(daqui);
  daqui.project(camera);
  dali.project(camera);
  if (daqui.z > 1 || dali.z > 1) arrasto.set(0, 0);
  else arrasto.set((dali.x - daqui.x) / 2, (dali.y - daqui.y) / 2).clampLength(0, 0.07);
}
/** Quem está no carro k: o capacete e o macacão saem daqui. */
function quemPilota(k: number) {
  const carro = DTO.carros[k];
  const noLink = (nome: string) => (k === VOCE ? q.get(nome) : null);
  return {
    capacete: carro?.capacete ?? noLink('capacete'),
    traje: carro?.traje,
    piloto: carro?.piloto?.id,
    pintura: carro?.pintura ?? noLink('pintura'),
  };
}
let trocandoModelo = false;
async function completarPerto() {
  if (trocandoModelo) return;
  const alvo = outros.find(
    (c) =>
      !c.completo && c.raiz.visible && c.raiz.position.distanceToSquared(camera.position) < 2500,
  );
  if (!alvo) return;
  trocandoModelo = true;
  alvo.completo = true;
  try {
    const novo = await montarCarro(
      alvo.modelo,
      0,
      1,
      false,
      'completo',
      DTO.carros[alvo.k]?.kit,
      quemPilota(alvo.k),
    );
    cena.remove(novo.sombra);
    pintarComoNaGaragem(novo.raiz, alvo.modelo, DTO.carros[alvo.k] ?? {});
    const velho = alvo.raiz;
    Object.assign(alvo, {
      raiz: novo.raiz,
      rodas: novo.rodas,
      dianteiras: novo.dianteiras,
      volante: novo.volante,
      maos: novo.maos,
      raioRoda: novo.raioRoda,
      altura: novo.altura,
    });
    vestirCarro(alvo);
    alvo.raiz.position.copy(velho.position);
    alvo.raiz.rotation.copy(velho.rotation);
    alvo.raiz.visible = velho.visible;
    cena.remove(velho);
  } catch {
    // Sem o modelo completo (rede): fica o leve.
  } finally {
    trocandoModelo = false;
  }
}
function quadro(agora: number) {
  // A pista foi embora (o 3D está sendo desmontado): o laço para aqui.
  if (VISUAL.limpo) return;
  if (!GRAVAR && LIMITE_30 && agora - ultimo < 31) {
    requestAnimationFrame(quadro);
    return;
  }
  // Escondido na tela da corrida (vista de cima): fica vivo, sem desenhar.
  if (!GRAVAR && DA_TELA?.visivel && !DA_TELA.visivel()) {
    ultimo = agora;
    simulacaoAgora()?.barramento.porCamera(null);
    requestAnimationFrame(quadro);
    return;
  }
  const dt = GRAVAR
    ? Number(q.get('acelera') ?? '1') / 30
    : Math.min(0.05, Math.max(0, agora - ultimo) / 1000);
  if (MEDIR) tempos.push(agora - ultimo);
  ultimo = agora;
  decorrido += dt;
  if (MODO_FOTO.ativo) {
    // Modo foto: a cena congela (a câmera ainda gira em volta do carro).
    dtCorrida = 0;
  } else if (REPLAY.ativo) {
    acompanharVoltas();
    aoVivo ??= relogio;
    if (!DA_TELA) {
      aoVivo = Math.min(aoVivo + dt, FIM_DAS_VOLTAS);
      REPLAY.andar(dt);
    }
    if (REPLAY.ativo) irPara(REPLAY.relogio);
  } else if (DA_TELA) {
    acompanharVoltas();
    if (aoVivo !== null) {
      aoVivo = null;
      irPara(DA_TELA.relogio());
    }
    const antes = relogio;
    relogio = DA_TELA.relogio();
    // Quanto a corrida andou neste quadro (0 em pausa, 8× no 8×).
    dtCorrida = Math.max(0, Math.min(2, relogio - antes));
  } else {
    if (aoVivo !== null) irPara(aoVivo);
    aoVivo = null;
    const antes = relogio;
    relogio = Math.min(relogio + dt, FIM_DAS_VOLTAS);
    dtCorrida = relogio - antes;
    propria?.receberVoltas(VOLTAS);
    propria?.sincronizar(
      { t: relogio, limite: FIM_DAS_VOLTAS, velocidade: 1, pausado: dtCorrida === 0 },
      carroEmFoco().k,
      agora,
    );
  }
  const fisica = MODO === 'corrida' && replayNaFisica() ? simulacaoAgora() : null;
  let meuNaFisica: CarroNaSimulacao | null = null;
  pontosDoMini.length = 0;

  let kmh = 0;
  let limitador = 0;
  let parado = false;
  let textoPos: string;
  let textoVolta: string;
  let asaAberta = false;
  let bateria: number | null = null;
  if (MODO === 'corrida') {
    const Q = quadroDaCorrida(DTO, VOLTAS, relogio, pista, mapa, { voce: VOCE });
    ultimoQuadro = Q;
    const noPit = new Set<number>();
    const planos: PlanosNoPit = new Map();
    const minhaParada = PARADAS[VOCE]!.find(
      (x) => relogio >= x.entrada - 30 && relogio <= x.saida + 30,
    );
    acharPitPop(minhaParada);
    PARADAS.forEach((lista, k) => {
      for (const parada of lista) {
        if (relogio < parada.entrada - 12) continue;
        if (relogio < parada.entrada) {
          naRampaDoPit(k, parada.volta, planoDe(k, parada), planos, noPit);
          continue;
        }
        if (relogio > parada.saida + 40) continue;
        // A sua saída do box é a da equipe (o minigame): o carro fica até ela liberar.
        const plano = planoAgora(k, parada, minhaParada);
        avisarPlano(k, parada, plano);
        if (relogio > plano.saida && plano.largou !== Infinity) {
          naRampaDoPit(k, parada.volta, plano, planos, noPit);
          continue;
        }
        const onde = ondeNoPit3D(plano, relogio);
        planos.set(k, { onde, plano });
        if (onde.x > PIT_DE && onde.x < PIT_ATE) noPit.add(k);
      }
    });
    // (Corridas de antes não trazem o lado de cada carro: aí quem escolhe é o piloto do 3D.)
    const peloMotor = VOLTAS.some((volta) => volta.carros.some((carro) => carro.lados));
    const lados = ladosDoQuadro(Q, noPit);
    const pendentes: NaPista[] = [];
    for (const c of todos) {
      const qc = Q.carros[c.k]!;
      pneusDoCarro(c, qc.composto, qc.desgaste);
      const parada = planos.get(c.k);
      const naFisica = fisica?.carroEm(c.k, relogio) ?? null;
      const limite = parada?.onde.limitador ? LANE.limite * 3.6 : 0;
      // Já na pista outra vez: a partir da borda quem manda é a física, junto com os outros carros.
      const voltou = naFisica && !naFisica.noPit && parada && parada.onde.x > 0;
      if (parada && noPit.has(c.k) && !voltou) {
        const { onde, plano } = parada;
        c.p3 = (plano.volta - 1) * COMPRIMENTO + onde.x;
        moverCarro(c, 0, 0, onde.v * 3.6, dt, {
          x: onde.x,
          box: plano.box,
          fila: plano.fila,
        });
        if (c === eu) {
          kmh = onde.v * 3.6;
          limitador = limite;
          parado = onde.parado;
        }
      } else if (naFisica) {
        // A física manda: o mesmo lugar, lado e velocidade do 2D.
        c.p3 = naFisica.distancia;
        c.v3 = naFisica.velocidade;
        const erro = Q.posicoes[c.k]?.deslize;
        c.erro = erro
          ? { cena: encenar(erro), fora: foraNoDeslize({ N, curvaLisa }, erro) }
          : undefined;
        const lado = ladoNaCena(c, c.p3, naFisica.lateralOffset) - linhaEm(c.p3);
        moverCarro(c, c.p3, lado, naFisica.speed, dt, null, naFisica);
        if (c === eu) {
          kmh = naFisica.speed;
          asaAberta = qc.drs === 'aberto';
          meuNaFisica = naFisica;
        }
      } else if (parada) {
        // A caminho do pit lane, ou já fora dele alcançando a corrida: na pista, como os outros.
        const { onde, plano } = parada;
        c.p3 = (plano.volta - 1) * COMPRIMENTO + onde.x;
        c.v3 = onde.v;
        pendentes.push({
          c,
          s: c.p3,
          lado: peloMotor ? 0 : (lados.get(c.k) ?? 0),
          kmh: onde.v * 3.6,
        });
        if (c === eu) kmh = onde.v * 3.6;
      } else {
        // O 2D anda cada setor no seu tempo: na troca de setor a velocidade dá um degrau de 1–3%.
        // Aqui o carro segue o quadro com a velocidade contínua (erro de posição < 1 m).
        const h = 0.05;
        const p2 = qc.progresso * COMPRIMENTO;
        const depois = posicaoNoRelogio(VOLTAS, c.k, relogio + h, circuito.tempoDaVolta, mapa);
        const p2b = depois.progresso * COMPRIMENTO;
        // Velocidade pela diferença centrada de ±0,3 s: sem atraso na freada, degrau espalhado em 0,6 s.
        const w = 0.3;
        const pa =
          posicaoNoRelogio(VOLTAS, c.k, relogio - w, circuito.tempoDaVolta, mapa).progresso *
          COMPRIMENTO;
        const pb =
          posicaoNoRelogio(VOLTAS, c.k, relogio + w, circuito.tempoDaVolta, mapa).progresso *
          COMPRIMENTO;
        const v2 = (pb - pa) / (2 * w);
        if (c.p3 === undefined || Math.abs(p2 - c.p3) > 25 || p2b === p2) {
          c.p3 = p2;
          c.v3 = v2;
        } else {
          c.v3 = v2;
          c.p3 += c.v3 * dtCorrida;
          c.p3 += (p2 - c.p3) * Math.min(1, 3 * dtCorrida);
        }
        // km/h de verdade: o perfil com a média do trecho que o carro está andando agora.
        // No grid a posição não traz noTempo: usa o progresso (antes virava NaN e o carro e a
        // câmera dele sumiam numa tela preta).
        const agoraNo = Q.posicoes[c.k];
        const rate =
          (depois.noTempo !== undefined && agoraNo?.noTempo !== undefined
            ? depois.noTempo - agoraNo.noTempo
            : depois.progresso - (agoraNo?.progresso ?? 0)) / h;
        const kmhCalc = qc.ativo ? pista.velocidadeNaVolta(qc.fracao, COMPRIMENTO * 3.6 * rate) : 0;
        const kmhReal = Number.isFinite(kmhCalc) ? Math.max(0, kmhCalc) : 0;
        // No grid: na vaga pintada (lado alternado, 2,9 m do meio), entrando aos poucos no
        // traçado depois da largada. O lado do 2D é o oposto do 3D (y da tela = z do mundo).
        const g = Q.posicoes[c.k]?.noGrid ?? 0;
        const naVaga = g ? -Math.sign(g) * LADO_DA_VAGA_3D - linhaEm(c.p3) : 0;
        const doQuadro =
          peloMotor && agoraNo ? ladoPeloMotor(agoraNo, c.p3) : (lados.get(c.k) ?? 0);
        const lado = Math.abs(g) * naVaga + (1 - Math.abs(g)) * doQuadro;
        const erro = agoraNo?.deslize;
        c.erro = erro
          ? { cena: encenar(erro), fora: foraNoDeslize({ N, curvaLisa }, erro) }
          : undefined;
        if (qc.ativo)
          pendentes.push({
            c,
            s: c.p3,
            lado,
            kmh: kmhReal,
            ...(Math.abs(g) > 0.3 ? { devagar: true } : {}),
          });
        else moverCarro(c, c.p3, 0, 0, dt, null);
        if (c === eu) {
          // O velocímetro mostra o km/h do quadro (quadro.ts), o MESMO número do 2D.
          // O kmhReal (ritmo do trecho) só move rodas e marchas.
          kmh = qc.ativo ? qc.kmh : 0;
          asaAberta = qc.drs === 'aberto';
        }
      }
      pontosDoMini.push({
        x: qc.ponto[0],
        y: qc.ponto[1],
        cor: CORES[c.k] ?? '#fff',
        eu: c === eu,
      });
    }
    resolverPista(pendentes, dt, peloMotor);
    // Rivais: só os que estão perto aparecem (os outros não pesam na placa de vídeo).
    const focado = carroEmFoco();
    for (const c of outros) {
      let d = (Q.carros[c.k]!.progresso - Q.carros[focado.k]!.progresso) * COMPRIMENTO;
      d = (((d % COMPRIMENTO) + COMPRIMENTO * 1.5) % COMPRIMENTO) - COMPRIMENTO / 2;
      // Quem quebrou ou bateu fica onde parou, até os fiscais tirarem.
      const naCena = Q.carros[c.k]!.ativo || Q.posicoes[c.k]?.parado;
      c.raiz.visible = Boolean(naCena) && d > -VER_ATRAS && d < VER_FRENTE;
      c.sombra.visible = c.raiz.visible;
    }
    for (const c of todos)
      if (c.raiz.visible)
        mostrarAsa(
          c.raiz,
          asaQuebradaEm(VOLTAS, c.k, Math.floor(Q.carros[c.k]!.progresso) + 1, relogio),
        );
    if (QUALIDADE.completoPerto) void completarPerto();
    // Pontos do 2D de todos (para o mini-mapa), não só dos que têm modelo.
    for (const qc of Q.carros)
      if (!outros.some((c) => c.k === qc.indice) && qc.indice !== VOCE)
        pontosDoMini.push({
          x: qc.ponto[0],
          y: qc.ponto[1],
          cor: CORES[qc.indice] ?? '#fff',
          eu: false,
        });
    textoPos = `P${Q.carros[VOCE]!.posicao}`;
    textoVolta = `VOLTA ${Math.min(TOTAL, Q.volta)}/${TOTAL}`;
    atualizarTorre(Q, focado.k, TOTAL, circuito.tempoDaVolta, INFO_DO_CARRO, decorrido);
    const focoNaFisica = fisica?.carroEm(focado.k, relogio);
    bateria = focoNaFisica ? focoNaFisica.bateria * 100 : Q.carros[focado.k]!.bateria;
    overtakeNoFoco = focoNaFisica?.ersAtivo ?? false;
    // Telões (a cada segundo) e o público: pula na largada e quando o carro em foco ganha posição.
    if (decorrido - ultimoTelao > 1) {
      ultimoTelao = decorrido;
      atualizarTeloes(
        textoVolta,
        [...Q.carros]
          .sort((a, b) => a.posicao - b.posicao)
          .map((c) => ({
            texto: (DTO.carros[c.indice]?.piloto?.sigla ?? `#${c.indice + 1}`).toUpperCase(),
            cor: CORES[c.indice] ?? '#fff',
          })),
      );
    }
    const largou = relogio - largadaDe(0);
    if (largou > 0 && largou < 8) empolgar(1.5);
    const posDoFoco = Q.carros[focado.k]!.posicao;
    if (posDoFocoAntes && posDoFoco < posDoFocoAntes && focado.k === posDoFocoK) empolgar(4);
    posDoFocoAntes = posDoFoco;
    posDoFocoK = focado.k;
    equipeNoBox(minhaParada);
    fumacaNoBox(dt);
  } else if (DA_TELA?.classificacao) {
    // Classificação do jogo: cada carro onde a tela diz (sessao-na-pista.ts), igual ao 2D.
    const sessao = DA_TELA.classificacao();
    const pendentes: NaPista[] = [];
    const focado = carroEmFoco();
    const focoNaPista = sessao.carros[focado.k];
    for (const c of todos) {
      const r = sessao.carros[c.k];
      if (!r) {
        // No box: o seu à mostra na frente da garagem; os outros não aparecem.
        if (!c.noPit) esquecerOQuadro(c);
        c.raiz.visible = c.sombra.visible = c === focado;
        const garagem = lugarDoBox(LANE, boxDaEquipe(EQUIPES, DTO.carros[c.k]!.equipe));
        moverCarro(c, 0, 0, 0, dt, { x: garagem, box: garagem });
        if (c === focado) parado = true;
        continue;
      }
      // Saiu do box ou recomeçou a volta: vem de outro lugar da pista.
      if (c.noPit || Math.abs((c.p3 ?? 0) - r.progresso * COMPRIMENTO) > 400) esquecerOQuadro(c);
      c.p3 = r.progresso * COMPRIMENTO;
      pendentes.push({ c, s: c.p3, lado: 0, kmh: r.kmh });
      if (c === focado) kmh = r.kmh;
      const d = focoNaPista ? (r.progresso - focoNaPista.progresso) * COMPRIMENTO : Infinity;
      const perto = (((d % COMPRIMENTO) + COMPRIMENTO * 1.5) % COMPRIMENTO) - COMPRIMENTO / 2;
      c.raiz.visible = c.sombra.visible =
        c === focado || (perto > -VER_ATRAS && perto < VER_FRENTE);
    }
    resolverPista(pendentes, dt);
    sessao.carros.forEach((r, k) => {
      if (!r) return;
      const [x, y] = pista.pontoEm(fracao(r.progresso));
      pontosDoMini.push({ x, y, cor: CORES[k] ?? '#fff', eu: k === VOCE });
    });
    textoPos = sessao.posicao;
    textoVolta = sessao.volta;
  } else {
    // Classificação: a sessão inteira, todo mundo na pista ao mesmo tempo.
    const pendentes: NaPista[] = [];
    const naPistaAgora = new Map<number, Extract<NaSessao, { tipo: 'pista' }>>();
    for (const c of todos) {
      const r = naSessao(c.k, relogio);
      if (!r) {
        c.raiz.visible = c.sombra.visible = false;
        continue;
      }
      c.raiz.visible = c.sombra.visible = true;
      if (r.tipo === 'pista') {
        naPistaAgora.set(c.k, r);
        continue;
      }
      // No box (parado) ou no pit lane, no limitador.
      const x = r.tipo === 'box' ? r.garagem : r.u;
      const kmhPit = r.tipo === 'box' ? 0 : r.kmh;
      delete c.p3;
      moverCarro(c, 0, 0, kmhPit, dt, { x, box: r.garagem, fundo: r.fundo });
      if (c === eu) {
        kmh = kmhPit;
        parado = kmhPit < 0.5;
        limitador = r.tipo === 'pit' && kmhPit > 1 && x < LANE.desliga ? LANE.limite * 3.6 : 0;
      }
      const [mx, my] = pista.pontoEm((((x / COMPRIMENTO) % 1) + 1) % 1);
      pontosDoMini.push({ x: mx, y: my, cor: CORES[c.k] ?? '#fff', eu: c === eu });
    }
    // Quem está devagar abre a linha quando vem alguém em volta rápida até 250 m atrás:
    // vai para o lado de FORA da próxima curva e deixa o de dentro livre.
    const rapidos = [...naPistaAgora.values()].filter((r) => r.fase === 'rapida').map((r) => r.s);
    for (const c of todos) {
      const r = naPistaAgora.get(c.k);
      if (!r) continue;
      const devagar = r.fase !== 'rapida';
      let lado = 0;
      if (devagar) {
        const vem = rapidos.some((s2) => {
          const d = (((r.s - s2) % COMPRIMENTO) + COMPRIMENTO) % COMPRIMENTO;
          return d > 1 && d < 250;
        });
        const dentro = DENTRO[idx(r.s)] || (c.k % 2 ? 1 : -1);
        if (vem) lado = -dentro * (meiaEm(r.s) - 2) - linhaEm(r.s);
      }
      pendentes.push({
        c,
        s: r.s,
        lado: devagar ? lado : 0,
        kmh: r.kmh,
        devagar: devagar && lado !== 0,
      });
      if (c === eu) kmh = r.kmh;
      const [x, y] = pista.pontoEm((((r.s / COMPRIMENTO) % 1) + 1) % 1);
      pontosDoMini.push({ x, y, cor: CORES[c.k] ?? '#fff', eu: c === eu });
    }
    resolverPista(pendentes, dt);
    // Painel: sessão, posição provisória e o tempo que falta.
    const nome = ['Q1', 'Q2', 'Q3'][SESSAO]!;
    const falta = Math.max(0, DURACAO_Q - relogio);
    const relogioQ = `${Math.floor(falta / 60)}:${String(Math.floor(falta % 60)).padStart(2, '0')}`;
    const tabela = melhoresAte(relogio);
    const minha = tabela.findIndex((x) => x.k === eu.k);
    const tenho = tabela[minha] && Number.isFinite(tabela[minha].tempo);
    textoPos = tenho ? `${nome} · P${minha + 1}` : nome;
    const eu3 = naSessao(eu.k, relogio);
    if (eu3?.tipo === 'pista' && eu3.fase === 'rapida') {
      const T = eu3.T;
      const passou = Math.max(0, eu3.passou);
      const delta = passou * (1 - MELHOR_Q / T);
      textoVolta = `${fmt(passou)} · ${delta <= 0.0005 ? 'MELHOR' : '+' + delta.toFixed(3)}`;
      const setor = Math.min(2, Math.floor((passou / T) * 3));
      el('setores').innerHTML = [0, 1, 2]
        .map(
          (k) =>
            `<i class="${k < setor ? (T <= MELHOR_Q ? 'roxo' : 'amarelo') : k === setor ? 'agora' : ''}"></i>`,
        )
        .join('');
    } else if (eu3?.tipo === 'pista' && eu3.fase === 'saida') {
      textoVolta = `VOLTA DE SAÍDA · ${relogioQ}`;
      el('setores').innerHTML = '';
    } else if (
      falta <= 0 ||
      (eu3?.tipo === 'pista' && eu3.fase === 'desacelerando') ||
      (eu3?.tipo === 'pit' && !eu3.saindo) ||
      (eu3?.tipo === 'box' && tenho)
    ) {
      const T = tabela[minha]?.tempo ?? Infinity;
      const corte =
        falta > 0
          ? ''
          : RES.eliminados.includes(eu.k)
            ? 'FORA'
            : SESSAO < 2
              ? 'PASSA'
              : minha === 0
                ? 'POLE!'
                : '';
      textoVolta = Number.isFinite(T)
        ? `${fmt(T)} · P${minha + 1} ${corte}${falta > 0 ? ' · ' + relogioQ : ''}`
        : relogioQ;
    } else {
      textoVolta = `SAINDO DO BOX · ${relogioQ}`;
    }
  }
  VISUAL.particulas(dt);
  if (meuNaFisica) acompanharCambio(meuNaFisica.gear, dt);
  else if (!parado) cambio(kmh, dt);
  else marcha = 1;

  // A câmera (e a luz e a sombra) vão no carro em foco.
  const foco = carroEmFoco();
  const visual = VISUAL.quadro;
  visual.dt = dt;
  visual.decorrido = decorrido;
  visual.foco = foco.raiz;
  visual.kmhDoFoco = foco.kmh ?? 0;
  visual.noTunel = noTunel(foco.sAnterior ?? 0);
  visual.exposicao = MODO_FOTO.ativo ? MODO_FOTO.exposicao : 1;
  VISUAL.animar();
  avisoDoClima(CLIMA.aviso, INGLES);

  // Câmera: presa no carro (com a subida e a descida), balanço só pelo que o carro faz.
  const cam = cameraDoQuadro();
  const pose = POSES[cam === 'beira' ? 'chase' : cam];
  const aceleracao = (kmh - kmhAnterior) / 3.6 / Math.max(dt, 1e-3);
  kmhAnterior = kmh;
  const lateral = (eu.esterco / 3.5) * (kmh / 3.6) ** 2;
  rolagem +=
    ((calmo ? 0 : Math.max(-0.05, Math.min(0.05, lateral * 0.0012))) - rolagem) *
    Math.min(1, dt * 4);
  // Força de aceleração (g): a cabeça vai para trás quando acelera e para a frente na freada,
  // e cada troca de marcha dá um tranco curto (como na câmera onboard).
  gLong += (Math.max(-6, Math.min(2.5, aceleracao / 9.81)) - gLong) * Math.min(1, dt * 6);
  tranco *= Math.exp(-dt * 12);
  const cabecaAlvo = calmo ? 0 : Math.max(-0.09, Math.min(0.18, -gLong * 0.035)) + tranco * 0.035;
  cabeca += (cabecaAlvo - cabeca) * Math.min(1, dt * 7);
  arfagem +=
    ((calmo ? 0 : Math.max(-0.04, Math.min(0.03, aceleracao * 0.0012))) - arfagem) *
    Math.min(1, dt * 4);
  const rpmAgora = rpmAgoraDe(kmh) / RPM_MAX;
  giro += dt * (20 + 45 * rpmAgora);
  // Vibração do motor: cresce com o giro (não só com a velocidade).
  const tremor =
    calmo || (cam !== 'cockpit' && cam !== 'halo' && cam !== 'tcam') || foco !== eu
      ? 0
      : (0.0012 + 0.004 * rpmAgora * rpmAgora) * Math.sin(giro) * Math.sin(giro * 1.7);
  foco.raiz.updateMatrixWorld(true);
  // O balanço da cabeça é do seu carro (a física dele); nos outros, a câmera vai firme.
  const doOutro = foco !== eu;
  const lente = camerasDeTransmissao(cam, foco, dt);
  // Nos olhos do piloto, o capacete dele não pode aparecer por dentro.
  const nosOlhos = cam === 'cockpit' || cam === 'capacete';
  for (const c of todos) if (c.maos) c.maos.cabeca.visible = !(nosOlhos && c === foco);
  if (lente !== null) {
    // Drone, capacete e beira da pista: já estão no lugar.
  } else if (cam === 'livre') {
    const { posicao, centro } = orbita.pose(foco.raiz, dt);
    camera.position.copy(posicao);
    camera.up.set(0, 1, 0);
    camera.lookAt(centro);
  } else if (cam === 'chase') {
    const r = foco.raiz;
    let alvo = r.rotation.y;
    if (
      camDeTras.k !== foco.k ||
      camDeTras.corte !== REPLAY.corte ||
      !Number.isFinite(camDeTras.rumo)
    ) {
      camDeTras.rumo = alvo;
      camDeTras.vel = 0;
      camDeTras.y = r.position.y;
      camDeTras.k = foco.k;
      camDeTras.corte = REPLAY.corte;
    }
    while (alvo - camDeTras.rumo > Math.PI) alvo -= Math.PI * 2;
    while (alvo - camDeTras.rumo < -Math.PI) alvo += Math.PI * 2;
    // Mola criticamente amortecida (~0,25 s para alcançar o carro). O atraso mostrado é
    // limitado de forma suave (tanh, até ~13°): sem trava dura, que dava tranco na curva.
    const w = calmo ? 30 : 10;
    const acc = w * w * (alvo - camDeTras.rumo) - 2 * w * camDeTras.vel;
    camDeTras.vel += acc * Math.min(dt, 0.05);
    camDeTras.rumo += camDeTras.vel * Math.min(dt, 0.05);
    const limite = 0.22;
    const atraso = limite * Math.tanh((alvo - camDeTras.rumo) / limite);
    // Altura: acompanha subidas e descidas, mas sem o quique do carro.
    camDeTras.y += (r.position.y - camDeTras.y) * Math.min(1, dt * 10);
    // Em 4× ou 8× a ladeira passa rápido demais para a mola: o atraso tem limite (25 cm), senão
    // o carro sai do quadro por cima ou por baixo.
    camDeTras.y = r.position.y + 0.25 * Math.tanh((camDeTras.y - r.position.y) / 0.25);
    giroDaCamera.setFromAxisAngle(PARA_CIMA, alvo - atraso);
    baseDaCamera.set(r.position.x, camDeTras.y, r.position.z);
    camera.position.copy(pose.pos).applyQuaternion(giroDaCamera).add(baseDaCamera);
    camera.up.set(0, 1, 0);
    camera.lookAt(olhar.copy(pose.olha).applyQuaternion(giroDaCamera).add(baseDaCamera));
  } else if (cam === 'tcam' || cam === 'halo') {
    // Câmeras presas no carro (no santantônio e em cima do halo): firmes nele. Quem inclina e
    // balança é o mundo, como na transmissão.
    camera.position.copy(pose.pos).applyMatrix4(foco.raiz.matrixWorld);
    camera.up.set(0, 1, 0).transformDirection(foco.raiz.matrixWorld);
    camera.lookAt(olhar.copy(pose.olha).applyMatrix4(foco.raiz.matrixWorld));
  } else {
    camera.position
      .copy(pose.pos)
      .add(balanco.set(doOutro ? 0 : cabeca, tremor, 0))
      .applyMatrix4(foco.raiz.matrixWorld);
    camera.up
      .set(0, 1, 0)
      .applyAxisAngle(PARA_A_FRENTE, doOutro ? 0 : rolagem)
      .transformDirection(foco.raiz.matrixWorld);
    camera.lookAt(
      olhar
        .copy(pose.olha)
        .add(balanco.set(0, doOutro ? 0 : arfagem * 10 - (calmo ? 0 : tranco * 0.06), 0))
        .applyMatrix4(foco.raiz.matrixWorld),
    );
  }
  // Na sua parada (com a câmera no seu carro): a câmera vai, sem corte, para o box e volta
  // quando o carro sai.
  const noBox = MODO === 'corrida' && foco === eu ? camerasNoBox(dt) : 0;
  if (!noBox) LUZ_DO_BOX.acesa = 0;
  // Campo de visão abre com a velocidade e mais um pouco enquanto acelera forte.
  if (MODO === 'corrida' && !calmo) {
    const { kmh: kmhDoFoco = kmh, gLong: gDoFoco = 0 } = foco;
    const carro = { kmh: kmhDoFoco, gLong: gDoFoco, overtake: overtakeNoFoco };
    sensacao = sentir(sensacao, carro, dt, dt > 0 ? dtCorrida / dt : 1);
    // Quase não se vê: milímetros e centésimos de grau, só enquanto freia forte.
    const treme = noBox || cam === 'livre' || dtCorrida <= 0 ? 0 : sensacao.freada;
    if (treme > 0.01) {
      const [tx, ty] = tremida(decorrido);
      camera.position.y += 0.004 * treme * ty;
      camera.rotateX(0.0011 * treme * ty);
      camera.rotateZ(0.0009 * treme * tx);
    }
  }
  const fovDoCarro =
    lente ??
    pose.fov +
      (cam === 'livre' ? 0 : sensacao.fov) +
      (calmo ? 0 : (kmh / 340) * 4 + Math.max(0, gLong) * 2.2 - Math.max(0, -gLong) * 0.4);
  const fov = fovDoCarro + (cameraDoBox.fov - fovDoCarro) * noBox;
  if (Math.abs(camera.fov - fov) > 0.05) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
  // Livre 360°: sem borrão de velocidade (é a câmera de olhar o carro).
  visual.borrao = MODO_FOTO.ativo
    ? MODO_FOTO.borrao
    : calmo || cam === 'livre' || cam === 'drone' || cam === 'beira'
      ? 0
      : Math.max(0, (kmh - 120) / 220) + Math.max(0, gLong) * 0.08;
  if (calmo || MODO_FOTO.ativo || dtCorrida <= 0 || (cam !== 'drone' && cam !== 'beira'))
    visual.arrasto.set(0, 0);
  else arrastoDoFundo(foco, visual.arrasto);
  VISUAL.seguirCamera();
  // Por último: o volante já está onde a corrida (ou a parada no box) o deixou.
  for (const c of todos) moverMaos(c, camera.position, dt, c === eu ? marcha : undefined);

  const rpm = rpmAgoraDe(kmh);
  escrever('kmh', String(Math.round(kmh)));
  escrever('rpm', String(Math.round(rpm / 50) * 50));
  medida('ers', '--ers', Math.max(0, Math.min(1, (bateria ?? 0) / 100)));
  esconder('ers', bateria === null || UMA_MARCHA);
  esconder('ers-texto', bateria === null || UMA_MARCHA);
  esconder('marcha', UMA_MARCHA);
  escrever('marcha', limitador ? 'L' : kmh < 1 ? 'N' : String(marcha));
  medida('leds', '--rpm', Math.max(0, Math.min(1, (rpm - 9000) / (RPM_MAX - 9000))));
  el('asa').classList.toggle('aberta', asaAberta);
  esconder('asa', MODO !== 'corrida' || veiculoDoModelo(MEU_MODELO).categoria === 'KART');
  esconder('lim', !limitador);
  escrever('lim', `LIMITADOR ${Math.round(limitador)}`);
  escrever('volta', textoVolta);
  escrever('pos', textoPos);
  const nomeDoFoco =
    foco === eu ? '' : (DTO.carros[foco.k]?.piloto?.sigla ?? `#${foco.k + 1}`).toUpperCase();
  const etiquetaDoFoco = el('foco');
  if (etiquetaDoFoco.textContent !== nomeDoFoco) {
    etiquetaDoFoco.textContent = nomeDoFoco;
    etiquetaDoFoco.hidden = !nomeDoFoco;
  }
  escrever('cam', NOME_DA_CAMERA[cam]);
  if (document.body.dataset.camera !== cam) document.body.dataset.camera = cam;
  pintarTela(eu, kmh, Boolean(limitador));
  desenharMini(pontosDoMini);

  desenharPitPop(noBox);
  if (!GRAVAR) ajustarQualidade(agora);
  camaraValida();
  if (fisica) {
    const { x, y, z } = camera.position;
    // O barramento mede no chão da pista: a altura é a partir de onde o carro está.
    fisica.barramento.porCamera({ x, y: y - alturaEm(foco.sAnterior ?? 0), z });
  }
  VISUAL.preparar();
  if (MODO === 'corrida') atualizarEtiquetas(camera, outros, foco.k, INFO_DO_CARRO);
  VISUAL.desenhar(dt);
  salvarSePedido(() => VISUAL.desenhar(0, false));
  if (MEDIR) medir();
  if (!GRAVAR) requestAnimationFrame(quadro);
}

// Última pose boa da câmera: se algo calcular NaN, a tela repete o quadro anterior em vez
// de ficar preta (e o carro volta assim que o número fica bom).
const camaraBoa = {
  p: new THREE.Vector3(0, 30, 0),
  q: new THREE.Quaternion(),
  fov: 60,
  tem: false,
};
function camaraValida() {
  const P = camera.position,
    Q = camera.quaternion;
  // Um só número inválido estraga a soma inteira.
  const ok = Number.isFinite(P.x + P.y + P.z + Q.x + Q.y + Q.z + Q.w + camera.fov);
  if (ok) {
    camaraBoa.p.copy(P);
    camaraBoa.q.copy(Q);
    camaraBoa.fov = camera.fov;
    camaraBoa.tem = true;
    return;
  }
  if (camaraBoa.tem) {
    P.copy(camaraBoa.p);
    Q.copy(camaraBoa.q);
    camera.fov = camaraBoa.fov;
  } else {
    P.set(0, 30, 0);
    Q.identity();
    camera.fov = 60;
  }
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}

let medido = false;
function medir() {
  if (medido || decorrido < 10) return;
  medido = true;
  const t = tempos.slice(-300).sort((a, b) => a - b);
  const mediaMs = t.reduce((a, b) => a + b, 0) / t.length;
  (window as unknown as { MEDIDA: unknown }).MEDIDA = {
    fps: +(1000 / mediaMs).toFixed(1),
    msMedia: +mediaMs.toFixed(1),
    msP95: +t[Math.floor(t.length * 0.95)]!.toFixed(1),
    chamadas: renderer.info.render.calls,
    triangulos: renderer.info.render.triangles,
  };
}

(async () => {
  relogio = MODO === 'corrida' || DA_TELA ? relogioInicial() : INICIO_Q;
  const montar = async (k: number) => {
    const modelo = k === VOCE ? MEU_MODELO : modeloDoCarro(DTO.carros[k]!);
    const noLink = (nome: string) => (k === VOCE ? q.get(nome) : null);
    const kit = DTO.carros[k]?.kit ?? noLink('kit');
    const c = (await montarCarro(
      modelo,
      0,
      1,
      k === VOCE,
      undefined,
      kit,
      quemPilota(k),
    )) as Carro3D;
    Object.assign(c, { k, modelo, alvoLado: 0, noPit: false, kmh: 0, v3: 0 });
    // A pintura da garagem (a sua e a de quem mais tiver uma), como na garagem.
    pintarComoNaGaragem(c.raiz, modelo, {
      pintura: DTO.carros[k]?.pintura ?? noLink('pintura'),
      adesivos: DTO.carros[k]?.adesivos ?? noLink('adesivos'),
    });
    vestirCarro(c);
    return c;
  };
  const meuK = MODO === 'corrida' || DA_TELA ? VOCE : 0;
  // Todos os 21 rivais (modelo leve); no PC fraco só os que largam perto de você.
  const quantos = Math.min(QUALIDADE.rivais, DTO.carros.length - 1);
  const perto = [...DTO.carros.keys()]
    .filter((k) => k !== meuK)
    .sort((a, b) => Math.abs(a - meuK) - Math.abs(b - meuK))
    .slice(0, quantos);
  // O seu carro primeiro; os modelos dos rivais já baixam junto, em paralelo (cada modelo uma vez).
  const meu = montar(meuK);
  const rivais = Promise.all(perto.map((k) => meu.then(() => montar(k))));
  for (const k of perto) void baixar(modeloDoCarro(DTO.carros[k]!), 'leve').catch(() => {});
  eu = await meu;
  outros.push(...(await rivais));
  todos.push(eu, ...outros);
  const Q0 =
    MODO === 'corrida' ? quadroDaCorrida(DTO, VOLTAS, relogio, pista, mapa, { voce: VOCE }) : null;
  marcha = marchaCerta(Q0?.carros[VOCE]?.kmh ?? naVoltaRapida3D(0, relogio)?.kmh ?? 120);
  if (MODO === 'corrida') montarEquipeDoBox();
  await fotosChegaram();
  if (VISUAL.limpo) return;
  hud.hidden = false;
  // Compila os materiais e desenha um quadro ainda atrás da tela de carregamento: sombra,
  // lente e texturas sobem para a placa agora, e a primeira imagem não engasga.
  compilarTudo();
  VISUAL.desenhar(0, false);
  document.body.dataset.pronto = '1';
  DA_TELA?.aoFicarPronto?.(todos.map((c) => c.k));
  ultimo = performance.now();
  if (GRAVAR) (window as unknown as { passo: () => void }).passo = () => quadro(performance.now());
  else requestAnimationFrame(quadro);
})();

(window as unknown as { DBG: unknown }).DBG = {
  visual: VISUAL,
  perfil: PERFIL_VISUAL,
  get qualidade() {
    return { escala: escalaAgora, degrau, media: escalaAutomatica.media };
  },
  THREE,
  cena,
  camera,
  renderer,
  compositor,
  get eu() {
    return eu;
  },
  outros,
  focar: (k: number | null) => (focoK = k),
  poses: POSES,
  replay: REPLAY,
  verDeNovo,
  verMelhores,
  sairDoReplay,
  X,
  Z,
  N,
  NX,
  NZ,
  MEIA,
  curvaLisa,
  LINHA_LISA,
  COMPRIMENTO,
  PASSO,
  kmhEm,
  LXs,
  LZs,
  quadro,
  LIVRE,
  ATE,
  MURO,
  TEM_MURO,
  M,
  DOIS,
  ZEBRA,
  BRITA,
  ALTURA,
  PONTE,
  CHAO,
  PERFIL,
  PERFIL_ANTIGO,
  VOLTAS,
  DTO,
  SESSOES,
  PARADAS,
  get pit() {
    return equipeDoBox;
  },
  pista,
  circuito,
  planoDe,
  LANE,
  PIT_DE,
  PIT_ATE,
  MEIA_EM,
  pitDist,
  pitFora,
  pitSeparado,
  posicaoNoRelogio,
  mapa,
  get relogio() {
    return relogio;
  },
  set relogio(v: number) {
    relogio = v;
  },
  get Q() {
    return ultimoQuadro;
  },
  get marcha() {
    return marcha;
  },
  noPitLane,
  ondeNoPit3D,
  naVoltaRapida3D,
  alturaEm,
};
