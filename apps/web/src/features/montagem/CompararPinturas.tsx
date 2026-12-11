import { useEffect, useId, useState } from 'react';
import { useIdioma, useTextos } from '../../shared/i18n/idioma';
import type { Garagem } from '../garagem/cena';
import { tintaPorId } from '../garagem/tintas';
import type { EquipeDaGaragem } from './catalogo';
import styles from './MontagemPage.module.css';
import { outrasPinturas } from './pintura-do-carro';

const TEXTOS = {
  pt: {
    titulo: 'Comparar pinturas',
    com: 'Comparar com',
    oficial: 'Oficial 2026',
    linha: 'Posição da linha',
    dica: 'Arraste a linha pelo carro. À direita dela, a pintura escolhida; à esquerda, a outra.',
    fechar: 'Parar de comparar',
  },
  en: {
    titulo: 'Compare liveries',
    com: 'Compare with',
    oficial: 'Official 2026',
    linha: 'Line position',
    dica: 'Drag the line along the car. To its right, the chosen livery; to its left, the other one.',
    fechar: 'Stop comparing',
  },
};

interface Props {
  equipe: EquipeDaGaragem;
  tinta: string | null;
  garagem: Garagem | null;
  aoFechar: () => void;
}

/**
 * O mesmo carro com duas pinturas, separadas por uma linha que a pessoa
 * arrasta do bico à asa traseira.
 */
export function CompararPinturas({ equipe, tinta, garagem, aoFechar }: Props) {
  const idioma = useIdioma();
  const t = useTextos(TEXTOS);
  const id = useId();
  const opcoes = outrasPinturas(equipe, tinta);
  const [outra, setOutra] = useState<string | null>(opcoes[0] ?? null);
  const [posicao, setPosicao] = useState(50);
  const escolhida = opcoes.includes(outra) ? outra : (opcoes[0] ?? null);

  const nome = (item: string | null) => tintaPorId(item)?.nome[idioma] ?? t.oficial;

  useEffect(() => {
    garagem?.vista('lado');
  }, [garagem]);

  useEffect(() => {
    garagem?.comparar({ tinta: escolhida });
  }, [garagem, escolhida]);

  useEffect(() => () => garagem?.comparar(), [garagem]);

  useEffect(() => {
    garagem?.cortar(posicao / 100);
  }, [garagem, posicao, escolhida]);

  return (
    <div className={styles.comparacao} role="group" aria-label={t.titulo}>
      <div className={styles.cabecalhoDaComparacao}>
        <label htmlFor={`${id}-outra`} className={styles.legenda}>
          {t.com}
        </label>
        <select
          id={`${id}-outra`}
          className={styles.seletorDaComparacao}
          value={escolhida ?? 'oficial'}
          onChange={(evento) =>
            setOutra(evento.target.value === 'oficial' ? null : evento.target.value)
          }
        >
          {opcoes.map((item) => (
            <option key={item ?? 'oficial'} value={item ?? 'oficial'}>
              {nome(item)}
            </option>
          ))}
        </select>
        <button type="button" className={styles.fecharComparacao} onClick={aoFechar}>
          {t.fechar}
        </button>
      </div>
      <div className={styles.reguaDaComparacao}>
        <span className={styles.ladoDaComparacao}>← {nome(escolhida)}</span>
        <input
          type="range"
          min={0}
          max={100}
          value={posicao}
          aria-label={t.linha}
          aria-valuetext={`${posicao}%`}
          onChange={(evento) => setPosicao(Number(evento.target.value))}
        />
        <span className={styles.ladoDaComparacao}>{nome(tinta)} →</span>
      </div>
      <p className={styles.descricao}>{t.dica}</p>
    </div>
  );
}
