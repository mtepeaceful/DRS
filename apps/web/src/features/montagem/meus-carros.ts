import {
  type AcertoDoCarro,
  ANO_PADRAO,
  carroMontadoSchema,
  type CarroMontadoDTO,
  completarVagas,
  type EscaladosDTO,
  escaladosSchema,
  type Categoria,
  decalquesDeTexto,
  type DecalquesDTO,
  decalquesParaTexto,
  ehCarroDeBau,
  ehSuaPintura,
  idDoCartao,
  organizarGaragem,
  LIMITE_DE_CARROS,
  soComOQueTem,
  usarAntigo,
} from '@drs/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CHAVE_DA_GARAGEM,
  gravarGaragemNaConta,
  lerGaragemDaConta,
  useUsuario,
} from '../conta/api';
import {
  type Ajustes,
  deParametros,
  type EquipeDaGaragem,
  type Montagem,
  paraParametros,
  textoDoAcerto,
} from './catalogo';

const CHAVE = 'drs:meus-carros';

/**
 * Os carros que a pessoa guardou, um por vaga (até LIMITE_DE_CARROS), e qual
 * deles fica exposto no perfil. O mesmo formato vale no navegador e na conta.
 */
export interface MeusCarros {
  vagas: (CarroMontadoDTO | null)[];
  exposto: number | null;
  /** A vaga que corre em cada liga (sem: o jogo escolhe). */
  escalados?: EscaladosDTO | undefined;
}

function vazia(): MeusCarros {
  return { vagas: Array.from({ length: LIMITE_DE_CARROS }, () => null), exposto: null };
}

function lerMeusCarros(): MeusCarros {
  try {
    const salvo: unknown = JSON.parse(localStorage.getItem(CHAVE) ?? 'null');

    if (!salvo || typeof salvo !== 'object') {
      return vazia();
    }

    const { vagas, exposto, escalados } = salvo as Partial<MeusCarros>;
    const lidas = vazia().vagas.map((_, indice) => {
      const lido = carroMontadoSchema.safeParse(Array.isArray(vagas) ? vagas[indice] : null);
      if (!lido.success) return null;
      // Sem conta não há baú: o que é prêmio não fica no carro.
      return lido.data.godMode ? lido.data : soComOQueTem(lido.data, null);
    });
    const primeiro = lidas.findIndex(Boolean);
    const valido = typeof exposto === 'number' && lidas[exposto] ? exposto : null;

    const escala = escaladosSchema.safeParse(escalados);

    return completarVagas({
      vagas: lidas,
      exposto: valido ?? (primeiro === -1 ? null : primeiro),
      ...(escala.success ? { escalados: escala.data } : {}),
    });
  } catch {
    return vazia();
  }
}

function gravar(carros: MeusCarros) {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(carros));
    window.dispatchEvent(new Event(CHAVE));
  } catch {
    // Sem armazenamento (aba anônima, por exemplo): nada fica salvo.
  }
}

/** O carro da garagem no formato que vai para o perfil. */
export function carroDaMontagem(
  nome: string,
  equipe: EquipeDaGaragem,
  montagem: Montagem,
  tinta: string | null,
  volante: string | null,
  godMode = false,
  ajustes: Ajustes = {},
  acerto: AcertoDoCarro | null = null,
  decalques: DecalquesDTO | null = null,
  capacete: string | null = null,
  nomeDaPintura: string | null = null,
): CarroMontadoDTO {
  // Os ajustes (ajuste-reta=100) vão junto com as peças; só valem no god mode.
  const parametros = paraParametros(equipe, montagem, tinta, volante, godMode ? ajustes : {});
  // Pelo texto do link: o carro guardado fica com os mesmos números do endereço.
  const adesivos = decalquesDeTexto(decalquesParaTexto(decalques));
  const pecas: Record<string, string> = {};

  for (const [chave, valor] of parametros) {
    if (chave !== 'equipe' && chave !== 'pintura' && chave !== 'volante' && chave !== 'acerto') {
      pecas[chave] = valor;
    }
  }

  return {
    versao: 1,
    nome: nome.trim().slice(0, 30) || equipe.nome,
    base: { ano: ANO_PADRAO, equipe: equipe.id },
    pecas,
    pintura: parametros.get('pintura'),
    volante: parametros.get('volante'),
    ...(godMode ? { godMode: true as const } : {}),
    ...(acerto ? { acerto } : {}),
    ...(adesivos ? { decalques: adesivos } : {}),
    ...(capacete ? { capacete } : {}),
    ...(nomeDaPintura && ehSuaPintura(parametros.get('pintura')) ? { nomeDaPintura } : {}),
  };
}

