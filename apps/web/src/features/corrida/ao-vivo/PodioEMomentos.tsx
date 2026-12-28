import type { CarroNaTela, VoltaDaCorrida } from '@drs/contracts';
import { useLocale, useTextos } from '../../../shared/i18n/idioma';
import { TEXTOS_DA_CORRIDA } from '../textos';
import { melhoresMomentos, podioDaCorrida, saldoDePosicoes } from './melhoresMomentos';
import styles from './PodioEMomentos.module.css';

const TEXTOS = {
  pt: {
    podio: 'Pódio',
    momentos: 'Melhores momentos',
    voce: 'você',
    volta: (volta: number) => `V${volta}`,
    final: 'Fim',
    verReplay: 'Ver em 3D',
    saldo: (largada: number, chegada: number, saldo: number) =>
      saldo > 0
        ? `Você largou em ${largada}º e chegou em ${chegada}º: ganhou ${saldo} ${saldo === 1 ? 'posição' : 'posições'}.`
        : saldo < 0
          ? `Você largou em ${largada}º e chegou em ${chegada}º.`
          : `Você largou e chegou em ${chegada}º.`,
    lugar: (posicao: number) => `${posicao}º lugar`,
  },
  en: {
    podio: 'Podium',
    momentos: 'Highlights',
    voce: 'you',
    volta: (volta: number) => `L${volta}`,
    final: 'End',
    verReplay: 'Watch in 3D',
    saldo: (largada: number, chegada: number, saldo: number) =>
      saldo > 0
        ? `You started P${largada} and finished P${chegada}: ${saldo} ${saldo === 1 ? 'place' : 'places'} gained.`
        : saldo < 0
          ? `You started P${largada} and finished P${chegada}.`
          : `You started and finished P${chegada}.`,
    lugar: (posicao: number) => `P${posicao}`,
  },
};

interface Props {
  voltas: readonly VoltaDaCorrida[];
  carros: readonly CarroNaTela[];
  cores: readonly string[];
  voce: number | null;
  nome: (indice?: number) => string;
  /** Passa os melhores momentos em 3D (sem: não há 3D nesta corrida). */
  aoVerReplay?: (() => void) | undefined;
}

/** Ordem visual do pódio: 2º, 1º, 3º. */
const ORDEM_DO_PODIO = [1, 0, 2] as const;

/** O fim da corrida: o pódio e os melhores momentos (ultrapassagens, acidentes, safety car). */
export function PodioEMomentos({ voltas, carros, cores, voce, nome, aoVerReplay }: Props) {
  const t = useTextos(TEXTOS);
  const tc = useTextos(TEXTOS_DA_CORRIDA);
  const locale = useLocale();
  const final = voltas.at(-1);
  const podio = podioDaCorrida(final);
  const momentos = melhoresMomentos(voltas, voce);
  const saldo = saldoDePosicoes(voltas, voce);
  if (podio.length === 0 && momentos.length === 0) return null;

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
        <p className={styles.saldo}>{t.saldo(saldo.largada, saldo.chegada, saldo.saldo)}</p>
      )}
      {momentos.length > 0 && (
        <>
          <div className={styles.cabecalho}>
            <h2 className={styles.titulo}>{t.momentos}</h2>
            {aoVerReplay && (
              <button type="button" className={styles.verReplay} onClick={aoVerReplay}>
                ▶ {t.verReplay}
              </button>
            )}
          </div>
          <ol className={styles.momentos}>
            {momentos.map((momento, indice) => (
              <li
                key={`${momento.volta}-${momento.tipo}-${indice}`}
                className={momento.seu ? styles.momentoSeu : undefined}
              >
                <span className={styles.volta}>
                  {momento.tipo === 'volta-mais-rapida' ? t.final : t.volta(momento.volta)}
                </span>
                <span>{tc.evento(momento.evento, nome)}</span>
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}
