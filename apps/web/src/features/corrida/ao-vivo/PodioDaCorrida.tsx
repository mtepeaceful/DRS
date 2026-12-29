import type { CarroNaTela, VoltaDaCorrida } from '@drs/contracts';
import { useLocale, useTextos } from '../../../shared/i18n/idioma';
import { podioDaCorrida, saldoDePosicoes } from './melhoresMomentos';
import styles from './PodioDaCorrida.module.css';

const TEXTOS = {
  pt: {
    podio: 'Pódio',
    voce: 'você',
    saldo: (largada: number, chegada: number, saldo: number) =>
      saldo > 0
        ? `Você largou em ${largada}º e chegou em ${chegada}º: ganhou ${saldo} ${saldo === 1 ? 'posição' : 'posições'}.`
        : saldo < 0
          ? `Você largou em ${largada}º e chegou em ${chegada}º.`
          : `Você largou e chegou em ${chegada}º.`,
    saiu: (largada: number, volta: number) =>
      `Você largou em ${largada}º e saiu da corrida na volta ${volta}.`,
    lugar: (posicao: number) => `${posicao}º lugar`,
  },
  en: {
    podio: 'Podium',
    voce: 'you',
    saldo: (largada: number, chegada: number, saldo: number) =>
      saldo > 0
        ? `You started P${largada} and finished P${chegada}: ${saldo} ${saldo === 1 ? 'place' : 'places'} gained.`
        : saldo < 0
          ? `You started P${largada} and finished P${chegada}.`
          : `You started and finished P${chegada}.`,
    saiu: (largada: number, volta: number) =>
      `You started P${largada} and retired on lap ${volta}.`,
    lugar: (posicao: number) => `P${posicao}`,
  },
};

interface Props {
  voltas: readonly VoltaDaCorrida[];
  carros: readonly CarroNaTela[];
  cores: readonly string[];
  voce: number | null;
  nome: (indice?: number) => string;
  /** A volta em que você saiu da corrida (null: chegou). */
  saiuNa: number | null;
}

/** Ordem visual do pódio: 2º, 1º, 3º. */
const ORDEM_DO_PODIO = [1, 0, 2] as const;

/** O fim da corrida: o pódio e as posições que você ganhou. */
export function PodioDaCorrida({ voltas, carros, cores, voce, nome, saiuNa }: Props) {
  const t = useTextos(TEXTOS);
  const locale = useLocale();
  const final = voltas.at(-1);
  const podio = podioDaCorrida(final);
  const saldo = saldoDePosicoes(voltas, voce);
  if (podio.length === 0) return null;

  const diferenca = (segundos: number) =>
    `+${segundos.toLocaleString(locale, { minimumFractionDigits: 3, maximumFractionDigits: 3 })} s`;

  return (
    <section className={styles.fim} aria-label={t.podio}>
      {podio.length > 0 && (
        <>
          <h2 className={styles.titulo}>{t.podio}</h2>
          <ol className={styles.podio}>
            {ORDEM_DO_PODIO.map((indice) => {
              const linha = podio[indice];
              if (!linha) return <li key={indice} className={styles.vazio} aria-hidden="true" />;
              const carro = carros[linha.carro];
              const seu = linha.carro === voce;
              return (
                <li
                  key={linha.carro}
                  className={`${styles.degrau} ${styles[`lugar${linha.posicao}`]} ${seu ? styles.seu : ''}`}
                  style={{ borderTopColor: cores[linha.carro] }}
                >
                  <span className={styles.numero}>{linha.posicao}</span>
                  <strong className={styles.piloto}>
                    {carro?.piloto?.sigla ? `${carro.piloto.sigla} ` : ''}
                    {nome(linha.carro)}
                  </strong>
                  {seu && <span className={styles.voce}>{t.voce}</span>}
                  <span className={styles.diferenca}>
                    {linha.posicao === 1 ? t.lugar(1) : diferenca(linha.diferenca)}
                  </span>
                </li>
              );
            })}
          </ol>
        </>
      )}
      {saldo && (
        <p className={styles.saldo}>
          {saiuNa === null
            ? t.saldo(saldo.largada, saldo.chegada, saldo.saldo)
            : t.saiu(saldo.largada, saiuNa)}
        </p>
      )}
    </section>
  );
}