/** O endereço da garagem que abre este carro. */
export function parametrosDoCarro(carro: CarroMontadoDTO) {
  const parametros = new URLSearchParams({ equipe: carro.base.equipe, ...carro.pecas });

  if (carro.pintura) parametros.set('pintura', carro.pintura);
  if (carro.pintura && carro.nomeDaPintura) {
    parametros.set('nome-da-pintura', carro.nomeDaPintura);
  }
  if (carro.volante) parametros.set('volante', carro.volante);
  const adesivos = decalquesParaTexto(carro.decalques);
  if (adesivos) parametros.set('adesivos', adesivos);
  if (carro.capacete) parametros.set('capacete', carro.capacete);
  if (carro.acerto) parametros.set('acerto', textoDoAcerto(carro.acerto));

  return parametros;
}

/** Equipe, peças, pintura e volante de um carro guardado, já conferidos. */
export function montagemDoCarro(carro: CarroMontadoDTO) {
  return deParametros(parametrosDoCarro(carro), carro.godMode === true, ehCarroDeBau(carro.carro));
}

/**
 * Guarda o carro na vaga; o primeiro carro guardado já fica exposto, e
 * `expor` põe este no perfil no lugar do outro (numa mudança só).
 */
function comCarro(
  atual: MeusCarros,
  vaga: number,
  carro: CarroMontadoDTO,
  expor = false,
): MeusCarros {
  const vagas = [...atual.vagas];
  vagas[vaga] = carro;

  return { ...atual, vagas, exposto: expor ? vaga : (atual.exposto ?? vaga) };
}

function comExposto(atual: MeusCarros, vaga: number): MeusCarros {
  return atual.vagas[vaga] ? { ...atual, exposto: vaga } : atual;
}

function semCarro(atual: MeusCarros, vaga: number): MeusCarros {
  const vagas = [...atual.vagas];
  vagas[vaga] = null;
  const exposto = atual.exposto === vaga ? vagas.findIndex(Boolean) : atual.exposto;

  // completarVagas tira da escala o carro que saiu.
  return completarVagas({ ...atual, vagas, exposto: exposto === -1 ? null : exposto });
}

/** Põe o carro na primeira vaga livre e no perfil. Sem vaga, nada muda. */
function comNovoExposto(atual: MeusCarros, carro: CarroMontadoDTO): MeusCarros {
  const ja = organizarGaragem(atual).doCartao.get(idDoCartao(carro));
  const vaga = ja ?? atual.vagas.indexOf(null);
  if (vaga === -1) return atual;
  return ja === undefined ? comCarro(atual, vaga, carro, true) : comExposto(atual, vaga);
}

/** Os carros deste navegador entram nas vagas livres da conta. */
function juntarNaConta(conta: MeusCarros, navegador: MeusCarros): MeusCarros {
  const vagas = [...conta.vagas];

  for (const carro of navegador.vagas) {
    const livre = vagas.indexOf(null);

    if (carro && livre !== -1) {
      vagas[livre] = carro;
    }
  }

  const primeiro = vagas.findIndex(Boolean);

  return { ...conta, vagas, exposto: conta.exposto ?? (primeiro === -1 ? null : primeiro) };
}

function useCarrosDoNavegador() {
  const [carros, setCarros] = useState(lerMeusCarros);

  useEffect(() => {
    const reler = () => setCarros(lerMeusCarros());
    window.addEventListener(CHAVE, reler);
    window.addEventListener('storage', reler);
    return () => {
      window.removeEventListener(CHAVE, reler);
      window.removeEventListener('storage', reler);
    };
  }, []);

  return carros;
}

/**
 * Os carros da pessoa: na conta, para quem entrou; neste navegador, para
 * quem não entrou. Ao entrar, os carros do navegador sobem para as vagas
 * livres da conta.
 */
