import { useState } from 'react';
import { useTextos } from '../../../shared/i18n/idioma';
import type { Trecho } from '../primeira-pessoa/diretor';
import { TEXTOS_DA_CORRIDA } from '../textos';
import type { Acontecimento, TemposDaCorrida } from './acontecimentos';
import { IconeDoMomento } from './IconeDoMomento';
import {
  destaques,
  FILTROS,
  type FiltroDeMomentos,
  filtrar,
  iconeDo,
  linhaDoTempo,
  trechosDe,
} from './momentos';
import styles from './Momentos.module.css';
import { TEXTOS_DOS_MOMENTOS } from './textosDosMomentos';

interface Props {
  corrida: TemposDaCorrida;
  /** O que já aconteceu na tela, em ordem de relógio. */
  momentos: readonly Acontecimento[];
  /** O tamanho da linha do tempo (s de corrida). */
  duracao: number;
  /** Onde a corrida está agora (null: já acabou). */
  agora: number | null;
  voce: number | null;
  nome: (indice?: number) => string;
  aoVer: (trechos: Trecho[]) => void;
}

/** A corrida contada em ícones: um toque mostra o lance de novo. */
export function MomentosDaCorrida({ corrida, momentos, duracao, agora, voce, nome, aoVer }: Props) {
  const t = useTextos(TEXTOS_DOS_MOMENTOS);
  const tc = useTextos(TEXTOS_DA_CORRIDA);
  const [filtro, setFiltro] = useState<FiltroDeMomentos>('tudo');
  const escolhidos = filtrar(momentos, filtro, voce);
  const pontos = linhaDoTempo(escolhidos, duracao, { voce, soDestaques: filtro === 'tudo' });
  const ver = (lista: readonly Acontecimento[]) => {
    const trechos = trechosDe(corrida, lista);
    if (trechos.length > 0) aoVer(trechos);
  };
  const oMelhor =
    agora === null && filtro === 'tudo' ? destaques(corrida, momentos, voce) : escolhidos;

  return (
    <div className={styles.momentos}>
      <div className={styles.filtros} role="group" aria-label={t.filtros}>
        {FILTROS.filter((item) => item !== 'seus' || voce !== null).map((item) => (
          <button
            key={item}
            type="button"
            aria-pressed={filtro === item}
            onClick={() => setFiltro(item)}
          >
            {t.filtro[item]}
          </button>
        ))}
      </div>
      <div className={styles.linha} role="group" aria-label={t.linha}>
        <span className={styles.trilho} aria-hidden="true">
          <span
            style={{
              width: `${agora === null ? 100 : Math.max(0, Math.min(1, agora / duracao)) * 100}%`,
            }}
          />
        </span>
        {pontos.map(({ lugar, principal, todos }) => {
          const icone = iconeDo(principal.evento);
          const texto = tc.evento(principal.evento, nome);
          return (
            icone && (
              <button
                key={lugar}
                type="button"
                className={styles.ponto}
                style={{ gridColumn: lugar + 1 }}
                data-seu={
                  todos.some(({ evento }) => evento.carro === voce || evento.alvo === voce)
                    ? 'sim'
                    : 'nao'
                }
                aria-label={`${t.verMomento(texto)}${todos.length > 1 ? ` ${t.mais(todos.length - 1)}` : ''}`}
                title={`${t.volta(principal.volta)} · ${texto}`}
                onClick={() => ver(todos)}
              >
                <IconeDoMomento id={icone} />
                {todos.length > 1 && <small aria-hidden="true">{todos.length}</small>}
              </button>
            )
          );
        })}
      </div>
      {agora === null && trechosDe(corrida, oMelhor).length > 0 && (
        <button type="button" className={styles.verTudo} onClick={() => ver(oMelhor)}>
          ▶ {t.melhores}
        </button>
      )}
      {escolhidos.length === 0 ? (
        <p className={styles.nada}>{t.nada}</p>
      ) : (
        <ol className={styles.lista}>
          {[...escolhidos].reverse().map((momento) => {
            const { id, evento, volta } = momento;
            const texto = tc.evento(evento, nome);
            const icone = iconeDo(evento);
            return (
              <li key={id} data-seu={evento.carro === voce || evento.alvo === voce ? 'sim' : 'nao'}>
                <span className={styles.volta}>{t.volta(volta)}</span>
                <span className={styles.icone}>{icone && <IconeDoMomento id={icone} />}</span>
                <span>{texto}</span>
                {icone && (
                  <button
                    type="button"
                    className={styles.ver}
                    aria-label={t.verMomento(texto)}
                    onClick={() => ver([momento])}
                  >
                    ▶ {t.ver}
                  </button>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
