import {
  type CarteiraDTO,
  CHANCES_DA_ROLETA,
  faltaNaRoleta,
  type GiroDTO,
  NIVEL_MAXIMO_DO_TOKEN,
  pilotoDe,
  TOKENS,
  type TokenDePiloto,
} from '@drs/contracts';
import { type CSSProperties, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useIdioma, useLocale, useTextos } from '../../shared/i18n/idioma';
import { preferePoucoMovimento } from '../garagem/suporte';
import type { AcaoDiaria } from './api';
import { CORES_DAS_RARIDADES, NOMES_DAS_RARIDADES } from './cartas';
import oficina from './Oficina.module.css';
import { efeitoDoToken, NUMEROS_DOS_PILOTOS } from './pilotos';
import styles from './Pilotos.module.css';

const TEXTOS = {
  pt: {
    roleta: 'Roleta dos pilotos',
    trofeus: (n: number) => (n === 1 ? '1 troféu' : `${n} troféus`),
    girar: 'Girar',
    custo: '1 troféu',
    onde: 'Troféus saem no evento da semana e no baú diamante.',
    garantia: (n: number) => (n === 1 ? 'Lendário garantido agora!' : `Lendário em até ${n} giros`),
    senna: (n: number) => (n === 1 ? 'Senna garantido agora!' : `Senna em até ${n}`),
    chances: 'Chances',
    pilotos: 'Pilotos',
    nivel: (n: number) => `Nível ${n}`,
    maximo: 'Nível máximo',
    usar: 'Usar',
    usando: '✓ No carro',
    trancado: 'Sai na roleta',
    novo: 'PILOTO NOVO!',
    subiu: (n: number) => `SUBIU PARA O NÍVEL ${n}!`,
    repetido: (n: number) => `+${n} ◆`,
    continuar: 'Continuar',
    outro: 'Girar de novo',
  },
  en: {
    roleta: 'Driver wheel',
    trofeus: (n: number) => (n === 1 ? '1 trophy' : `${n} trophies`),
    girar: 'Spin',
    custo: '1 trophy',
    onde: 'Trophies come from the weekly event and the diamond crate.',
    garantia: (n: number) =>
      n === 1 ? 'Legendary guaranteed now!' : `Legendary within ${n} spins`,
    senna: (n: number) => (n === 1 ? 'Senna guaranteed now!' : `Senna within ${n}`),
    chances: 'Odds',
    pilotos: 'Drivers',
    nivel: (n: number) => `Level ${n}`,
    maximo: 'Top level',
    usar: 'Use',
    usando: '✓ On the car',
    trancado: 'Comes from the wheel',
    novo: 'NEW DRIVER!',
    subiu: (n: number) => `UP TO LEVEL ${n}!`,
    repetido: (n: number) => `+${n} ◆`,
    continuar: 'Continue',
    outro: 'Spin again',
  },
};

function corDo({ raridade }: TokenDePiloto) {
  return { '--r': CORES_DAS_RARIDADES[raridade] } as CSSProperties;
}

interface Props {
  carteira: CarteiraDTO;
  ocupado: boolean;
  aoAgir: (acao: AcaoDiaria) => void;
}

