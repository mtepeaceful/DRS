import {
  atributosComEvolucoes,
  capaceteDoCarro,
  type CarroMontadoDTO,
  type InventarioDTO,
} from '@drs/contracts';
import { type ReactNode, useState } from 'react';
import { useIdioma, useTextos } from '../../shared/i18n/idioma';
import { FotoDoCarro } from '../garagem/FotoDoCarro';
import { temWebgl } from '../garagem/suporte';
import { ATRIBUTOS, atributos, notaGeral } from './catalogo';
import { ATRIBUTOS_EN } from './catalogo.en';
import { Montagem3D } from './Montagem3D';
import { pinturaDe } from './pintura-do-carro';
import type { montagemDoCarro } from './meus-carros';
import styles from './MontagemPage.module.css';

const TEXTOS = {
  pt: {
    carro: 'Carro exposto',
    nota: 'Nota geral',
    desempenho: 'Desempenho',
    descricao: (nome: string, equipe: string) => `${nome}, carro montado sobre a ${equipe}.`,
  },
  en: {
    carro: 'Car on show',
    nota: 'Overall rating',
    desempenho: 'Performance',
    descricao: (nome: string, equipe: string) => `${nome}, a car built on the ${equipe}.`,
  },
};

interface Props {
  carro: CarroMontadoDTO;
  lido: NonNullable<ReturnType<typeof montagemDoCarro>>;
  /** Botões embaixo do carro. */
  acoes?: ReactNode;
  /** O que vem depois dos números, no painel ao lado. */
  children?: ReactNode;
  /** Só para o dono: as evoluções das peças entram na nota, como na garagem. */
  inventario?: InventarioDTO | null;
}

/** O carro em 3D (ou a foto, sem 3D) com a nota e os seis números ao lado. */
export function CarroExposto({ carro, lido, acoes, children, inventario = null }: Props) {
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();
  const [modo] = useState(() => (temWebgl() ? ('3d' as const) : ('sem-3d' as const)));
  const { equipe, montagem, tinta, volante, ajustes, decalques } = lido;
  const valores = atributosComEvolucoes(
    atributos(equipe, montagem, carro.godMode === true, ajustes),
    montagem,
    inventario,
  );
  // O capacete e o traje são os do piloto de quem montou o carro.
  const pintura = {
    ...pinturaDe(
      equipe,
      montagem,
      tinta,
      volante,
      decalques,
      carro.carro,
      carro.kit,
      capaceteDoCarro(carro, inventario),
    ),
    traje: carro.traje,
  };

  return (
    <div className={styles.perfil}>
      <section className={styles.vitrine} aria-label={t.carro}>
        {modo === '3d' ? (
          <Montagem3D
            pintura={pintura}
            // Parado: quem gira é a pessoa, arrastando.
            girando={false}
            pilotoAoLado
            descricao={carro.carro ? carro.nome : t.descricao(carro.nome, equipe.nome)}
          />
        ) : (
          <FotoDoCarro modelo={pintura.modelo} />
        )}
        {acoes && <div className={styles.controles}>{acoes}</div>}
      </section>
      <div className={styles.painel}>
        <dl className={styles.atributos} aria-label={t.desempenho}>
          <div className={styles.nota}>
            <dt>{t.nota}</dt>
            <dd>{notaGeral(valores)}</dd>
          </div>
          {ATRIBUTOS.map(({ id, nome }) => (
            <div key={id} className={styles.atributo}>
              <dt>{idioma === 'en' ? ATRIBUTOS_EN[id] : nome}</dt>
              <dd>
                <span className={styles.barra} aria-hidden="true">
                  <span style={{ width: `${valores[id]}%` }} />
                </span>
                <span className={styles.valor}>{valores[id]}</span>
              </dd>
            </div>
          ))}
        </dl>
        {children}
      </div>
    </div>
  );
}
