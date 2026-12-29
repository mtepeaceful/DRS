import { useTextos } from '../../../shared/i18n/idioma';
import type { Trecho } from '../primeira-pessoa/diretor';
import type { LeitorDoReplay } from './leitorDoReplay';
import styles from './Momentos.module.css';
import { TEXTOS_DOS_MOMENTOS } from './textosDosMomentos';

interface Props {
  /** O leitor muda por dentro: quem usa este componente já ouve as mudanças dele. */
  leitor: LeitorDoReplay;
  trecho: Trecho;
  nome: (indice?: number) => string;
  /** A frase do lance. */
  texto: string | null;
  /** A corrida continua por trás (na sala). */
  segue: boolean;
  aoTrocarDeCamera: () => void;
}

/** Os botões do replay, os mesmos por cima do 2D e do 3D. */
export function ControlesDoReplay({ leitor, trecho, nome, texto, segue, aoTrocarDeCamera }: Props) {
  const textos = useTextos(TEXTOS_DOS_MOMENTOS);
  const t = textos.replay;
  const { outro, pausado, lento, temProximo, origem } = leitor;
  return (
    <div className={styles.replay} data-do-replay role="group" aria-label={t.rotulo}>
      <p role="status">
        <b>REPLAY</b> <span>{textos.volta(trecho.volta)}</span>{' '}
        {texto ??
          (trecho.tipo === 'largada'
            ? t.largada
            : trecho.tipo === 'chegada'
              ? t.chegada(nome(trecho.carro))
              : t.lance(nome(trecho.carro)))}
        {segue && <small>{t.segue}</small>}
      </p>
      <div>
        <button
          type="button"
          aria-label={t.voltar}
          title={t.voltar}
          onClick={() => leitor.voltar()}
        >
          ⟲ 5s
        </button>
        <button
          type="button"
          aria-label={pausado ? t.continuar : t.pausar}
          title={pausado ? t.continuar : t.pausar}
          onClick={() => leitor.pausar()}
        >
          {pausado ? '▶' : '❚❚'}
        </button>
        <button type="button" aria-pressed={lento} onClick={() => leitor.emCameraLenta()}>
          {t.lenta}
        </button>
        <button type="button" onClick={aoTrocarDeCamera}>
          {t.camera}
        </button>
        {outro !== null && (
          <button type="button" onClick={() => leitor.trocarDeCarro()}>
            {t.outro(nome(outro))}
          </button>
        )}
        {temProximo && (
          <button type="button" onClick={() => leitor.proximo()}>
            {t.proximo} ›
          </button>
        )}
        <button type="button" className={styles.sair} onClick={() => leitor.sair()}>
          {origem === 'resultado' ? t.resultado : t.aoVivo}
        </button>
      </div>
    </div>
  );
}
