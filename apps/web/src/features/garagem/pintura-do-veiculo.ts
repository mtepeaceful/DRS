import {
  type Material,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  type Object3D,
} from 'three';
import type { Adesivos } from './decalques';
import type { Paleta } from './paleta';
import { type MaterialPadrao, materiaisDe, padraoDeclarado } from './papeis';
import { aplicarTinta } from './tinta';
import { ACABAMENTOS, type Tinta } from './tintas';

/**
 * A pintura de qualquer veículo por uma porta só. Os carros de 2026 e os
 * históricos trazem as cores desenhadas na textura e passam por tinta.ts, que
 * troca cor por cor. Nos outros modelos MAT_* cada peça tem uma cor: aqui a cor
 * e o acabamento vão direto no material, sem tabela por carro. Os adesivos são os mesmos nos
 * dois casos.
 */

const COR: Partial<Record<MaterialPadrao, keyof Omit<Paleta, 'acabamento'>>> = {
  MAT_BODY_PRIMARY: 'primaria',
  MAT_BODY_SECONDARY: 'secundaria',
  MAT_TRIM: 'detalhes',
};

/** O modelo diz as cores por peça (MAT_*), e não pela textura. */
export function pintaPorPeca(raiz: Object3D) {
  return materiaisDe(raiz).some((material) => {
    const padrao = padraoDeclarado(material);
    return padrao === 'MAT_BODY_PRIMARY' || padrao === 'MAT_BODY_SECONDARY';
  });
}

/** A carroceria tem mais de uma cor desenhada na textura, como nos carros históricos. */
function pintaPelaTextura(raiz: Object3D) {
  return materiaisDe(raiz).some(
    (material) =>
      padraoDeclarado(material)?.startsWith('MAT_BODY') &&
      material instanceof MeshStandardMaterial &&
      material.map,
  );
}

const pintados = new WeakMap<Material, Map<string, Material>>();
/** Cada ajuste no editor é uma cor nova: as mais antigas saem da memória. */
const CORES_GUARDADAS = 24;

function pintado(material: Material, paleta: Paleta): Material {
  const padrao = padraoDeclarado(material);
  const qual = padrao && COR[padrao];
  if (!qual || !(material instanceof MeshStandardMaterial)) {
    return material;
  }
  const ehCorpo = qual !== 'detalhes';
  const acabamento = ehCorpo ? paleta.acabamento : 'padrao';
  const chave = `${paleta[qual]}|${acabamento}`;
  let porCor = pintados.get(material);
  if (!porCor) {
    porCor = new Map();
    pintados.set(material, porCor);
  }
  let pronto = porCor.get(chave);
  if (pronto) {
    return pronto;
  }

  const copia =
    material instanceof MeshPhysicalMaterial ? material.clone() : new MeshPhysicalMaterial();
  if (!(material instanceof MeshPhysicalMaterial)) {
    MeshStandardMaterial.prototype.copy.call(copia, material);
    copia.defines = { STANDARD: '', PHYSICAL: '' };
  }
  copia.color.set(paleta[qual]);
  if (ehCorpo) {
    // A cor de fábrica desenhada na textura mancharia a cor escolhida.
    copia.map = null;
  }
  if (acabamento !== 'padrao') {
    const { metal, aspereza, verniz } = ACABAMENTOS[acabamento];
    copia.metalness = metal;
    copia.roughness = aspereza;
    copia.clearcoat = verniz;
    copia.metalnessMap = null;
    copia.roughnessMap = null;
    if (acabamento === 'iridescente') {
      copia.iridescence = 1;
      copia.iridescenceIOR = 1.8;
      copia.iridescenceThicknessRange = [180, 720];
    }
    if (acabamento === 'diamantado') {
      copia.iridescence = 0.8;
      copia.iridescenceIOR = 2.1;
      copia.iridescenceThicknessRange = [300, 900];
    }
    if (acabamento === 'perolado') {
      copia.iridescence = 0.45;
      copia.iridescenceIOR = 1.3;
      copia.iridescenceThicknessRange = [260, 420];
    }
  }
  if (porCor.size >= CORES_GUARDADAS) {
    // Só sai do mapa: um carro no palco ainda pode estar usando o material.
    const [antiga] = porCor.keys();
    if (antiga !== undefined) porCor.delete(antiga);
  }
  porCor.set(chave, copia);
  pronto = copia;
  return pronto;
}

export interface PinturaDoVeiculo {
  /** Nos carros com textura: a troca de cores da textura (sua-pintura.ts, tintas.ts). */
  tinta?: Tinta | null | undefined;
  /** Nos modelos sem textura na carroceria: as cores por peça (paleta.ts). */
  paleta?: Paleta | null | undefined;
  adesivos?: Adesivos | null | undefined;
}

/** Pinta uma cópia do carro. A malha e os materiais do modelo carregado não mudam. */
export function pintarVeiculo(raiz: Object3D, { tinta, paleta, adesivos }: PinturaDoVeiculo) {
  const porPeca = pintaPorPeca(raiz) && !(tinta && pintaPelaTextura(raiz));
  if (porPeca && paleta) {
    raiz.traverse((objeto) => {
      if (objeto instanceof Mesh) {
        const antes = objeto.material as Material | Material[];
        objeto.material = Array.isArray(antes)
          ? antes.map((material) => pintado(material, paleta))
          : pintado(antes, paleta);
      }
    });
  }
  const daTextura = porPeca ? null : tinta;
  if (daTextura || adesivos) {
    aplicarTinta(raiz, daTextura, adesivos);
  }
}
