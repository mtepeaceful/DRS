import { ACERTO_NEUTRO, type AcertoDoCarro } from '@drs/contracts';
import { useId } from 'react';
import { useTextos } from '../../shared/i18n/idioma';
import styles from './MontagemPage.module.css';

const TEXTOS = {
  pt: {
    titulo: 'Acerto para a corrida',
    dica: 'Vale em toda corrida com este carro e fica guardado junto com ele.',
    engenheiros: 'Os engenheiros acertam em cada pista',
    engenheirosDica: 'Asa, altura e suspensão perto do ideal de cada circuito.',
    meu: 'Meu acerto',
    meuDica: 'Você escolhe e ele vale em qualquer pista. Acerto ruim custa até 0,6 s por volta.',
    asa: 'Asa',
    asaPontas: ['baixa: reta (Monza)', 'alta: curva (Mônaco)'],
    altura: 'Altura',
    alturaPontas: ['baixa: pista lisa', 'alta: zebras'],
    suspensao: 'Suspensão',
    suspensaoPontas: ['macia: tração e pneu', 'dura: resposta'],
  },
  en: {
    titulo: 'Race setup',
    dica: 'It counts in every race with this car and is kept with it.',
    engenheiros: 'The engineers set it up for each track',
    engenheirosDica: 'Wing, ride height and suspension close to each circuit’s ideal.',
    meu: 'My setup',
    meuDica: 'You choose and it counts on any track. A bad setup costs up to 0.6 s a lap.',
    asa: 'Wing',
    asaPontas: ['low: straights (Monza)', 'high: corners (Monaco)'],
    altura: 'Ride height',
    alturaPontas: ['low: smooth track', 'high: kerbs'],
    suspensao: 'Suspension',
    suspensaoPontas: ['soft: traction and tyres', 'stiff: response'],
  },
};

interface Props {
  /** null: os engenheiros acertam em cada pista. */
  acerto: AcertoDoCarro | null;
  aoMudar: (acerto: AcertoDoCarro | null) => void;
}

/** A asa, a altura e a suspensão que o carro leva para a corrida (aba Acerto). */
export function AcertoParaCorrida({ acerto, aoMudar }: Props) {
  const t = useTextos(TEXTOS);
  const id = useId();
  const ajustes = [
    { id: 'asa', nome: t.asa, pontas: t.asaPontas },
    { id: 'altura', nome: t.altura, pontas: t.alturaPontas },
    { id: 'suspensao', nome: t.suspensao, pontas: t.suspensaoPontas },
  ] as const;

  return (
    <fieldset className={styles.categoria}>
      <legend className={styles.legenda}>{t.titulo}</legend>
      <p className={styles.descricao}>{t.dica}</p>
      <label className={acerto ? styles.peca : styles.pecaAtiva}>
        <input
          type="radio"
          name={`${id}-acerto`}
          checked={!acerto}
          onChange={() => aoMudar(null)}
        />
        <span className={styles.textoDaPeca}>
          <span className={styles.nomeDaPeca}>{t.engenheiros}</span>
          <span className={styles.descricao}>{t.engenheirosDica}</span>
        </span>
      </label>
      <label className={acerto ? styles.pecaAtiva : styles.peca}>
        <input
          type="radio"
          name={`${id}-acerto`}
          checked={Boolean(acerto)}
          onChange={() => aoMudar(acerto ?? ACERTO_NEUTRO)}
        />
        <span className={styles.textoDaPeca}>
          <span className={styles.nomeDaPeca}>{t.meu}</span>
          <span className={styles.descricao}>{t.meuDica}</span>
        </span>
      </label>
      {acerto &&
        ajustes.map((ajuste) => (
          <label key={ajuste.id} className={styles.ajusteDaCorrida}>
            <span>
              {ajuste.nome}: <strong>{acerto[ajuste.id]}</strong>
            </span>
            <input
              type="range"
              min={1}
              max={5}
              step={1}
              value={acerto[ajuste.id]}
              onChange={(evento) =>
                aoMudar({ ...acerto, [ajuste.id]: Number(evento.target.value) })
              }
            />
            <span className={styles.pontasDoAjuste}>
              <span>{ajuste.pontas[0]}</span>
              <span>{ajuste.pontas[1]}</span>
            </span>
          </label>
        ))}
    </fieldset>
  );
}
