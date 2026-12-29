import { type Material, MeshPhysicalMaterial, MeshStandardMaterial } from 'three';
import { type MaterialPadrao, padraoDeclarado } from './papeis';

/**
 * Os modelos do Sketchfab chegam com quase todos os materiais iguais: sem
 * brilho de metal e com a mesma aspereza (~0,68). No visualizador do Sketchfab
 * o autor acerta isso peça por peça; aqui o acerto é feito pelo nome do
 * material, que segue o mesmo padrão nos 11 carros (<equipe>_paint,
 * <equipe>_decals, <equipe>_carbon1, sidewall, chrome...).
 *
 * - pintura, logos e número: verniz (clearcoat) por cima da tinta, como no
 *   carro de verdade; é ele que faz as faixas de luz do estúdio correrem
 *   pela carenagem;
 * - carbono: verniz mais fosco, que mostra a trama;
 * - pneus: borracha fosca, sem reflexo;
 * - cromados e rodas: metal.
 *
 * Um material com `mapaDeMetal` nos extras do arquivo já diz, na textura, onde é
 * metal e onde é tinta (a prata da Audi, os carros de coleção): fica com os
 * valores do autor e só ganha o verniz.
 *
 * O resto (cockpit, vidro, luzes, telas) fica como veio.
 */
type Acerto =
  | { tipo: 'verniz'; aspereza: number; metal: number; verniz: number; asperezaDoVerniz: number }
  | { tipo: 'padrao'; aspereza: number; metal: number };

const PINTADO: Acerto = {
  tipo: 'verniz',
  aspereza: 0.42,
  metal: 0.08,
  verniz: 0.75,
  asperezaDoVerniz: 0.12,
};

/** Os modelos com os nomes MAT_* (papeis.ts) dizem direto o que cada peça é. */
const ACERTO_DO_PADRAO: Record<MaterialPadrao, Acerto> = {
  MAT_BODY_PRIMARY: PINTADO,
  MAT_BODY_SECONDARY: PINTADO,
  MAT_DECALS: PINTADO,
  MAT_NUMBER: PINTADO,
  MAT_TRIM: { tipo: 'verniz', aspereza: 0.5, metal: 0.1, verniz: 0.5, asperezaDoVerniz: 0.22 },
  MAT_TIRE: { tipo: 'padrao', aspereza: 0.9, metal: 0 },
  MAT_RIM: { tipo: 'padrao', aspereza: 0.32, metal: 0.75 },
};

function acertoDo(nome: string): Acerto | null {
  // Sem o sufixo do Blender: redbull_paint.007 → redbull_paint.
  const base = nome.toLowerCase().replace(/\.\d+$/, '');

  // O volante (sw_decals, rtt_sw_buttons...) fica como veio.
  if (/(^|_)sw(_|$)|steer/.test(base) && !/carbon/.test(base)) {
    return null;
  }
  if (/_paints?$|^chasis$|^chassis2$|_color$|_colordriver$/.test(base)) {
    return PINTADO;
  }
  if (/_decals?\d*$|^decal$|_number_\d+$|^numbers$/.test(base)) {
    return { tipo: 'verniz', aspereza: 0.45, metal: 0.05, verniz: 0.75, asperezaDoVerniz: 0.12 };
  }
  if (/carbon/.test(base)) {
    return { tipo: 'verniz', aspereza: 0.5, metal: 0.1, verniz: 0.5, asperezaDoVerniz: 0.22 };
  }
  if (/sidewall|tire_|tyre_|tread/.test(base)) {
    return { tipo: 'padrao', aspereza: 0.9, metal: 0 };
  }
  if (/^chrome|_wheel_hub$|cockpit_metal/.test(base)) {
    return { tipo: 'padrao', aspereza: 0.32, metal: 0.75 };
  }
  return null;
}

/** Filtragem anisotrópica das texturas do carro. */
export const ANISOTROPIA = 16;

const acertados = new Map<Material, Material>();

/** O material com o acabamento da peça. Cada material do modelo vira um só. */
export function materialRealista(material: Material): Material {
  const pronto = acertados.get(material);
  if (pronto) {
    return pronto;
  }
  if (!(material instanceof MeshStandardMaterial) || material instanceof MeshPhysicalMaterial) {
    return material;
  }

  const padrao = padraoDeclarado(material);
  const acerto = padrao ? ACERTO_DO_PADRAO[padrao] : acertoDo(material.name);
  let novo: MeshStandardMaterial = material;
  const doAutor = material.userData.mapaDeMetal === true;

  if (acerto?.tipo === 'verniz') {
    const fisico = new MeshPhysicalMaterial();
    MeshStandardMaterial.prototype.copy.call(fisico, material);
    fisico.defines = { STANDARD: '', PHYSICAL: '' };
    fisico.clearcoat = acerto.verniz;
    fisico.clearcoatRoughness = acerto.asperezaDoVerniz;
    if (!doAutor) {
      fisico.roughness = acerto.aspereza;
      fisico.metalness = acerto.metal;
    }
    novo = fisico;
  } else if (acerto && !doAutor) {
    novo.roughness = acerto.aspereza;
    novo.metalness = acerto.metal;
  }

  // Logos, linhas finas e a trama do carbono continuam nítidos vistos de
  // lado e de longe: filtragem anisotrópica em todas as texturas da peça (o
  // three limita ao máximo que a placa de vídeo aceita).
  for (const textura of [
    novo.map,
    novo.normalMap,
    novo.roughnessMap,
    novo.metalnessMap,
    novo.aoMap,
    novo.emissiveMap,
  ]) {
    if (textura) {
      textura.anisotropy = ANISOTROPIA;
    }
  }

  // Logos recortados (alphaMode MASK): o recorte usa o antisserrilhado que a
  // tela já faz (MSAA), e a borda do logo sai lisa em vez de em degraus.
  if (novo.alphaTest > 0) {
    novo.alphaToCoverage = true;
  }

  acertados.set(material, novo);
  return novo;
}
