import { type CarteiraDTO, COSMETICOS } from '@drs/contracts';
import type { CSSProperties } from 'react';
import { Link } from 'react-router';
import { useIdioma, useTextos } from '../../shared/i18n/idioma';
import { ArteDoItem } from '../personalizar/ArteDoItem';
import { CORES_DAS_RARIDADES, NOMES_DAS_RARIDADES } from './cartas';
import { cosmeticoNaTela } from './cosmeticos';
import styles from './Oficina.module.css';

const TEXTOS = {
  pt: {
    titulo: 'Pinturas e adesivos',
    de: (tem: number, total: number) => `${tem} de ${total}`,
    tem: 'você tem',
    falta: 'ainda não tem',
    ver: (nome: string) => `Ver ${nome} no carro`,
  },
  en: {
    titulo: 'Liveries and stickers',
    de: (tem: number, total: number) => `${tem} of ${total}`,
    tem: 'you have it',
    falta: 'not yet',
    ver: (nome: string) => `See ${nome} on the car`,
  },
};

const ITENS = COSMETICOS.filter((item) => !item.gratis);

/** O que muda só o visual: não mexe em número nenhum do carro. */
export function VisuaisDaColecao({ carteira }: { carteira: CarteiraDTO }) {
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();
  const colecao = carteira.inventario.colecao ?? {};
  const nomes = NOMES_DAS_RARIDADES[idioma];
  const ganhos = ITENS.filter((item) => colecao[item.id]).length;

  return (
    <section aria-labelledby="visuais-da-colecao">
      <h2 id="visuais-da-colecao">
        {t.titulo} <em>{t.de(ganhos, ITENS.length)}</em>
      </h2>
      <ul className={styles.itens}>
        {ITENS.map(({ id, raridade }) => {
          const { nome, classe } = cosmeticoNaTela(id, idioma);
          const tem = Boolean(colecao[id]);
          return (
            <li
              key={id}
              style={{ '--r': CORES_DAS_RARIDADES[raridade] } as CSSProperties}
              data-tem={tem || undefined}
            >
              <ArteDoItem id={id} />
              <Link to="/personalizar" state={{ usar: id }} aria-label={t.ver(nome)}>
                {nome}
              </Link>
              <span>
                {classe} · {nomes[raridade]}
              </span>
              <small>{tem ? `✓ ${t.tem}` : t.falta}</small>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
