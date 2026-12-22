import { useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useTextos } from '../../shared/i18n/idioma';
import { temWebgl } from '../garagem/suporte';
import { nomeDoTermo } from '../glossario/noIdioma';
import { CaminhoDosDados } from '../caminho-dos-dados/CaminhoDosDados';
import { Carro3DExplicado } from './Carro3DExplicado';
import styles from './CarroExplicadoPage.module.css';
import { pecasNoIdioma } from './pecas';

const TEXTOS = {
  pt: {
    titulo: 'O carro de F1 explicado',
    porDentro: 'O carro por dentro',
    resumo:
      'Escolha uma peça para ver o que ela faz. Arraste o carro para girar e use a roda do mouse ou o gesto de pinça para aproximar.',
    sem3d: 'Este navegador não consegue mostrar 3D, mas todas as peças estão explicadas na lista.',
    vistas: 'O que ver',
    verPecas: 'Peças',
    verDados: 'Caminho dos dados',
    tituloDosDados: 'O caminho dos dados na F1',
    resumoDosDados:
      'Do sensor no pneu até a sua tela: siga os dados de um carro de F1, parada por parada.',
    pecas: 'Peças do carro',
    explicacao: 'Explicação da peça',
    noGlossario: 'No glossário:',
    toque: 'Toque numa peça da lista ou num número no carro para ver a explicação.',
    historia: 'Como os carros mudaram desde 1950 →',
    volante: 'Ver o volante em 3D, botão por botão →',
  },
  en: {
    titulo: 'The F1 car explained',
    porDentro: 'Inside the car',
    resumo:
      'Pick a part to see what it does. Drag the car to rotate it and use the mouse wheel or pinch to zoom.',
    sem3d: 'This browser cannot show 3D, but every part is explained in the list.',
    vistas: 'What to see',
    verPecas: 'Parts',
    verDados: 'The path of the data',
    tituloDosDados: 'The path of F1 data',
    resumoDosDados:
      'From the sensor in the tyre to your screen: follow an F1 car’s data, stop by stop.',
    pecas: 'Car parts',
    explicacao: 'What the part does',
    noGlossario: 'In the glossary:',
    toque: 'Tap a part in the list or a number on the car to see what it does.',
    historia: 'How the cars changed since 1950 →',
    volante: 'See the wheel in 3D, button by button →',
  },
};

export function CarroExplicadoPage() {
  const [parametros, setParametros] = useSearchParams();
  const [com3d] = useState(temWebgl);
  const t = useTextos(TEXTOS);
  const pecas = pecasNoIdioma();
  const idDaPeca = parametros.get('peca');
  const peca = pecas.find((candidata) => candidata.id === idDaPeca) ?? null;

  const nosDados = parametros.get('ver') === 'dados';

  const detalhe = useRef<HTMLElement>(null);

  function selecionar(id: string) {
    setParametros(id === peca?.id ? {} : { peca: id }, { replace: true, preventScrollReset: true });
  }

  /**
   * No celular, a lista fica abaixo do carro: escolher uma peça nela leva de
   * volta ao carro (preso no alto) com a explicação logo embaixo.
   */
  function selecionarNaLista(id: string) {
    selecionar(id);

    if (id !== peca?.id && window.matchMedia?.('(max-width: 900px)').matches) {
      const suave = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      detalhe.current?.scrollIntoView({ behavior: suave ? 'smooth' : 'auto', block: 'start' });
    }
  }

  return (
    <>
      <title>{`${nosDados ? t.tituloDosDados : t.titulo} · DRS`}</title>

      <header className={styles.topo}>
        <h1 className={styles.titulo}>{nosDados ? t.verDados : t.porDentro}</h1>
        <p className={styles.resumo}>{nosDados ? t.resumoDosDados : t.resumo}</p>
      </header>

      <nav aria-label={t.vistas} className={styles.vistas}>
        <Link to="/carro" className={styles.vista} aria-current={nosDados ? undefined : 'page'}>
          {t.verPecas}
        </Link>
        <Link
          to="/carro?ver=dados"
          className={styles.vista}
          aria-current={nosDados ? 'page' : undefined}
        >
          {t.verDados}
        </Link>
      </nav>

      {nosDados ? (
        <CaminhoDosDados com3d={com3d} />
      ) : (
        <div className={styles.layout}>
          {com3d ? (
            <Carro3DExplicado selecionada={peca?.id ?? null} aoSelecionar={selecionar} />
          ) : (
            <p className={styles.sem3d}>{t.sem3d}</p>
          )}

          <div className={styles.lateral}>
            <ol className={styles.pecas} aria-label={t.pecas}>
              {pecas.map((item, indice) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className={item.id === peca?.id ? styles.pecaAtiva : styles.peca}
                    aria-pressed={item.id === peca?.id}
                    onClick={() => selecionarNaLista(item.id)}
                  >
                    <span className={styles.numero}>{indice + 1}</span>
                    {item.nome}
                  </button>
                </li>
              ))}
            </ol>

            <section
              ref={detalhe}
              className={styles.detalhe}
              aria-live="polite"
              aria-label={t.explicacao}
            >
              {peca ? (
                <>
                  <h2 className={styles.nomeDaPeca}>{peca.nome}</h2>
                  <p className={styles.texto}>{peca.texto}</p>
                  {peca.id === 'volante' && (
                    <Link to="/volante" className={styles.atalho}>
                      {t.volante}
                    </Link>
                  )}
                  {peca.termos.length > 0 && (
                    <p className={styles.termos}>
                      {t.noGlossario}{' '}
                      {peca.termos.map((id, indice) => (
                        <span key={id}>
                          {indice > 0 && ', '}
                          <Link to={`/glossario#${id}`}>{nomeDoTermo(id) ?? id}</Link>
                        </span>
                      ))}
                    </p>
                  )}
                </>
              ) : (
                <p className={styles.texto}>{t.toque}</p>
              )}
            </section>

            <Link to="/historia/carros" className={styles.atalho}>
              {t.historia}
            </Link>
          </div>
        </div>
      )}
    </>
  );
}
