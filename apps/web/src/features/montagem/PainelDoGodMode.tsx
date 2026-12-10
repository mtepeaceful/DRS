import { useIdioma, useTextos } from '../../shared/i18n/idioma';
import botao from '../../shared/ui/botao.module.css';
import {
  ATRIBUTOS,
  atributosCrus,
  EQUIPES,
  type EquipeDaGaragem,
  type Montagem,
  montagemAleatoria,
  montagemMaxima,
  notaGeral,
  orcamento,
} from './catalogo';
import { ATRIBUTOS_EN } from './catalogo.en';
import styles from './MontagemPage.module.css';

const TEXTOS = {
  pt: {
    titulo: 'Números crus do god mode',
    maximo: 'Carro máximo',
    aleatorio: 'Aleatório',
    nota: 'Nota sem limite',
    gasto: (gasto: number, teto: number) => `US$ ${gasto} mi de ${teto} mi`,
    teto: 'Gasto',
    nivel: (nivel: number) =>
      `Tecnologia da base: nível ${nivel} (ignorado: o god mode usa chassi nível 3 e motor de fábrica)`,
  },
  en: {
    titulo: 'God mode raw numbers',
    maximo: 'Maxed-out car',
    aleatorio: 'Random',
    nota: 'Uncapped rating',
    gasto: (gasto: number, teto: number) => `US$ ${gasto}M of ${teto}M`,
    teto: 'Spend',
    nivel: (nivel: number) =>
      `Base technology: level ${nivel} (ignored: god mode uses a level 3 chassis and a works engine)`,
  },
};

interface Props {
  equipe: EquipeDaGaragem;
  montagem: Montagem;
  aoAplicar: (equipe: EquipeDaGaragem, montagem: Montagem) => void;
}

/** Atalhos e números sem limite, só com o god mode ligado. */
export function PainelDoGodMode({ equipe, montagem, aoAplicar }: Props) {
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();
  const crus = atributosCrus(equipe, montagem, true);
  const { gasto, teto } = orcamento(montagem);

  return (
    <section className={styles.godMode} aria-label={t.titulo}>
      <div className={styles.controles}>
        <button
          type="button"
          className={botao.primario}
          onClick={() => aoAplicar(equipe, montagemMaxima())}
        >
          {t.maximo}
        </button>
        <button
          type="button"
          className={botao.secundario}
          onClick={() =>
            aoAplicar(
              EQUIPES[Math.floor(Math.random() * EQUIPES.length)] ?? equipe,
              montagemAleatoria(),
            )
          }
        >
          {t.aleatorio}
        </button>
      </div>
      <dl className={styles.numerosCrus}>
        <div>
          <dt>{t.nota}</dt>
          <dd>{notaGeral(crus)}</dd>
        </div>
        {ATRIBUTOS.map(({ id, nome }) => (
          <div key={id}>
            <dt>{idioma === 'en' ? ATRIBUTOS_EN[id] : nome}</dt>
            <dd>{crus[id]}</dd>
          </div>
        ))}
        <div>
          <dt>{t.teto}</dt>
          <dd>{t.gasto(gasto, teto)}</dd>
        </div>
      </dl>
      <p className={styles.dica}>{t.nivel(equipe.tecnologia)}</p>
    </section>
  );
}
