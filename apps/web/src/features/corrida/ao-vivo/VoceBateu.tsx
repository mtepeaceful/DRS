import { useState } from 'react';
import { useTextos } from '../../../shared/i18n/idioma';
import botao from '../../../shared/ui/botao.module.css';
import type { FimDeProva } from './causa';
import styles from './Momentos.module.css';
import { TEXTOS_DOS_MOMENTOS } from './textosDosMomentos';
import { useFimDeProva } from './useFimDeProva';

type Nome = (indice?: number) => string;

export interface CarroParaSeguir {
  indice: number;
  por: 'lider' | 'aFrente' | 'rival';
}

interface Props {
  fim: FimDeProva;
  nome: Nome;
  cores: readonly string[];
  /** Quem dá para acompanhar daqui para a frente. */
  paraSeguir: readonly CarroParaSeguir[];
  pulando: boolean;
  /** Na sala, o resultado sai antes do prêmio. */
  sala?: { aoSair: () => void } | undefined;
  aoVer: () => void;
  aoSeguir: (indice: number) => void;
  aoIrParaOResultado: () => void;
}

/** O cartão de quando a sua corrida acaba antes: o que houve e o que dá para fazer agora. */
export function VoceBateu({
  fim,
  nome,
  cores,
  paraSeguir,
  pulando,
  sala,
  aoVer,
  aoSeguir,
  aoIrParaOResultado,
}: Props) {
  const t = useTextos(TEXTOS_DOS_MOMENTOS);
  const textos = useFimDeProva(fim, nome);
  const [passo, setPasso] = useState<'cartao' | 'quem' | 'resultado'>('cartao');
  const rotulo = { lider: t.lider, aFrente: t.aFrente, rival: t.rival };
  if (!textos) return null;
  const continuar = () => {
    // Só um carro na pista: não há o que escolher.
    if (paraSeguir.length === 1 && paraSeguir[0]) aoSeguir(paraSeguir[0].indice);
    else setPasso('quem');
  };

  return (
    <div className={styles.cartao} role="dialog" aria-label={textos.titulo}>
      {passo === 'quem' ? (
        <>
          <strong>{t.quem}</strong>
          {paraSeguir.map(({ indice, por }) => (
            <button
              key={indice}
              type="button"
              className={styles.carro}
              onClick={() => aoSeguir(indice)}
            >
              <span style={{ background: cores[indice] }} aria-hidden="true" />
              <strong>{nome(indice)}</strong>
              <small>{rotulo[por]}</small>
            </button>
          ))}
          <button type="button" className={styles.link} onClick={() => setPasso('cartao')}>
            {t.voltar}
          </button>
        </>
      ) : (
        <>
          <strong role="status">{textos.titulo}</strong>
          <p>{textos.causa}</p>
          {passo === 'resultado' && sala ? (
            <>
              <p className={styles.dica}>{textos.dica}</p>
              <p>{t.premioDepois}</p>
              <button type="button" className={botao.primario} onClick={sala.aoSair}>
                {t.sairDaSala}
              </button>
              <button type="button" className={botao.secundario} onClick={continuar}>
                {t.voltarAAssistir}
              </button>
            </>
          ) : (
            <>
              <button type="button" className={botao.primario} onClick={aoVer}>
                ▶ {fim.bateu ? t.verABatida : t.verOQueHouve}
              </button>
              <button type="button" className={botao.secundario} onClick={continuar}>
                {t.continuar}
              </button>
              <button
                type="button"
                className={botao.secundario}
                disabled={pulando}
                onClick={() => (sala ? setPasso('resultado') : aoIrParaOResultado())}
              >
                {t.resultado}
              </button>
            </>
          )}
        </>
      )}
    </div>
  );
}
