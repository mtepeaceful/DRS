import { BORDAS, liberado, TITULOS, type VisualDoPerfilDTO } from '@drs/contracts';
import type { ReactNode } from 'react';
import { useIdioma, useTextos } from '../../shared/i18n/idioma';
import { useMensagemDaConta } from '../conta/mensagens';
import { useAcaoDiaria } from '../oficina/api';
import { COMO_GANHAR, NOMES_DAS_BORDAS, NOMES_DOS_TITULOS } from './titulos';
import type { MeuVisual } from './useMeuVisual';
import styles from './VisualDoPerfil.module.css';

const TEXTOS = {
  pt: {
    trocar: 'Trocar título e borda',
    titulo: 'Título',
    borda: 'Borda',
    nivel: (n: number) => `Nível ${n}`,
  },
  en: {
    trocar: 'Change title and border',
    titulo: 'Title',
    borda: 'Border',
    nivel: (n: number) => `Level ${n}`,
  },
};

/** O título embaixo do apelido. */
export function TituloDoPerfil({ visual }: { visual: VisualDoPerfilDTO }) {
  const idioma = useIdioma();

  return (
    <p className={styles.titulo} data-borda={visual.borda}>
      {NOMES_DOS_TITULOS[idioma][visual.titulo]}
    </p>
  );
}

/** A borda em volta do carro exposto. */
export function MolduraDoPerfil({
  visual,
  children,
}: {
  visual: VisualDoPerfilDTO | undefined;
  children: ReactNode;
}) {
  return (
    <div className={styles.moldura} data-borda={visual?.borda ?? 'simples'}>
      {children}
    </div>
  );
}

/** O dono escolhe o título e a borda; o que falta mostra como ganhar. */
export function EscolherVisual({ visual, inventario, nivel, tudo }: MeuVisual) {
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();
  const mensagem = useMensagemDaConta();
  const acao = useAcaoDiaria();

  function usar(mudanca: Partial<VisualDoPerfilDTO>) {
    acao.mutate({ acao: 'visual', visual: { ...visual, ...mudanca } });
  }

  function falta(item: (typeof TITULOS)[number] | (typeof BORDAS)[number]) {
    if (tudo || liberado(item, nivel, inventario)) return null;
    return 'nivel' in item ? t.nivel(item.nivel) : COMO_GANHAR[idioma][item.feito];
  }

  return (
    <details className={styles.escolher}>
      <summary>{t.trocar}</summary>
      <div role="group" aria-label={t.titulo}>
        <b>{t.titulo}</b>
        {TITULOS.map((item) => {
          const como = falta(item);
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={visual.titulo === item.id}
              disabled={como !== null || acao.isPending}
              onClick={() => usar({ titulo: item.id })}
            >
              {NOMES_DOS_TITULOS[idioma][item.id]}
              {como && <small>{como}</small>}
            </button>
          );
        })}
      </div>
      <div role="group" aria-label={t.borda}>
        <b>{t.borda}</b>
        {BORDAS.map((item) => {
          const como = falta(item);
          return (
            <button
              key={item.id}
              type="button"
              data-borda={item.id}
              aria-pressed={visual.borda === item.id}
              disabled={como !== null || acao.isPending}
              onClick={() => usar({ borda: item.id })}
            >
              {NOMES_DAS_BORDAS[idioma][item.id]}
              {como && <small>{como}</small>}
            </button>
          );
        })}
      </div>
      {acao.error && <p role="alert">{mensagem(acao.error)}</p>}
    </details>
  );
}
