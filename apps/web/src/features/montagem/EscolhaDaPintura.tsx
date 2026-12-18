import { Link } from 'react-router';
import { ehSuaPintura, suaPinturaDeTexto, suaPinturaParaTexto } from '@drs/contracts';
import { useIdioma, useTextos } from '../../shared/i18n/idioma';
import { TINTA_TRIBUTO, TINTAS, tintasDaEquipe, type Tinta } from '../garagem/tintas';
import { tributoLiberado } from '../../shared/lib/senna';
import { suaPinturaInicial } from '../garagem/sua-pintura';
import type { EquipeDaGaragem } from './catalogo';
import { EditorDaPintura } from './EditorDaPintura';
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
    sua: 'Sua pintura',
    suaDescricao: 'Escolha as cores, o acabamento e um desenho. Serve em qualquer equipe.',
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
    sua: 'Your livery',
    suaDescricao: 'Pick the colours, the finish and a pattern. Works on any team.',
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

const CHAVE_DA_SUA_PINTURA = 'drs:sua-pintura';

/** A última "sua pintura" montada neste navegador, para voltar a ela. */
function ultimaSuaPintura(equipe: EquipeDaGaragem) {
  try {
    const salva = localStorage.getItem(CHAVE_DA_SUA_PINTURA);
    if (salva && suaPinturaDeTexto(salva)) {
      return salva;
    }
  } catch {
    // Sem armazenamento: começa das cores da equipe.
  }
  return suaPinturaParaTexto(suaPinturaInicial(equipe.cor, equipe.corSecundaria));
}

function lembrar(codigo: string) {
  try {
    localStorage.setItem(CHAVE_DA_SUA_PINTURA, codigo);
  } catch {
    // Sem armazenamento: o link continua valendo.
  }
}

/** Oficial, uma das pinturas especiais de 2026 que a equipe usou, ou a sua. */
export function EscolhaDaPintura({ equipe, tinta, equipes, aoEscolher }: Props) {
  const idioma = useIdioma();
  const t = useTextos(TEXTOS);
  // A secreta aparece depois de achada (ou quando já está no carro).
  const especiais = tintasDaEquipe(equipe.id, tributoLiberado() || tinta === TINTA_TRIBUTO.id);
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

  const sua = ehSuaPintura(tinta) ? suaPinturaDeTexto(tinta) : null;
  const escolherSua = (codigo: string) => {
    lembrar(codigo);
    aoEscolher(equipe, codigo);
  };

  return (
    <fieldset className={styles.categoria}>
      <legend className={styles.legenda}>{t.pintura}</legend>
      {opcao(null)}
      <label className={sua ? styles.pecaAtiva : styles.peca}>
        <input
          type="radio"
          name="pintura"
          value="sua"
          checked={Boolean(sua)}
          onChange={() => escolherSua(ultimaSuaPintura(equipe))}
        />
        <span className={styles.textoDaPeca}>
          <span className={styles.nomeDaPeca}>
            <Amostra cores={sua ? [sua.principal, sua.secundaria] : ['#7b2cbf', '#ffd60a']} />
            {t.sua}
          </span>
          <span className={styles.descricao}>{t.suaDescricao}</span>
        </span>
      </label>
      {sua && <EditorDaPintura equipe={equipe} pintura={sua} aoMudar={escolherSua} />}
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
