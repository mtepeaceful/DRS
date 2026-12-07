import { Link } from 'react-router';
import { useTextos } from '../../shared/i18n/idioma';
import type { EquipeDaGaragem } from './catalogo';
import styles from './MontagemPage.module.css';

const TEXTOS = {
  pt: {
    volante: 'Volante',
    original: 'Original da equipe',
    originalDescricao: 'O volante que a equipe usa em 2026.',
    deOutra: (equipe: string) => `O volante da ${equipe}, com os botões e a tela dela.`,
    explicado: 'O que cada botão faz',
  },
  en: {
    volante: 'Steering wheel',
    original: 'Team original',
    originalDescricao: 'The wheel the team uses in 2026.',
    deOutra: (equipe: string) => `The ${equipe} wheel, with its own buttons and display.`,
    explicado: 'What each button does',
  },
};

interface Props {
  equipe: EquipeDaGaragem;
  volante: string | null;
  equipes: readonly EquipeDaGaragem[];
  aoEscolher: (volante: string | null) => void;
}

/**
 * O volante do carro: o original ou o de outra equipe. É só visual e não
 * conta no teto de gastos; escolher um leva a câmera para o cockpit.
 */
export function EscolhaDoVolante({ equipe, volante, equipes, aoEscolher }: Props) {
  const t = useTextos(TEXTOS);
  const opcoes = [null, ...equipes.filter((item) => item.id !== equipe.id)];

  return (
    <fieldset className={styles.categoria}>
      <legend className={styles.legenda}>{t.volante}</legend>
      {opcoes.map((item) => {
        const escolhida = (item?.id ?? null) === volante;
        return (
          <label
            key={item?.id ?? 'original'}
            className={escolhida ? styles.pecaAtiva : styles.peca}
          >
            <input
              type="radio"
              name="volante"
              value={item?.id ?? 'original'}
              checked={escolhida}
              onChange={() => aoEscolher(item?.id ?? null)}
            />
            <span className={styles.textoDaPeca}>
              <span className={styles.nomeDaPeca}>
                <span
                  className={styles.amostra}
                  aria-hidden="true"
                  style={{ background: (item ?? equipe).cor }}
                />
                {item ? item.nome : t.original}
              </span>
              <span className={styles.descricao}>
                {item ? t.deOutra(item.nome) : t.originalDescricao}
              </span>
            </span>
          </label>
        );
      })}
      <Link to={`/volante?equipe=${volante ?? equipe.id}`} className={styles.saibaMais}>
        {t.explicado} →
      </Link>
    </fieldset>
  );
}
