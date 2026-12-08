import {
  ANO_PADRAO,
  carroMontadoSchema,
  type CarroMontadoDTO,
  LIMITE_DE_CARROS,
} from '@drs/contracts';
import { useCallback, useEffect, useState } from 'react';
import { deParametros, type EquipeDaGaragem, type Montagem, paraParametros } from './catalogo';

const CHAVE = 'drs:meus-carros';

/**
 * Os carros que a pessoa guardou, um por vaga (até LIMITE_DE_CARROS), e qual
 * deles fica exposto no perfil. Hoje ficam neste navegador; com a conta de
 * usuário, o mesmo formato sobe para o servidor.
 */
export interface MeusCarros {
  vagas: (CarroMontadoDTO | null)[];
  exposto: number | null;
}

function vazia(): MeusCarros {
  return { vagas: Array.from({ length: LIMITE_DE_CARROS }, () => null), exposto: null };
}

export function lerMeusCarros(): MeusCarros {
  try {
    const salvo: unknown = JSON.parse(localStorage.getItem(CHAVE) ?? 'null');

    if (!salvo || typeof salvo !== 'object') {
      return vazia();
    }

    const { vagas, exposto } = salvo as Partial<MeusCarros>;
    const lidas = vazia().vagas.map((_, indice) => {
      const lido = carroMontadoSchema.safeParse(Array.isArray(vagas) ? vagas[indice] : null);
      return lido.success ? lido.data : null;
    });
    const primeiro = lidas.findIndex(Boolean);
    const valido = typeof exposto === 'number' && lidas[exposto] ? exposto : null;

    return { vagas: lidas, exposto: valido ?? (primeiro === -1 ? null : primeiro) };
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
): CarroMontadoDTO {
  const parametros = paraParametros(equipe, montagem, tinta, volante);
  const pecas: Record<string, string> = {};

  for (const [chave, valor] of parametros) {
    if (chave !== 'equipe' && chave !== 'pintura' && chave !== 'volante') {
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
  };
}

/** O endereço da garagem que abre este carro. */
export function parametrosDoCarro(carro: CarroMontadoDTO) {
  const parametros = new URLSearchParams({ equipe: carro.base.equipe, ...carro.pecas });

  if (carro.pintura) parametros.set('pintura', carro.pintura);
  if (carro.volante) parametros.set('volante', carro.volante);

  return parametros;
}

/** Equipe, peças, pintura e volante de um carro guardado, já conferidos. */
export function montagemDoCarro(carro: CarroMontadoDTO) {
  return deParametros(parametrosDoCarro(carro));
}

export function useMeusCarros() {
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

  const guardar = useCallback((vaga: number, carro: CarroMontadoDTO) => {
    const atual = lerMeusCarros();
    atual.vagas[vaga] = carro;
    // O primeiro carro guardado já fica exposto.
    gravar({ vagas: atual.vagas, exposto: atual.exposto ?? vaga });
  }, []);

  const expor = useCallback((vaga: number) => {
    const atual = lerMeusCarros();
    if (atual.vagas[vaga]) {
      gravar({ ...atual, exposto: vaga });
    }
  }, []);

  const tirar = useCallback((vaga: number) => {
    const atual = lerMeusCarros();
    atual.vagas[vaga] = null;
    const exposto = atual.exposto === vaga ? atual.vagas.findIndex(Boolean) : atual.exposto;
    gravar({ vagas: atual.vagas, exposto: exposto === -1 ? null : exposto });
  }, []);

  return { ...carros, guardar, expor, tirar };
}
