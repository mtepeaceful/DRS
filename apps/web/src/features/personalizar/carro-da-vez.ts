import {
  ANO_PADRAO,
  carroPorId,
  type CarroMontadoDTO,
  decalquesDeTexto,
  type DecalquesDTO,
  decalquesParaTexto,
  ehSuaPintura,
  kitConferido,
  montarDaColecao,
  nomeDaPinturaLimpo,
  nomeDoCarro,
  organizarGaragem,
} from '@drs/contracts';
import { useMemo } from 'react';
import { useLocation, useSearchParams } from 'react-router';
import { deParametros, equipePorId } from '../montagem/catalogo';
import {
  carroDaMontagem,
  montagemDoCarro,
  parametrosDoCarro,
  type useMeusCarros,
} from '../montagem/meus-carros';
import { carroDaGaragem } from '../oficina/carro-da-garagem';
import type { Visual } from './edicao';

type MeusCarros = ReturnType<typeof useMeusCarros>;

export interface CarroDaVez {
  /** Muda só quando a pessoa abre outro carro (e não ao salvar este). */
  chave: string;
  /** A vaga em que ele está guardado, ou null se ainda não está em nenhuma. */
  vaga: number | null;
  carro: CarroMontadoDTO;
  lido: NonNullable<ReturnType<typeof montagemDoCarro>>;
}

/** O que outra tela manda ao abrir esta. */
export interface EstadoDaTela {
  /** A vaga do carro que está no endereço. */
  vaga?: number | null;
  /** O id de um cosmético para já pôr no carro (saiu de um baú). */
  usar?: string;
}

/** O veículo da coleção (`kart-padrao`), ou null no F1 de 2026 da equipe. */
export const veiculoDoCarro = ({ carro }: CarroMontadoDTO) => carro?.replace(/^carro:/, '') ?? null;

function textoDo(carro: CarroMontadoDTO) {
  const parametros = parametrosDoCarro(carro);
  // O endereço da garagem não leva estes dois, mas eles também são o carro.
  if (carro.carro) parametros.set('carro', carro.carro);
  if (carro.kit) parametros.set('kit', carro.kit);
  if (carro.traje) parametros.set('traje', carro.traje);
  parametros.sort();
  return parametros.toString();
}

/**
 * O carro que a tela edita: o do endereço (vindo da garagem), o de uma vaga
 * (`?vaga=2`) ou, sem nada, o que está exposto no perfil.
 */
export function useCarroDaVez(meus: MeusCarros, godMode: boolean): CarroDaVez {
  const [parametros] = useSearchParams();
  const estado = useLocation().state as EstadoDaTela | null;
  const texto = parametros.toString();
  const { vagas, exposto, escalados } = meus;

  return useMemo(() => {
    const pedidos = new URLSearchParams(texto);
    const { doCartao } = organizarGaragem({ vagas, exposto, escalados });
    let doEndereco = deParametros(pedidos, godMode);

    // `?carro=senna-mp4-4`: o cartão da garagem de um carro ainda de fábrica.
    const pedidoNaColecao = carroPorId(`carro:${pedidos.get('carro') ?? ''}`);
    if (pedidoNaColecao) {
      const guardado = doCartao.get(pedidoNaColecao.id);
      const daVaga = guardado === undefined ? null : vagas[guardado];
      const lidoDaVaga = daVaga && montagemDoCarro(daVaga);
      if (guardado !== undefined && daVaga && lidoDaVaga) {
        return { chave: `vaga:${guardado}`, vaga: guardado, carro: daVaga, lido: lidoDaVaga };
      }
      const equipe = equipePorId(pedidoNaColecao.equipe ?? null);
      const carro: CarroMontadoDTO = equipe
        ? {
            versao: 1,
            nome: `F1 2026 ${equipe.nome}`,
            base: { ano: ANO_PADRAO, equipe: equipe.id },
            pecas: {},
            pintura: null,
            volante: null,
          }
        : { ...montarDaColecao(pedidoNaColecao), nome: nomeDoCarro(pedidoNaColecao).slice(0, 30) };
      const lido = montagemDoCarro(carro);
      if (lido) return { chave: `carro:${pedidoNaColecao.id}`, vaga: null, carro, lido };
    }

    if (doEndereco) {
      // Um link que só troca a pintura ou o volante não desfaz as peças do cartão.
      const doMesmo = doCartao.get(`carro:f1-2026-${doEndereco.equipe.id}`);
      const base = doMesmo === undefined ? null : vagas[doMesmo];
      if (base && !base.carro) {
        const juntos = parametrosDoCarro(base);
        if (pedidos.has('pintura')) juntos.delete('nome-da-pintura');
        for (const [chave, valor] of pedidos) juntos.set(chave, valor);
        doEndereco = deParametros(juntos, godMode) ?? doEndereco;
      }

      const {
        equipe,
        montagem,
        tinta,
        volante,
        ajustes,
        acerto,
        decalques,
        capacete,
        nomeDaPintura,
      } = doEndereco;
      const montar = (nome: string) =>
        carroDaMontagem(
          nome,
          equipe,
          montagem,
          tinta,
          volante,
          godMode,
          ajustes,
          acerto,
          decalques,
          capacete,
          nomeDaPintura,
        );
      const pedida = estado?.vaga ?? null;
      const igual = vagas.findIndex((carro) => carro && textoDo(carro) === textoDo(montar('')));
      // O endereço só descreve F1 de 2026: nunca toma a vaga de um carro da coleção.
      const daVaga = pedida === null ? null : vagas[pedida];
      const vaga =
        daVaga && !daVaga.carro
          ? pedida
          : igual !== -1
            ? igual
            : base && !base.carro
              ? (doMesmo ?? null)
              : null;
      const carro = montar((vaga !== null && vagas[vaga]?.nome) || `F1 2026 ${equipe.nome}`);
      return { chave: `endereco:${texto}`, vaga, carro, lido: doEndereco };
    }

    const numero = Number(pedidos.get('vaga')) - 1;
    const escolhido = vagas[numero];
    const lido = escolhido && montagemDoCarro(escolhido);
    if (escolhido && lido) return { chave: `vaga:${numero}`, vaga: numero, carro: escolhido, lido };

    const garagem = carroDaGaragem({ vagas, exposto });
    // `?volante=ferrari` (da página do volante) entra no carro do perfil.
    const volante = pedidos.get('volante');
    if (volante) {
      const carro = { ...garagem.carro, volante };
      const lido = montagemDoCarro(carro);
      if (lido) {
        return {
          chave: `volante:${volante}`,
          vaga: garagem.guardado ? garagem.vaga : null,
          carro,
          lido,
        };
      }
    }
    return {
      chave: 'garagem',
      vaga: garagem.guardado ? garagem.vaga : null,
      carro: garagem.carro,
      lido: garagem.lido,
    };
  }, [texto, estado?.vaga, vagas, exposto, escalados, godMode]);
}

