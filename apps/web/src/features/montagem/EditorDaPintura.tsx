import {
  ACABAMENTOS_DA_SUA_PINTURA,
  type AcabamentoDaSuaPintura,
  DESENHOS_DA_SUA_PINTURA,
  type DesenhoDaSuaPintura,
  type SuaPintura,
  suaPinturaParaTexto,
} from '@drs/contracts';
import { useEffect, useId, useRef, useState } from 'react';
import { useTextos } from '../../shared/i18n/idioma';
import { carroDaEquipe } from '../garagem/modelos';
import { partesDoModelo } from '../garagem/sua-pintura';
import { EQUIPES, type EquipeDaGaragem } from './catalogo';
import styles from './MontagemPage.module.css';

const TEXTOS = {
  pt: {
    cores: 'Cores',
    principal: 'Principal',
    secundaria: 'Secundária',
    detalhes: 'Detalhes',
    atalhos: (parte: string) => `Cores rápidas da ${parte.toLowerCase()}`,
    corDaEquipe: (equipe: string) => `Cor da ${equipe}`,
    logos: 'Logos',
    logosOriginais: 'Manter os logos originais',
    corDosLogos: 'Cor dos logos',
    acabamento: 'Acabamento',
    acabamentos: {
      padrao: 'Original',
      metalico: 'Metálico',
      acetinado: 'Acetinado',
      fosco: 'Fosco',
      cromado: 'Cromado',
      iridescente: 'Furta-cor',
    },
    desenho: 'Desenho',
    nenhum: 'Nenhum',
    desenhos: {
      listras: 'Listras',
      faixa: 'Faixa',
      xadrez: 'Xadrez',
      estrelas: 'Estrelas',
      ondas: 'Ondas',
      hexagonos: 'Hexágonos',
      estilhacos: 'Estilhaços',
      circuito: 'Circuito',
    },
    corDoDesenho: 'Cor do desenho',
    sortear: 'Sortear uma pintura',
    dica: 'Guarde o carro em "Minha garagem" para a pintura ir junto para o seu perfil.',
  },
  en: {
    cores: 'Colours',
    principal: 'Main',
    secundaria: 'Secondary',
    detalhes: 'Details',
    atalhos: (parte: string) => `Quick colours for ${parte.toLowerCase()}`,
    corDaEquipe: (equipe: string) => `${equipe} colour`,
    logos: 'Logos',
    logosOriginais: 'Keep the original logos',
    corDosLogos: 'Logo colour',
    acabamento: 'Finish',
    acabamentos: {
      padrao: 'Original',
      metalico: 'Metallic',
      acetinado: 'Satin',
      fosco: 'Matte',
      cromado: 'Chrome',
      iridescente: 'Iridescent',
    },
    desenho: 'Pattern',
    nenhum: 'None',
    desenhos: {
      listras: 'Stripes',
      faixa: 'Band',
      xadrez: 'Chequered',
      estrelas: 'Stars',
      ondas: 'Waves',
      hexagonos: 'Hexagons',
      estilhacos: 'Shards',
      circuito: 'Circuit',
    },
    corDoDesenho: 'Pattern colour',
    sortear: 'Random livery',
    dica: 'Save the car in "My garage" so the livery goes to your profile too.',
  },
};

/** As cores das 11 equipes, para começar rápido. */
const ATALHOS = [...new Set(EQUIPES.flatMap((equipe) => [equipe.cor, equipe.corSecundaria]))];

/** Quanto esperar o fim do arrasto no seletor de cor antes de repintar o carro. */
const ESPERA_DA_COR = 120;

function sortear<T>(lista: readonly T[]): T {
  return lista[Math.floor(Math.random() * lista.length)] as T;
}

