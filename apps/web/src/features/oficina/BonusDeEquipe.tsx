import { conjuntosDaMontagem, equipeDaPeca } from '@drs/contracts';
import type { CSSProperties } from 'react';
import { useIdioma, useTextos } from '../../shared/i18n/idioma';
import type { CarroDaGaragem, PecaNaTela } from './carro-da-garagem';
import styles from './Oficina.module.css';
import { EQUIPES_DO_BONUS, forcaDaEquipe } from './pilotos';

const TEXTOS = {
  pt: {
    faltam: (n: number, bonus: number, atributo: string) =>
      `com mais ${n === 1 ? '1 peça' : `${n} peças`}: +${bonus} ${atributo}`,
    completo: 'bônus completo!',
    equipe: 'Bônus de equipe',
  },
  en: {
    faltam: (n: number, bonus: number, atributo: string) =>
      `${n === 1 ? '1 more part' : `${n} more parts`}: +${bonus} ${atributo}`,
    completo: 'full bonus!',
    equipe: 'Team bonus',
  },
};

/** A equipe da peça escolhida, o bônus que ela já dá e o que falta para o próximo. */
export function BonusDeEquipe({
  escolhida,
  garagem,
}: {
  escolhida: PecaNaTela;
  garagem: CarroDaGaragem;
}) {
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();
  const equipe = equipeDaPeca(escolhida.categoria, escolhida.peca.id);
  if (!equipe) return null;

  const { nome, cor } = EQUIPES_DO_BONUS[equipe];
  const conjunto = conjuntosDaMontagem(garagem.lido.montagem).find(
    (item) => item.equipe === equipe,
  );
  const pecas = conjunto?.pecas ?? 0;
  const bonus = conjunto?.bonus ?? 0;
  const proximo = conjunto ? conjunto.proximo : { pecas: 3, bonus: 2 };
  const atributo = forcaDaEquipe(equipe, idioma);

  return (
    <p
      className={styles.equipe}
      style={{ '--equipe': cor } as CSSProperties}
      aria-label={`${t.equipe}: ${nome}`}
    >
      <strong>{nome}</strong>
      {bonus > 0 && (
        <b>
          +{bonus} {atributo}
        </b>
      )}
      <span>{proximo ? t.faltam(proximo.pecas - pecas, proximo.bonus, atributo) : t.completo}</span>
    </p>
  );
}