/** O carro com a aparência que está na tela, pronto para guardar. */
export function comOVisual(
  carro: CarroMontadoDTO,
  {
    nome: nomeNovo,
    pecas,
    volante,
    acerto,
    pintura,
    nomeDaPintura,
    decalques,
    kit,
    capacete,
    traje,
  }: Visual,
  godMode: boolean,
): CarroMontadoDTO {
  // Pelo texto do link: o carro guardado fica com os mesmos números do endereço.
  const adesivos = decalquesDeTexto(decalquesParaTexto(decalques));
  const novo: CarroMontadoDTO = {
    ...carro,
    nome: nomeNovo.trim().slice(0, 30) || carro.nome,
    pecas,
    volante,
    pintura,
    ...(godMode ? { godMode: true as const } : {}),
  };
  if (adesivos) novo.decalques = adesivos;
  else delete novo.decalques;
  if (kit) novo.kit = kit;
  else delete novo.kit;
  // O nome é da pintura da pessoa: as prontas já têm o delas.
  const nome = ehSuaPintura(pintura) ? nomeDaPinturaLimpo(nomeDaPintura) : null;
  if (nome) novo.nomeDaPintura = nome;
  else delete novo.nomeDaPintura;
  if (capacete) novo.capacete = capacete;
  else delete novo.capacete;
  if (traje) novo.traje = traje;
  else delete novo.traje;
  if (acerto) novo.acerto = acerto;
  else delete novo.acerto;
  return novo;
}

/** O carro da tela é igual ao que está guardado na vaga. */
export function igualAoGuardado(
  carro: CarroMontadoDTO,
  guardado: CarroMontadoDTO | null | undefined,
) {
  return (
    Boolean(guardado) &&
    carro.nome === guardado?.nome &&
    textoDo(carro) === textoDo(guardado as CarroMontadoDTO)
  );
}

const CHAVE_DO_RASCUNHO = 'drs:rascunho-do-visual';

interface Rascunho {
  /** O carro como estava guardado: se ele mudou, o rascunho não vale mais. */
  de: string;
  nome?: string;
  pecas?: Record<string, string>;
  volante?: string | null;
  acerto?: Visual['acerto'];
  pintura: string | null;
  nomeDaPintura?: string | null;
  adesivos: string | null;
  kit?: string | null;
  capacete?: string | null;
  traje?: string | null;
}

/** As mudanças não salvas deste carro nesta aba (ir abrir um baú não as perde). */
export function lerRascunho(carro: CarroMontadoDTO): Visual | null {
  try {
    const lido = JSON.parse(sessionStorage.getItem(CHAVE_DO_RASCUNHO) ?? 'null') as Rascunho | null;
    if (!lido || lido.de !== textoDo(carro)) return null;
    // Pelo carro da garagem: uma pintura que não existe mais sai aqui.
    const parametros = parametrosDoCarro({ ...carro, pintura: lido.pintura });
    const pintura = deParametros(parametros, true)?.tinta ?? null;
    const decalques: DecalquesDTO = decalquesDeTexto(lido.adesivos) ?? {
      semOriginais: false,
      camadas: [],
    };
    return {
      nome: lido.nome ?? carro.nome,
      pecas: lido.pecas ?? carro.pecas,
      volante: lido.volante === undefined ? carro.volante : lido.volante,
      acerto: lido.acerto === undefined ? (carro.acerto ?? null) : lido.acerto,
      pintura,
      nomeDaPintura: lido.nomeDaPintura ?? null,
      decalques,
      kit: kitConferido(veiculoDoCarro(carro), lido.kit),
      capacete: lido.capacete ?? null,
      traje: lido.traje ?? null,
    };
  } catch {
    return null;
  }
}

export function guardarRascunho(carro: CarroMontadoDTO, visual: Visual | null) {
  try {
    if (!visual) {
      sessionStorage.removeItem(CHAVE_DO_RASCUNHO);
      return;
    }
    const rascunho: Rascunho = {
      de: textoDo(carro),
      nome: visual.nome,
      pecas: visual.pecas,
      volante: visual.volante,
      acerto: visual.acerto,
      pintura: visual.pintura,
      nomeDaPintura: visual.nomeDaPintura,
      adesivos: decalquesParaTexto(visual.decalques),
      kit: visual.kit,
      capacete: visual.capacete,
      traje: visual.traje,
    };
    sessionStorage.setItem(CHAVE_DO_RASCUNHO, JSON.stringify(rascunho));
  } catch {
    // Sem armazenamento: as mudanças valem enquanto a tela está aberta.
  }
}
