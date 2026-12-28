import {
  BONUS_DO_BAU,
  CARRO_DO_SENNA,
  carroPorId,
  carrosDaColecao,
  CARTAS_DO_ALBUM,
  CARTAS_DO_BAU,
  type CarteiraDTO,
  chaveDoAlbum,
  COSMETICOS,
  faltaParaAGarantia,
  GARANTIA_DOS_BAUS,
  type IdDaCategoria,
  oficinaDe,
  RARIDADES,
  type Raridade,
  nomeDaCategoria as nomeDaLiga,
  nomeDoCarro,
  rankDosPontos,
  REGRAS_DOS_BAUS,
} from '@drs/contracts';
import type { CSSProperties } from 'react';
import { Link } from 'react-router';
import { useIdioma, useLocale, useTextos } from '../../shared/i18n/idioma';
import type { useMeusCarros } from '../montagem/meus-carros';
import { useOficina } from './api';
import { Bau } from './Bau';
import {
  CORES_DAS_RARIDADES,
  nomeDaCategoria,
  nomeDaPeca,
  NOMES_DAS_RARIDADES,
  NOMES_DOS_BAUS,
} from './cartas';
import { CarrosDaColecao } from './CarrosDaColecao';
import { ArteDoItem } from '../personalizar/ArteDoItem';
import { cosmeticoNaTela } from './cosmeticos';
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
    nota: 'A mítica só vem pela garantia. Baús não são vendidos por dinheiro de verdade.',
    bonus: (liga: string, visual: string, projeto: string) =>
      `Carta bônus na sua liga (${liga}): ${visual} de sair um visual e ${projeto} de sair um projeto de carro. Quanto maior a liga, maior a chance.`,
    bonusSemCarro: (liga: string, visual: string) =>
      `Carta bônus na sua liga (${liga}): ${visual} de sair um visual. Quanto maior a liga, maior a chance.`,
    pecas: 'Álbum de peças',
    itens: 'Pinturas e adesivos',
    de: (tem: number, total: number) => `${tem} de ${total}`,
    tem: 'você tem',
    falta: 'ainda não tem',
    ver: (nome: string) => `Ver ${nome} no carro`,
    godMode: 'God mode: ganhar 10 baús de teste',
  },
  en: {
    garantia: 'Guaranteed prizes',
    faltam: (n: number) => (n <= 1 ? 'In the next crate!' : `Within ${n} crates`),
    senna: 'Senna livery',
    chances: 'What each crate drops',
    bau: 'Crate',
    cartas: 'Cards',
    minimo: '1 epic or better, always',
    nota: 'The mythic only comes from the guarantee. Crates are never sold for real money.',
    bonus: (liga: string, visual: string, projeto: string) =>
      `Bonus card in your league (${liga}): ${visual} chance of a look and ${projeto} of a car blueprint. The higher the league, the better the odds.`,
    bonusSemCarro: (liga: string, visual: string) =>
      `Bonus card in your league (${liga}): ${visual} chance of a look. The higher the league, the better the odds.`,
    pecas: 'Parts album',
    itens: 'Liveries and stickers',
    de: (tem: number, total: number) => `${tem} of ${total}`,
    tem: 'you have it',
    falta: 'not yet',
    ver: (nome: string) => `See ${nome} on the car`,
    godMode: 'God mode: get 10 test crates',
  },
};

const BAUS_DA_TABELA = ['diario', 'comum', 'patrocinador', 'ouro', 'lendario'] as const;
const ITENS = COSMETICOS.filter((item) => !item.gratis);

function corDa(raridade: Raridade) {
  return { '--r': CORES_DAS_RARIDADES[raridade] } as CSSProperties;
}

