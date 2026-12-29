import {
  DIFICULDADES,
  type Dificuldade as Nivel,
  type DivisaoDaCarreira,
  parteDaDificuldade,
} from '@drs/contracts';
import { useId } from 'react';
import { useTextos } from '../../shared/i18n/idioma';
import styles from './Corrida.module.css';

const TEXTOS = {
  pt: {
    titulo: 'Rivais',
    metade: 'Mais fácil que a sua liga: metade dos créditos e do XP, sem troféu.',
    niveis: {
      liga: { nome: 'Da sua liga', faz: 'Rivais do nível do seu carro.' },
      iniciante: { nome: 'Iniciante', faz: 'Lentos e erram bastante.' },
      'f4-f3': { nome: 'F4/F3', faz: 'Erram às vezes.' },
      f2: { nome: 'F2', faz: 'Rápidos e com poucos erros.' },
      f1: { nome: 'F1', faz: 'Muito rápidos e quase não erram.' },
      lenda: { nome: 'Lenda', faz: 'O máximo. Só para quem está pronto.' },
    },
  },
  en: {
    titulo: 'Rivals',
    metade: 'Easier than your league: half the credits and XP, no trophy.',
    niveis: {
      liga: { nome: 'Your league', faz: 'Rivals that match your car.' },
      iniciante: { nome: 'Beginner', faz: 'Slow and full of mistakes.' },
      'f4-f3': { nome: 'F4/F3', faz: 'The odd mistake.' },
      f2: { nome: 'F2', faz: 'Quick, few mistakes.' },
      f1: { nome: 'F1', faz: 'Very quick, hardly ever wrong.' },
      lenda: { nome: 'Legend', faz: 'Flat out. Only when you are ready.' },
    },
  },
};

interface Props {
  escolhida: Nivel;
  aoEscolher: (dificuldade: Nivel) => void;
  /** A categoria do carro que corre, para avisar do prêmio menor (null sem conta: não há prêmio). */
  divisao: DivisaoDaCarreira | null;
}

/** A força dos rivais no treino. */
export function Dificuldade({ escolhida, aoEscolher, divisao }: Props) {
  const t = useTextos(TEXTOS);
  const id = useId();

  return (
    <fieldset className={styles.grupo}>
      <legend className={styles.legenda}>{t.titulo}</legend>
      <div className={styles.segmentos}>
        {DIFICULDADES.map((item) => (
          <label key={item} className={item === escolhida ? styles.segmentoAtivo : styles.segmento}>
            <input
              type="radio"
              name={`${id}-rivais`}
              checked={item === escolhida}
              onChange={() => aoEscolher(item)}
            />
            {t.niveis[item].nome}
          </label>
        ))}
      </div>
      <p className={styles.detalhe}>
        {t.niveis[escolhida].faz}
        {divisao && parteDaDificuldade(escolhida, divisao) < 1 && ` ${t.metade}`}
      </p>
    </fieldset>
  );
}
