import { type CarteiraDTO, COSMETICOS } from '@drs/contracts';
import { Link } from 'react-router';
import { useIdioma, useTextos } from '../../shared/i18n/idioma';
import { FrenteDaCarta } from '../../shared/ui/carta/Carta';
import { moldura } from '../../shared/ui/carta/moldura';
import { ArteDoItem } from '../personalizar/ArteDoItem';
import { CORES_DAS_RARIDADES, ESTRELAS_DAS_RARIDADES, NOMES_DAS_RARIDADES } from './cartas';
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
      <ul className={styles.visuais}>
        {ITENS.map(({ id, raridade }) => {
          const { nome, classe } = cosmeticoNaTela(id, idioma);
          const tem = Boolean(colecao[id]);
          return (
            <li
              key={id}
              {...moldura(raridade, CORES_DAS_RARIDADES[raridade])}
              data-tem={tem || undefined}
              data-bloqueada={!tem || undefined}
            >
              <FrenteDaCarta
                raridade={nomes[raridade]}
                estrelas={ESTRELAS_DAS_RARIDADES[raridade]}
                nome={
                  <Link to="/personalizar" state={{ usar: id }} aria-label={t.ver(nome)}>
                    {nome}
                  </Link>
                }
                categoria={classe}
              >
                <ArteDoItem id={id} />
              </FrenteDaCarta>
              <span className={styles.escondido}>{tem ? t.tem : t.falta}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
