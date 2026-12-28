import { HORA, PRECO_DA_HORA } from '@drs/contracts';
import { useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router';
import { useIdioma, useLocale, useTextos } from '../../shared/i18n/idioma';
import { formatarCreditos } from '../montagem/loja';
import type { AcaoDiaria, DiarioNaTela } from './api';
import { Bau } from './Bau';
import { NOMES_DOS_BAUS } from './cartas';
import styles from './Oficina.module.css';
import { contagem, useAgora } from './relogio';

const TEXTOS = {
  pt: {
    titulo: 'Baús da corrida',
    abrir: 'Abrir!',
    comecar: 'Começar a abrir',
    horas: (n: number) => `${n} horas`,
    ja: (preco: string) => `Abrir já · ${preco}`,
    livre: 'Vaga livre',
    corra: 'Corra e ganhe um baú',
    rotulo: (acao: string, bau: string) => `${acao}: ${bau}`,
  },
  en: {
    titulo: 'Race crates',
    abrir: 'Open!',
    comecar: 'Start opening',
    horas: (n: number) => `${n} hours`,
    ja: (preco: string) => `Open now · ${preco}`,
    livre: 'Free slot',
    corra: 'Race and win a crate',
    rotulo: (acao: string, bau: string) => `${acao}: ${bau}`,
  },
};

interface Props {
  diario: DiarioNaTela;
  creditos: number;
  gratis: boolean;
  ocupado: boolean;
  aoAgir: (acao: AcaoDiaria) => void;
}

/** As 4 vagas dos baús que se ganham correndo: um abre por vez. */
export function VagasDeBau({ diario, creditos, gratis, ocupado, aoAgir }: Props) {
  const t = useTextos(TEXTOS);
  const nomes = NOMES_DOS_BAUS[useIdioma()];
  const locale = useLocale();
  const agora = useAgora(diario);
  // Quem vem do resultado da corrida ("Abrir baú") já para no baú que ganhou.
  const lista = useRef<HTMLUListElement>(null);
  const { hash } = useLocation();
  useEffect(() => {
    if (hash === '#baus') lista.current?.scrollIntoView({ block: 'center' });
  }, [hash]);
  const vagas = diario.vagas.map((vaga) => {
    if (!vaga) return null;
    const falta = vaga.abreEm === null ? vaga.demora : Math.max(0, vaga.abreEm - agora);
    const estado = vaga.abreEm === null ? 'fechado' : falta > 0 ? 'abrindo' : 'pronto';
    return { ...vaga, falta, estado };
  });
  const temUmAbrindo = vagas.some((vaga) => vaga?.estado === 'abrindo');

  return (
    <ul ref={lista} className={styles.vagas} aria-label={t.titulo}>
      {vagas.map((vaga, indice) => {
        if (!vaga) {
          return (
            <li key={indice} className={styles.vagaLivre}>
              <span aria-hidden="true">+</span>
              <b>{t.livre}</b>
              <Link to="/corrida">{t.corra}</Link>
            </li>
          );
        }

        const { id, tipo, estado, falta } = vaga;
        const preco = gratis ? 0 : Math.ceil(falta / HORA) * PRECO_DA_HORA;
        const abrirJa = t.ja(formatarCreditos(preco, locale));
        const pagar = (
          <button
            type="button"
            className={styles.discreto}
            disabled={ocupado || creditos < preco}
            aria-label={t.rotulo(abrirJa, nomes[tipo])}
            onClick={() => aoAgir({ acao: 'bau', pedido: { tipo: 'vaga', id, pagar: true } })}
          >
            {abrirJa}
          </button>
        );
        return (
          <li key={id} className={styles.vaga} data-estado={estado}>
            <Bau tipo={tipo} />
            <b>{nomes[tipo]}</b>
            {estado === 'pronto' ? (
              <button
                type="button"
                className={styles.dourado}
                disabled={ocupado}
                aria-label={t.rotulo(t.abrir, nomes[tipo])}
                onClick={() => aoAgir({ acao: 'bau', pedido: { tipo: 'vaga', id } })}
              >
                {t.abrir}
              </button>
            ) : estado === 'abrindo' ? (
              <>
                <time className={styles.tempo}>{contagem(falta)}</time>
                {pagar}
              </>
            ) : (
              <>
                <small>{t.horas(vaga.demora / HORA)}</small>
                {temUmAbrindo ? (
                  pagar
                ) : (
                  <button
                    type="button"
                    className={styles.discreto}
                    disabled={ocupado}
                    aria-label={t.rotulo(t.comecar, nomes[tipo])}
                    onClick={() => aoAgir({ acao: 'iniciar', id })}
                  >
                    {t.comecar}
                  </button>
                )}
              </>
            )}
          </li>
        );
      })}
    </ul>
  );
}
