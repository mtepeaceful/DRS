import {
  CARRO_DO_SENNA,
  carroPorId,
  carrosDaColecao,
  COSMETICO_DO_BAU,
  type CarteiraDTO,
  faltaParaAGarantia,
  GARANTIA_DOS_BAUS,
  oficinaDe,
  RARIDADES,
  type Raridade,
  nomeDaCategoria as nomeDaLiga,
  nomeDoCarro,
  rankDosPontos,
  REGRAS_DOS_BAUS,
} from '@drs/contracts';
import type { CSSProperties } from 'react';
import { useIdioma, useLocale, useTextos } from '../../shared/i18n/idioma';
import { Bau } from './Bau';
import { CORES_DAS_RARIDADES, NOMES_DAS_RARIDADES, NOMES_DOS_BAUS } from './cartas';
import styles from './Oficina.module.css';

const TEXTOS = {
  pt: {
    garantia: 'Prêmios garantidos',
    faltam: (n: number) => (n <= 1 ? 'No próximo baú!' : `Em até ${n} baús`),
    senna: 'Pintura do Senna',
    chances: 'O que sai em cada baú',
    bau: 'Baú',
    cartas: 'Cartas',
    minimo: '1 épica ou melhor, sempre',
    nota: 'A carta lendária só vem pela garantia. Baús não são vendidos por dinheiro de verdade.',
    bonus: (liga: string, visual: string) =>
      `Carta bônus na sua liga (${liga}): ${visual} de sair um visual. Quanto maior a liga, maior a chance.`,
  },
  en: {
    garantia: 'Guaranteed prizes',
    faltam: (n: number) => (n <= 1 ? 'In the next crate!' : `Within ${n} crates`),
    senna: 'Senna livery',
    chances: 'What each crate drops',
    bau: 'Crate',
    cartas: 'Cards',
    minimo: '1 epic or better, always',
    nota: 'The legendary card only comes from the guarantee. Crates are never sold for real money.',
    bonus: (liga: string, visual: string) =>
      `Bonus card in your league (${liga}): ${visual} chance of a look. The higher the league, the better the odds.`,
  },
};

const BAUS_DA_TABELA = ['diario', 'comum', 'patrocinador', 'ouro', 'lendario'] as const;

function corDa(raridade: Raridade) {
  return { '--r': CORES_DAS_RARIDADES[raridade] } as CSSProperties;
}

/** Quanto falta para cada prêmio garantido dos baús e o que sai em cada um. */
export function Garantias({ carteira }: { carteira: CarteiraDTO }) {
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();
  const locale = useLocale();
  const oficina = oficinaDe(carteira.inventario);
  const colecao = carteira.inventario.colecao ?? {};
  const falta = faltaParaAGarantia(oficina);
  const nomes = NOMES_DAS_RARIDADES[idioma];
  const temOSenna = Object.keys(colecao).includes('pintura:tributo-senna');
  // Depois da pintura do Senna, a próxima mítica é o carro dele (se já existe no jogo).
  const carroDoSenna = carroPorId(CARRO_DO_SENNA);
  const premioMaximo = !temOSenna
    ? t.senna
    : carroDoSenna && !colecao[CARRO_DO_SENNA] && carrosDaColecao().includes(carroDoSenna)
      ? nomeDoCarro(carroDoSenna, idioma)
      : nomes.mitica;
  const liga = rankDosPontos(carteira.pontos);
  const porCento = (chance: number) =>
    chance.toLocaleString(locale, { style: 'percent', maximumFractionDigits: 1 });

  return (
    <div className={styles.colecao}>
      <section aria-labelledby="garantias">
        <h2 id="garantias">{t.garantia}</h2>
        <ul className={styles.garantias}>
          {(['epica', 'lendaria', 'mitica'] as const).map((raridade) => {
            const total = GARANTIA_DOS_BAUS[raridade];
            const feito = total - falta[raridade];
            return (
              <li key={raridade} style={corDa(raridade)}>
                <strong>{raridade === 'mitica' ? premioMaximo : nomes[raridade]}</strong>
                <span>{t.faltam(falta[raridade])}</span>
                <progress max={total} value={feito} aria-label={nomes[raridade]} />
              </li>
            );
          })}
        </ul>
      </section>

      <details>
        <summary>{t.chances}</summary>
        <div className={styles.rolar}>
          <table>
            <thead>
              <tr>
                <th scope="col">{t.bau}</th>
                <th scope="col">{t.cartas}</th>
                {RARIDADES.slice(0, 4).map((raridade) => (
                  <th key={raridade} scope="col" style={corDa(raridade)}>
                    {nomes[raridade]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {BAUS_DA_TABELA.map((bau) => (
                <tr key={bau}>
                  <th scope="row">
                    <Bau tipo={bau} />
                    <span>
                      {NOMES_DOS_BAUS[idioma][bau]}
                      {REGRAS_DOS_BAUS[bau].primeira && <small>{t.minimo}</small>}
                    </span>
                  </th>
                  <td>{REGRAS_DOS_BAUS[bau].cartas}</td>
                  {RARIDADES.slice(0, 4).map((raridade) => (
                    <td key={raridade}>
                      {(REGRAS_DOS_BAUS[bau].chances[raridade] * 100).toLocaleString(locale)}%
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>{t.bonus(nomeDaLiga(liga, idioma), porCento(COSMETICO_DO_BAU[liga]))}</p>
        <p>{t.nota}</p>
      </details>
    </div>
  );
}