/** A roleta e os tokens de piloto: um corre com o carro por vez. */
export function Pilotos({ carteira, ocupado, aoAgir }: Props) {
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();
  const locale = useLocale();
  const piloto = pilotoDe(carteira.inventario);
  const falta = faltaNaRoleta(piloto);
  /** Primeiro os que a pessoa tem; em cada grupo, do mais raro ao mais comum. */
  const naOrdem = TOKENS.toReversed().sort(
    (a, b) => Number(b.id in piloto.tokens) - Number(a.id in piloto.tokens),
  );
  const porcento = new Intl.NumberFormat(locale, { style: 'percent' });

  return (
    <div className={styles.pilotos}>
      <section className={styles.roleta} aria-label={t.roleta}>
        <p className={styles.trofeus}>
          <i className={oficina.trofeu} />
          <b>{t.trofeus(piloto.trofeus)}</b>
        </p>
        <button
          type="button"
          className={oficina.melhorar}
          data-pronto=""
          disabled={ocupado || piloto.trofeus < 1}
          onClick={() => aoAgir({ acao: 'girar' })}
        >
          <span>
            {t.girar}
            <small>{t.custo}</small>
          </span>
        </button>
        <p>
          {piloto.trofeus < 1 ? t.onde : `${t.garantia(falta.lendaria)} · ${t.senna(falta.mitica)}`}
        </p>
        <details>
          <summary>{t.chances}</summary>
          <ul>
            {Object.entries(CHANCES_DA_ROLETA).map(([raridade, chance]) => (
              <li
                key={raridade}
                style={
                  {
                    '--r': CORES_DAS_RARIDADES[raridade as keyof typeof CHANCES_DA_ROLETA],
                  } as CSSProperties
                }
              >
                {NOMES_DAS_RARIDADES[idioma][raridade as keyof typeof CHANCES_DA_ROLETA]}{' '}
                <b>{porcento.format(chance)}</b>
              </li>
            ))}
          </ul>
        </details>
      </section>
      <ul className={styles.tokens} aria-label={t.pilotos}>
        {naOrdem.map((token) => {
          const nivel = piloto.tokens[token.id];
          const usando = piloto.emUso === token.id && nivel !== undefined;
          return (
            <li
              key={token.id}
              className={styles.token}
              style={corDo(token)}
              data-trancado={nivel === undefined || undefined}
              data-usando={usando || undefined}
            >
              <span aria-hidden="true">{NUMEROS_DOS_PILOTOS[token.id]}</span>
              <strong>{token.nome}</strong>
              <b>{efeitoDoToken(token, nivel ?? 1, idioma)}</b>
              <small>
                {nivel === undefined
                  ? NOMES_DAS_RARIDADES[idioma][token.raridade]
                  : nivel === NIVEL_MAXIMO_DO_TOKEN
                    ? t.maximo
                    : t.nivel(nivel)}
              </small>
              {nivel === undefined ? (
                <em>{t.trancado}</em>
              ) : (
                <button
                  type="button"
                  className={usando ? oficina.discreto : oficina.vermelho}
                  aria-pressed={usando}
                  aria-label={`${usando ? t.usando : t.usar}: ${token.nome}`}
                  disabled={ocupado}
                  onClick={() => aoAgir({ acao: 'token', token: usando ? null : token.id })}
                >
                  {usando ? t.usando : t.usar}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Quantos números passam antes do sorteado e quanto a fita corre (ms). */
const PASSAM = 24;
const TEMPO_DO_GIRO = 2600;

interface PropsDoGiro {
  /** null enquanto o servidor sorteia. */
  giro: GiroDTO | null;
  trofeus: number;
  aoGirar: () => void;
  aoFechar: () => void;
}

/** O giro: os números passam, freiam e param no piloto sorteado. */
export function GiroDaRoleta({ giro, trofeus, aoGirar, aoFechar }: PropsDoGiro) {
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();
  const janela = useRef<HTMLDialogElement>(null);
  const [calmo] = useState(preferePoucoMovimento);
  const [passou, setPassou] = useState(calmo);
  const sorteado = giro && TOKENS.find(({ id }) => id === giro.token);
  const parou = passou && sorteado;
  const fita = useMemo(
    () =>
      sorteado
        ? [
            ...Array.from(
              { length: PASSAM },
              (_, indice) => TOKENS[(indice * 7 + 3) % TOKENS.length] as TokenDePiloto,
            ),
            sorteado,
          ]
        : [],
    [sorteado],
  );

  useEffect(() => {
    const elemento = janela.current;
    if (!elemento || elemento.open) return;
    if (typeof elemento.showModal === 'function') elemento.showModal();
    else elemento.setAttribute('open', '');
  }, []);

  useEffect(() => {
    if (!sorteado || passou) return;
    const relogio = window.setTimeout(() => setPassou(true), TEMPO_DO_GIRO);
    return () => window.clearTimeout(relogio);
  }, [sorteado, passou]);

  useEffect(() => {
    if (parou) janela.current?.querySelector<HTMLElement>('[data-seguir]')?.focus();
  }, [parou]);

  return createPortal(
    <dialog
      ref={janela}
      className={styles.giro}
      aria-label={t.roleta}
      style={sorteado && parou ? corDo(sorteado) : undefined}
      onCancel={(evento) => {
        evento.preventDefault();
        if (parou) aoFechar();
      }}
      onClick={() => {
        if (sorteado && !passou) setPassou(true);
      }}
    >
      <div>
        <h2>{t.roleta}</h2>
        {parou ? (
          <div className={styles.sorteado} role="status">
            <span aria-hidden="true">{NUMEROS_DOS_PILOTOS[sorteado.id]}</span>
            <small>{NOMES_DAS_RARIDADES[idioma][sorteado.raridade]}</small>
            <strong>{sorteado.nome}</strong>
            <b>{efeitoDoToken(sorteado, giro.nivel, idioma)}</b>
            <em>
              {giro.resultado === 'novo'
                ? t.novo
                : giro.resultado === 'subiu'
                  ? t.subiu(giro.nivel)
                  : t.repetido(giro.fragmentos)}
            </em>
          </div>
        ) : (
          <div className={styles.janelinha} aria-hidden="true">
            <ol
              data-girando={sorteado ? '' : undefined}
              style={{ '--passam': PASSAM, '--tempo': `${TEMPO_DO_GIRO}ms` } as CSSProperties}
            >
              {fita.map((token, indice) => (
                <li key={indice} style={corDo(token)}>
                  {NUMEROS_DOS_PILOTOS[token.id]}
                </li>
              ))}
            </ol>
          </div>
        )}
        {parou && (
          <div className={styles.botoes}>
            {trofeus > 0 && (
              <button type="button" data-seguir className={oficina.dourado} onClick={aoGirar}>
                {t.outro}
              </button>
            )}
            <button type="button" data-seguir className={oficina.vermelho} onClick={aoFechar}>
              {t.continuar}
            </button>
          </div>
        )}
      </div>
    </dialog>,
    document.body,
  );
}
