import { useIdioma, useTextos } from '../../shared/i18n/idioma';
import botao from '../../shared/ui/botao.module.css';
import {
  type Ajustes,
  AJUSTES_MAXIMOS,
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
    titulo: 'God mode',
    maximo: 'Carro máximo (100)',
    aleatorio: 'Aleatório',
    soltar: 'Voltar aos números das peças',
    ajustes: 'Ajuste à mão',
    ajusteDe: (nome: string) => `Ajustar ${nome}`,
    peloCarro: 'pelas peças',
    valor: (nome: string, valor: number) => `${nome}, ${valor} de 100`,
    nota: 'Nota sem limite',
    gasto: (gasto: number, teto: number) => `US$ ${gasto} mi de ${teto} mi`,
    teto: 'Gasto',
    nivel: (nivel: number) =>
      `Tecnologia da base: nível ${nivel} (ignorado). Qualquer peça entra, e cada número pode ir de 0 a 100 à mão.`,
  },
  en: {
    titulo: 'God mode',
    maximo: 'Maxed-out car (100)',
    aleatorio: 'Random',
    soltar: 'Back to the parts’ numbers',
    ajustes: 'Set by hand',
    ajusteDe: (nome: string) => `Set ${nome}`,
    peloCarro: 'from parts',
    valor: (nome: string, valor: number) => `${nome}, ${valor} of 100`,
    nota: 'Uncapped rating',
    gasto: (gasto: number, teto: number) => `US$ ${gasto}M of ${teto}M`,
    teto: 'Spend',
    nivel: (nivel: number) =>
      `Base technology: level ${nivel} (ignored). Any part fits, and every number can be set from 0 to 100 by hand.`,
  },
};

interface Props {
  equipe: EquipeDaGaragem;
  montagem: Montagem;
  ajustes: Ajustes;
  aoAplicar: (equipe: EquipeDaGaragem, montagem: Montagem, ajustes: Ajustes) => void;
}

/**
 * O god mode: atalhos, e cada um dos seis números ajustável à mão de 0 a 100
 * (por cima do que as peças dão). Tudo em 100 dá nota 100.
 */
export function PainelDoGodMode({ equipe, montagem, ajustes, aoAplicar }: Props) {
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();
  const crus = atributosCrus(equipe, montagem, true, ajustes);
  const { gasto, teto } = orcamento(montagem);
  const temAjuste = Object.keys(ajustes).length > 0;

  return (
    <section className={styles.godMode} aria-label={t.titulo}>
      <div className={styles.controles}>
        <button
          type="button"
          className={botao.primario}
          onClick={() => aoAplicar(equipe, montagemMaxima(), AJUSTES_MAXIMOS)}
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
              {},
            )
          }
        >
          {t.aleatorio}
        </button>
        {temAjuste && (
          <button
            type="button"
            className={botao.secundario}
            onClick={() => aoAplicar(equipe, montagem, {})}
          >
            {t.soltar}
          </button>
        )}
      </div>
      <fieldset className={styles.ajustes}>
        <legend>{t.ajustes}</legend>
        {ATRIBUTOS.map(({ id, nome }) => {
          const rotulo = idioma === 'en' ? ATRIBUTOS_EN[id] : nome;
          const valor = Math.min(100, Math.max(0, crus[id]));

          return (
            <label key={id} className={styles.ajuste}>
              <span>{rotulo}</span>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={valor}
                aria-label={t.ajusteDe(rotulo)}
                aria-valuetext={t.valor(rotulo, valor)}
                onChange={(evento) =>
                  aoAplicar(equipe, montagem, { ...ajustes, [id]: Number(evento.target.value) })
                }
              />
              <output>
                {valor}
                {ajustes[id] === undefined && <small> {t.peloCarro}</small>}
              </output>
            </label>
          );
        })}
      </fieldset>
      <dl className={styles.numerosCrus}>
        <div>
          <dt>{t.nota}</dt>
          <dd>{notaGeral(crus)}</dd>
        </div>
        <div>
          <dt>{t.teto}</dt>
          <dd>{t.gasto(gasto, teto)}</dd>
        </div>
      </dl>
      <p className={styles.dica}>{t.nivel(equipe.tecnologia)}</p>
    </section>
  );
}
