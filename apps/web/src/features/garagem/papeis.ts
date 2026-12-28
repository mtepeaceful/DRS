import { type Material, Mesh, type Object3D } from 'three';

/**
 * O que cada material do carro é, seja qual for o nome que veio no arquivo.
 * Um modelo novo deve usar os nomes MAT_*. Um que veio com outros nomes ganha
 * uma tabela na receita dele (veiculo3d.ts). Os 11 carros de 2026 são
 * reconhecidos pelos nomes de fábrica deles.
 *
 * O nome original nunca muda: a troca de textura 4K e a medida das rodas
 * procuram por ele. O padrão fica anotado em `userData.padrao`.
 */
export const MATERIAIS_PADRAO = [
  // Os quatro que todo veículo tem.
  'MAT_BODY_PRIMARY',
  'MAT_BODY_SECONDARY',
  'MAT_TRIM',
  'MAT_TIRE',
  // Só quando o modelo traz separado.
  'MAT_DECALS',
  'MAT_NUMBER',
  'MAT_RIM',
] as const;
export type MaterialPadrao = (typeof MATERIAIS_PADRAO)[number];

/** O que a pintura (tinta.ts) faz com cada parte. */
export type Papel = 'corpo' | 'logos' | 'numero' | 'rodas' | 'carbono';

const PAPEIS: Record<MaterialPadrao, Papel | null> = {
  MAT_BODY_PRIMARY: 'corpo',
  MAT_BODY_SECONDARY: 'corpo',
  // Só recebe adesivos: a asa dianteira e o assoalho são quase todos carbono.
  MAT_TRIM: 'carbono',
  MAT_TIRE: null,
  MAT_DECALS: 'logos',
  MAT_NUMBER: 'numero',
  MAT_RIM: 'rodas',
};

/** O padrão dito pelo próprio modelo (nome MAT_*) ou pela receita; null nos carros de 2026. */
export function padraoDeclarado(material: Material): MaterialPadrao | null {
  const anotado = material.userData.padrao as MaterialPadrao | undefined;
  if (anotado) {
    return anotado;
  }
  // Sem o sufixo que o Blender põe nas cópias: MAT_TRIM.001 → MAT_TRIM.
  const nome = material.name.replace(/\.\d+$/, '');
  return MATERIAIS_PADRAO.find((padrao) => padrao === nome) ?? null;
}

function pelosNomesDe2026(nome: string): MaterialPadrao | null {
  // Carros do Sketchfab: <equipe>_paint. Carros feitos a partir do FW48
  // (Williams, Alpine, Racing Bulls e Haas): chasis e chassis2.
  if (/_paints?\b|_paints?\.|^chasis(\.|$)|^chassis2(\.|$)/.test(nome)) {
    return 'MAT_BODY_PRIMARY';
  }
  if (/_decals?\d*(\.|$)|^decal(\.|$)/.test(nome) && !/(^|_)sw_/.test(nome)) {
    return 'MAT_DECALS';
  }
  if (/_number|^numbers/.test(nome)) {
    return 'MAT_NUMBER';
  }
  if (/_wheel_hub/.test(nome)) {
    return 'MAT_RIM';
  }
  if (/carbon/.test(nome) && !/(^|_)sw_/.test(nome)) {
    return 'MAT_TRIM';
  }
  if (/sidewall|tire|tyre|tread/i.test(nome)) {
    return 'MAT_TIRE';
  }
  return null;
}

export function padraoDo(material: Material): MaterialPadrao | null {
  return padraoDeclarado(material) ?? pelosNomesDe2026(material.name);
}

export function papelDo(material: Material): Papel | null {
  const padrao = padraoDo(material);
  return padrao && PAPEIS[padrao];
}

/** De um nome do arquivo (sem o sufixo .001) para o padrão. */
export type MapaDeMateriais = Readonly<Record<string, MaterialPadrao>>;

export function materiaisDe(raiz: Object3D): Material[] {
  const achados = new Set<Material>();
  raiz.traverse((objeto) => {
    if (objeto instanceof Mesh) {
      for (const material of [objeto.material as Material | Material[]].flat()) {
        achados.add(material);
      }
    }
  });
  return [...achados];
}

/**
 * Anota o padrão de cada material. Devolve os nomes que ninguém reconheceu,
 * para quem importa um modelo saber o que falta na tabela.
 */
export function mapearMateriais(raiz: Object3D, mapa: MapaDeMateriais = {}): string[] {
  const semPadrao: string[] = [];
  for (const material of materiaisDe(raiz)) {
    const padrao = mapa[material.name] ?? mapa[material.name.replace(/\.\d+$/, '')];
    if (padrao) {
      material.userData.padrao = padrao;
    } else if (!padraoDo(material)) {
      semPadrao.push(material.name);
    }
  }
  return semPadrao;
}