/** Embaixo da garagem: quanto falta para cada garantia, as chances e o que já foi ganho. */
export function Colecao({
  carteira,
  meus,
}: {
  carteira: CarteiraDTO;
  meus: ReturnType<typeof useMeusCarros>;
}) {
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();
  const locale = useLocale();
  const { bausDeTeste } = useOficina();
  const oficina = oficinaDe(carteira.inventario);
  const colecao = carteira.inventario.colecao ?? {};
  const falta = faltaParaAGarantia(oficina);
  const nomes = NOMES_DAS_RARIDADES[idioma];
  const temOSenna = Object.keys(colecao).includes('pintura:tributo-senna');
  // Depois da pintura do Senna, a próxima mítica é o carro dele (se já existe no jogo).
  const carroDoSenna = carroPorId(CARRO_DO_SENNA);
  const temLendario = carrosDaColecao().some((carro) => carro.projetos !== undefined);
  const premioMaximo = !temOSenna
    ? t.senna
    : carroDoSenna && !colecao[CARRO_DO_SENNA] && carrosDaColecao().includes(carroDoSenna)
      ? nomeDoCarro(carroDoSenna, idioma)
      : nomes.mitica;
  const liga = rankDosPontos(carteira.pontos);
  const porCento = (chance: number) =>
    chance.toLocaleString(locale, { style: 'percent', maximumFractionDigits: 1 });
  const doAlbum = new Set(oficina.album);
  const ganhos = ITENS.filter((item) => colecao[item.id]).length;
  const categorias = [...new Set(CARTAS_DO_BAU.map((carta) => carta.categoria))];

  return (
    <div className={styles.colecao}>
      <CarrosDaColecao carteira={carteira} meus={meus} />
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
        <p>
          {temLendario
            ? t.bonus(
                nomeDaLiga(liga, idioma),
                porCento(BONUS_DO_BAU[liga].cosmetico),
                porCento(BONUS_DO_BAU[liga].projeto),
              )
            : t.bonusSemCarro(nomeDaLiga(liga, idioma), porCento(BONUS_DO_BAU[liga].cosmetico))}
        </p>
        <p>{t.nota}</p>
      </details>

      <details>
        <summary>
          {t.pecas} <em>{t.de(oficina.album.length, CARTAS_DO_ALBUM)}</em>
        </summary>
        <ul className={styles.album}>
          {categorias.map((categoria: IdDaCategoria) => (
            <li key={categoria}>
              <h3>{nomeDaCategoria(categoria, idioma)}</h3>
              {CARTAS_DO_BAU.filter((carta) => carta.categoria === categoria).map(({ peca }) => (
                <p key={peca.id}>
                  <span>{nomeDaPeca(categoria, peca.id, idioma)}</span>
                  {RARIDADES.map((raridade) => {
                    const tem = doAlbum.has(chaveDoAlbum(categoria, peca.id, raridade));
                    const rotulo = `${nomes[raridade]}: ${tem ? t.tem : t.falta}`;
                    return (
                      <i
                        key={raridade}
                        role="img"
                        aria-label={rotulo}
                        title={rotulo}
                        style={corDa(raridade)}
                        data-tem={tem || undefined}
                      />
                    );
                  })}
                </p>
              ))}
            </li>
          ))}
        </ul>
      </details>

      <details>
        <summary>
          {t.itens} <em>{t.de(ganhos, ITENS.length)}</em>
        </summary>
        <ul className={styles.itens}>
          {ITENS.map(({ id, raridade }) => {
            const { nome, classe } = cosmeticoNaTela(id, idioma);
            const tem = Boolean(colecao[id]);
            return (
              <li key={id} style={corDa(raridade)} data-tem={tem || undefined}>
                <ArteDoItem id={id} />
                <Link to="/personalizar" state={{ usar: id }} aria-label={t.ver(nome)}>
                  {nome}
                </Link>
                <span>
                  {classe} · {nomes[raridade]}
                </span>
                <small>{tem ? `✓ ${t.tem}` : t.falta}</small>
              </li>
            );
          })}
        </ul>
      </details>

      {carteira.godMode && (
        <button
          type="button"
          className={styles.discreto}
          disabled={bausDeTeste.isPending}
          onClick={() => bausDeTeste.mutate()}
        >
          {t.godMode}
        </button>
      )}
    </div>
  );
}
