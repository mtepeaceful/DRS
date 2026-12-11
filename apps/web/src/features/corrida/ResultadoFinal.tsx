import { type CorridaFeitaDTO, diferencaNaChegada } from '@drs/contracts';
import type { ReactNode } from 'react';
import { useLocale, useTextos } from '../../shared/i18n/idioma';
import { formatarCreditos } from '../montagem/loja';
import styles from './Corrida.module.css';

const TEXTOS = {
  pt: {
    venceu: 'Você venceu!',
    perdeu: 'Não foi desta vez.',
    por: (segundos: string) => `Diferença na chegada: ${segundos} s.`,
    abandono: 'Um dos carros não terminou.',
    ganhou: (creditos: string) => `+${creditos}`,
    saldo: (creditos: string) => `Saldo: ${creditos}`,
    pontos: (pontos: number) => `${pontos >= 0 ? '+' : ''}${pontos} pontos no ranking`,
    placar: (voce: number, outro: number, apelido: string) =>
      `Placar dos desafios: você ${voce} × ${outro} ${apelido}`,
    semPremio:
      'Os desafios que pagam créditos com essa dupla já acabaram hoje. O placar continua valendo.',
  },
  en: {
    venceu: 'You won!',
    perdeu: 'Not this time.',
    por: (segundos: string) => `Gap at the finish: ${segundos} s.`,
    abandono: 'One of the cars did not finish.',
    ganhou: (creditos: string) => `+${creditos}`,
    saldo: (creditos: string) => `Balance: ${creditos}`,
    pontos: (pontos: number) => `${pontos >= 0 ? '+' : ''}${pontos} ranking points`,
    placar: (voce: number, outro: number, apelido: string) =>
      `Challenge score: you ${voce} × ${outro} ${apelido}`,
    semPremio:
      'The challenges that pay credits for this pair are over for today. The score still counts.',
  },
};

interface Props {
  corrida: Pick<CorridaFeitaDTO, 'resultado' | 'voce' | 'venceu'> &
    Partial<
      Pick<
        CorridaFeitaDTO,
        'creditosGanhos' | 'creditos' | 'pontosGanhos' | 'placar' | 'adversario'
      >
    >;
  /** Mostra os créditos (só para quem entrou). */
  comPremio: boolean;
  children?: ReactNode;
}

/** O placar do fim da corrida: quem venceu, por quanto e o que a pessoa ganhou. */
export function ResultadoFinal({ corrida, comPremio, children }: Props) {
  const t = useTextos(TEXTOS);
  const locale = useLocale();
  const { resultado, voce, venceu } = corrida;
  const outro = resultado.ordem.find((indice) => indice !== voce) ?? 0;
  const diferenca = diferencaNaChegada(resultado, voce, outro);

  return (
    <section className={venceu ? styles.vitoria : styles.derrota} role="status">
      <p className={styles.manchete}>{venceu ? t.venceu : t.perdeu}</p>
      <p className={styles.detalhe}>
        {diferenca === null ? t.abandono : t.por(diferenca.toLocaleString(locale))}
      </p>
      {comPremio && corrida.creditosGanhos !== undefined && corrida.creditos !== undefined && (
        <p className={styles.premio}>
          {corrida.creditosGanhos > 0 && (
            <strong>{t.ganhou(formatarCreditos(corrida.creditosGanhos, locale))}</strong>
          )}
          <span>{t.saldo(formatarCreditos(corrida.creditos, locale))}</span>
          {corrida.pontosGanhos !== null && corrida.pontosGanhos !== undefined && (
            <span>{t.pontos(corrida.pontosGanhos)}</span>
          )}
        </p>
      )}
      {corrida.placar && (
        <p className={styles.placar}>
          {t.placar(corrida.placar.voce, corrida.placar.adversario, corrida.adversario ?? '')}
        </p>
      )}
      {comPremio && corrida.placar && corrida.creditosGanhos === 0 && (
        <p className={styles.detalhe}>{t.semPremio}</p>
      )}
      {children}
    </section>
  );
}
