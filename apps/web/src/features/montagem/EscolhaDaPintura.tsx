import { Link } from 'react-router';
import { useIdioma, useTextos } from '../../shared/i18n/idioma';
import { TINTAS, tintasDaEquipe, type Tinta } from '../garagem/tintas';
import type { EquipeDaGaragem } from './catalogo';
import styles from './MontagemPage.module.css';

const TEXTOS = {
  pt: {
    pintura: 'Pintura',
    oficial: 'Oficial 2026',
    oficialDescricao: 'A pintura da temporada inteira.',
    data: (data: string) =>
      new Date(`${data}T12:00:00Z`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }),
    semEspecial: 'Esta equipe ainda não tem pintura especial na garagem.',
    outras: 'Especiais de outras equipes',
    usar: (equipe: string, nome: string) => `Ver a ${equipe} com a pintura ${nome}`,
    temporada: 'Ver a temporada das pinturas →',
  },
  en: {
    pintura: 'Livery',
    oficial: 'Official 2026',
    oficialDescricao: 'The livery for the whole season.',
    data: (data: string) =>
      new Date(`${data}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }),
    semEspecial: 'This team has no special livery in the garage yet.',
    outras: 'Specials from other teams',
    usar: (equipe: string, nome: string) => `See the ${equipe} car in the ${nome} livery`,
    temporada: 'See the season in liveries →',
  },
};

interface Props {
  equipe: EquipeDaGaragem;
  tinta: string | null;
  equipes: readonly EquipeDaGaragem[];
  aoEscolher: (equipe: EquipeDaGaragem, tinta: string | null) => void;
}

function Amostra({ cores }: { cores: readonly string[] }) {
  const [primeira = '#555', segunda = primeira] = cores;
  return (
    <span
      className={styles.amostra}
      aria-hidden="true"
      style={{ background: `conic-gradient(${segunda} 0 25%, ${primeira} 0 100%)` }}
    />
  );
}

/** Oficial ou uma das pinturas especiais de 2026 que a equipe usou. */
export function EscolhaDaPintura({ equipe, tinta, equipes, aoEscolher }: Props) {
  const idioma = useIdioma();
  const t = useTextos(TEXTOS);
  const especiais = tintasDaEquipe(equipe.id);
  // Sem especial própria: as quatro mais recentes das outras equipes.
  const deOutras = TINTAS.filter((item) => item.equipe !== equipe.id)
    .sort((a, b) => b.data.localeCompare(a.data))
    .slice(0, 4);

  const opcao = (item: Tinta | null) => {
    const escolhida = (item?.id ?? null) === tinta;
    return (
      <label key={item?.id ?? 'oficial'} className={escolhida ? styles.pecaAtiva : styles.peca}>
        <input
          type="radio"
          name="pintura"
          value={item?.id ?? 'oficial'}
          checked={escolhida}
          onChange={() => aoEscolher(equipe, item?.id ?? null)}
        />
        <span className={styles.textoDaPeca}>
          <span className={styles.nomeDaPeca}>
            <Amostra cores={item ? item.amostra : [equipe.cor, equipe.corSecundaria]} />
            {item ? item.nome[idioma] : t.oficial}
            {item && (
              <span className={styles.preco}>
                {' '}
                · {item.corrida[idioma]}, {t.data(item.data)}
              </span>
            )}
          </span>
          <span className={styles.descricao}>
            {item ? item.historia[idioma] : t.oficialDescricao}
          </span>
        </span>
      </label>
    );
  };

  return (
    <fieldset className={styles.categoria}>
      <legend className={styles.legenda}>{t.pintura}</legend>
      {opcao(null)}
      {especiais.map(opcao)}
      {especiais.length === 0 && deOutras.length > 0 && (
        <div className={styles.outrasPinturas}>
          <p className={styles.descricao}>{t.semEspecial}</p>
          <p className={styles.descricao}>{t.outras}:</p>
          {deOutras.map((item) => {
            const dona = equipes.find((candidata) => candidata.id === item.equipe);
            if (!dona) {
              return null;
            }
            return (
              <button
                key={item.id}
                type="button"
                className={styles.outraPintura}
                aria-label={t.usar(dona.nome, item.nome[idioma])}
                onClick={() => aoEscolher(dona, item.id)}
              >
                <Amostra cores={item.amostra} />
                {dona.nome} · {item.nome[idioma]}
              </button>
            );
          })}
        </div>
      )}
      <Link to="/pinturas" className={styles.linkDaTemporada}>
        {t.temporada}
      </Link>
    </fieldset>
  );
}