function corAleatoria() {
  const matiz = Math.floor(Math.random() * 360);
  const saturacao = 55 + Math.random() * 40;
  const luz = 25 + Math.random() * 45;
  // HSL para hexadecimal, sem depender do navegador.
  const a = (saturacao / 100) * Math.min(luz / 100, 1 - luz / 100);
  const canal = (n: number) => {
    const k = (n + matiz / 30) % 12;
    const valor = luz / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(valor * 255)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${canal(0)}${canal(8)}${canal(4)}`;
}

interface Props {
  equipe: EquipeDaGaragem;
  pintura: SuaPintura;
  aoMudar: (codigo: string) => void;
}

type Parte = 'principal' | 'secundaria' | 'detalhes';

/**
 * O editor da "sua pintura": três cores, logos, acabamento e um desenho.
 * Cada mudança vira um código curto no link, e o carro repinta na hora.
 */
export function EditorDaPintura({ equipe, pintura, aoMudar }: Props) {
  const t = useTextos(TEXTOS);
  const id = useId();
  const [rascunho, setRascunho] = useState(pintura);
  const espera = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const temDetalhes = partesDoModelo(carroDaEquipe(equipe.id)).detalhes;
  const partes: Parte[] = temDetalhes
    ? ['principal', 'secundaria', 'detalhes']
    : ['principal', 'secundaria'];

  // Outra pintura chegou de fora (link, troca de equipe): o rascunho segue.
  const codigo = suaPinturaParaTexto(pintura);
  const [ultimo, setUltimo] = useState(codigo);
  if (codigo !== ultimo) {
    setUltimo(codigo);
    setRascunho(pintura);
  }

  useEffect(() => () => clearTimeout(espera.current), []);

  function mudar(nova: SuaPintura, esperar = false) {
    setRascunho(nova);
    clearTimeout(espera.current);
    if (esperar) {
      espera.current = setTimeout(() => aoMudar(suaPinturaParaTexto(nova)), ESPERA_DA_COR);
    } else {
      aoMudar(suaPinturaParaTexto(nova));
    }
  }

  return (
    <div className={styles.editor}>
      <fieldset className={styles.grupoDoEditor}>
        <legend className={styles.rotuloDoEditor}>{t.cores}</legend>
        {partes.map((parte) => (
          <div key={parte} className={styles.linhaDeCor}>
            <label className={styles.cor} htmlFor={`${id}-${parte}`}>
              <input
                id={`${id}-${parte}`}
                type="color"
                value={rascunho[parte]}
                onChange={(evento) => mudar({ ...rascunho, [parte]: evento.target.value }, true)}
              />
              {t[parte]}
            </label>
            <div className={styles.atalhos} role="group" aria-label={t.atalhos(t[parte])}>
              {ATALHOS.slice(0, 12).map((cor) => (
                <button
                  key={cor}
                  type="button"
                  className={styles.atalho}
                  style={{ background: cor }}
                  aria-label={cor}
                  aria-pressed={rascunho[parte] === cor}
                  onClick={() => mudar({ ...rascunho, [parte]: cor })}
                />
              ))}
            </div>
          </div>
        ))}
      </fieldset>

      <fieldset className={styles.grupoDoEditor}>
        <legend className={styles.rotuloDoEditor}>{t.logos}</legend>
        <label className={styles.marcar}>
          <input
            type="checkbox"
            checked={rascunho.logos === null}
            onChange={(evento) =>
              mudar({ ...rascunho, logos: evento.target.checked ? null : '#ffffff' })
            }
          />
          {t.logosOriginais}
        </label>
        {rascunho.logos !== null && (
          <label className={styles.cor}>
            <input
              type="color"
              value={rascunho.logos}
              onChange={(evento) => mudar({ ...rascunho, logos: evento.target.value }, true)}
            />
            {t.corDosLogos}
          </label>
        )}
      </fieldset>

      <fieldset className={styles.grupoDoEditor}>
        <legend className={styles.rotuloDoEditor}>{t.acabamento}</legend>
        <div className={styles.chips}>
          {ACABAMENTOS_DA_SUA_PINTURA.map((acabamento: AcabamentoDaSuaPintura) => (
            <button
              key={acabamento}
              type="button"
              className={styles.chip}
              aria-pressed={rascunho.acabamento === acabamento}
              onClick={() => mudar({ ...rascunho, acabamento })}
            >
              {t.acabamentos[acabamento]}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className={styles.grupoDoEditor}>
        <legend className={styles.rotuloDoEditor}>{t.desenho}</legend>
        <div className={styles.chips}>
          {[null, ...DESENHOS_DA_SUA_PINTURA].map((desenho: DesenhoDaSuaPintura | null) => (
            <button
              key={desenho ?? 'nenhum'}
              type="button"
              className={styles.chip}
              aria-pressed={rascunho.desenho === desenho}
              onClick={() => mudar({ ...rascunho, desenho })}
            >
              {desenho ? t.desenhos[desenho] : t.nenhum}
            </button>
          ))}
        </div>
        {rascunho.desenho && (
          <label className={styles.cor}>
            <input
              type="color"
              value={rascunho.corDoDesenho}
              onChange={(evento) => mudar({ ...rascunho, corDoDesenho: evento.target.value }, true)}
            />
            {t.corDoDesenho}
          </label>
        )}
      </fieldset>

      <button
        type="button"
        className={styles.outraPintura}
        onClick={() =>
          mudar({
            principal: corAleatoria(),
            secundaria: corAleatoria(),
            detalhes: corAleatoria(),
            logos: Math.random() < 0.5 ? null : sortear(['#ffffff', '#111114']),
            acabamento: sortear(ACABAMENTOS_DA_SUA_PINTURA),
            desenho: sortear([null, ...DESENHOS_DA_SUA_PINTURA]),
            corDoDesenho: corAleatoria(),
          })
        }
      >
        🎲 {t.sortear}
      </button>
      <p className={styles.descricao}>{t.dica}</p>
    </div>
  );
}