export function useMeusCarros() {
  const usuario = useUsuario();
  const conectado = Boolean(usuario.data);
  const queryClient = useQueryClient();
  const doNavegador = useCarrosDoNavegador();
  const daConta = useQuery({
    queryKey: CHAVE_DA_GARAGEM,
    // Garagem guardada quando o limite era 2 chega com vagas a menos.
    queryFn: async () => completarVagas(await lerGaragemDaConta()),
    enabled: conectado,
    staleTime: 60_000,
  });
  const salvar = useMutation({
    mutationFn: gravarGaragemNaConta,
    // Nada muda na tela antes de a conta aceitar: um carro recusado (base não
    // liberada, peça não comprada) não pode aparecer na vaga e depois sumir.
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: CHAVE_DA_GARAGEM });
    },
    onSuccess: (guardada) => {
      queryClient.setQueryData(CHAVE_DA_GARAGEM, completarVagas(guardada));
    },
  });
  const migrou = useRef(false);
  const { mutate, mutateAsync } = salvar;

  useEffect(() => {
    if (!conectado) {
      migrou.current = false;
      return;
    }
    if (!daConta.data || migrou.current) return;
    migrou.current = true;

    if (doNavegador.vagas.some(Boolean)) {
      mutate(juntarNaConta(daConta.data, doNavegador), {
        onSuccess: () => gravar(vazia()),
      });
    }
  }, [conectado, daConta.data, doNavegador, mutate]);

  const carros = conectado ? (daConta.data ?? vazia()) : doNavegador;
  /** Na conta, a promessa só cumpre quando o servidor aceita (e rejeita com o erro dele). */
  const mudar = useCallback(
    async (proxima: (atual: MeusCarros) => MeusCarros) => {
      if (conectado) {
        const atual = queryClient.getQueryData<MeusCarros>(CHAVE_DA_GARAGEM) ?? vazia();
        await mutateAsync(proxima(atual));
      } else {
        gravar(proxima(lerMeusCarros()));
      }
    },
    [conectado, mutateAsync, queryClient],
  );

  return {
    ...carros,
    naConta: conectado,
    // Enquanto a sessão não responde, ainda não dá para saber se há carro na conta.
    carregando: usuario.isPending || (conectado && daConta.isPending),
    erro: salvar.error,
    guardar: useCallback(
      (vaga: number, carro: CarroMontadoDTO, expor = false) =>
        mudar((atual) => comCarro(atual, vaga, carro, expor)),
      [mudar],
    ),
    // O erro destes aparece na Minha garagem (erro, acima); a promessa não precisa de quem a espere.
    expor: useCallback(
      (vaga: number) => void mudar((atual) => comExposto(atual, vaga)).catch(() => undefined),
      [mudar],
    ),
    tirar: useCallback(
      (vaga: number) => void mudar((atual) => semCarro(atual, vaga)).catch(() => undefined),
      [mudar],
    ),
    /** O nome novo do carro desta vaga. Peças, pintura e coleção não mudam. */
    renomear: useCallback(
      (vaga: number, nome: string) =>
        mudar((atual) => {
          const carro = atual.vagas[vaga];
          return carro ? comCarro(atual, vaga, { ...carro, nome }) : atual;
        }),
      [mudar],
    ),
    /** O carro desta vaga passa a correr por você na liga. */
    escalar: useCallback(
      (vaga: number, liga: Categoria) =>
        void mudar((atual) => ({
          ...atual,
          escalados: { ...atual.escalados, [liga]: vaga },
        })).catch(() => undefined),
      [mudar],
    ),
    /** Um repetido de "Carros antigos" passa a ser o do cartão. */
    usarEsteAntigo: useCallback(
      (vaga: number) => void mudar((atual) => usarAntigo(atual, vaga)).catch(() => undefined),
      [mudar],
    ),
    /** O carro ganho vai para o perfil, num toque. */
    exporDaColecao: useCallback(
      (carro: CarroMontadoDTO) => mudar((atual) => comNovoExposto(atual, carro)),
      [mudar],
    ),
    /**
     * Um carro da coleção entra numa vaga livre para ser personalizado, sem mexer no perfil
     * nem em quem corre. Devolve a vaga dele (-1: a garagem está cheia).
     */
    guardarDaColecao: useCallback(
      async (carro: CarroMontadoDTO) => {
        const { vagas } = queryClient.getQueryData<MeusCarros>(CHAVE_DA_GARAGEM) ?? carros;
        const atual = { ...carros, vagas };
        const ja = organizarGaragem(atual).doCartao.get(idDoCartao(carro));
        if (ja !== undefined) return ja;
        const livre = vagas.indexOf(null);
        if (livre !== -1) await mudar((atual) => comCarro(atual, livre, carro));
        return livre;
      },
      [mudar, queryClient, carros],
    ),
    /**
     * Um carro da coleção passa a correr pela pessoa na liga dele, sem sair do perfil quem
     * está lá. Devolve a vaga do carro (-1: a garagem está cheia).
     */
    correrCom: useCallback(
      async (carro: CarroMontadoDTO, liga: Categoria) => {
        let vaga = -1;
        await mudar((atual) => {
          const ja = organizarGaragem(atual).doCartao.get(idDoCartao(carro));
          vaga = ja ?? atual.vagas.indexOf(null);
          if (vaga === -1) return atual;
          const nova = ja === undefined ? comCarro(atual, vaga, carro) : atual;
          return { ...nova, escalados: { ...nova.escalados, [liga]: vaga } };
        });
        return vaga;
      },
      [mudar],
    ),
    /** Desfaz uma exclusão: o carro volta para a vaga, e para o perfil se estava exposto. */
    restaurar: useCallback(
      (vaga: number, carro: CarroMontadoDTO, estavaExposto: boolean) =>
        mudar((atual) => {
          // Se a vaga já foi usada de novo, o carro volta para a primeira livre.
          const destino = atual.vagas[vaga] === null ? vaga : atual.vagas.indexOf(null);
          if (destino === -1) return atual;
          const vagas = [...atual.vagas];
          vagas[destino] = carro;
          return { ...atual, vagas, exposto: estavaExposto ? destino : (atual.exposto ?? destino) };
        }).catch(() => undefined),
      [mudar],
    ),
  };
}
