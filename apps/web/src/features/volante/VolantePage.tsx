import { useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useTextos } from '../../shared/i18n/idioma';
import { temWebgl } from '../garagem/suporte';
import { carroDaEquipe } from '../garagem/modelos';
import { EQUIPES, type EquipeDaGaragem } from '../montagem/catalogo';
import { nomeDoTermo } from '../glossario/noIdioma';
import { Volante3D } from './Volante3D';
import styles from './VolantePage.module.css';
import { pontosNoIdioma } from './pontos';

const TEXTOS = {
  pt: {
    titulo: 'O volante de F1 explicado',
    cabecalho: 'O volante por dentro',
    resumo:
      'Mais de 20 botões, seletores e borboletas num volante que custa o preço de um carro. Escolha um número para ver o que cada um faz, troque a equipe e vire o volante para ver as borboletas atrás. Cada equipe arruma os botões do seu jeito: os números marcam o botão equivalente no volante escolhido.',
    equipe: 'Volante da equipe',
    sem3d: 'Este navegador não consegue mostrar 3D, mas tudo está explicado na lista.',
    pontos: 'Partes do volante',
    explicacao: 'Explicação',
    noGlossario: 'No glossário:',
    toque: 'Toque num número no volante ou numa parte da lista para ver a explicação.',
    garagem: 'Ponha este volante no seu carro, na garagem →',
    carro: '← O carro inteiro por dentro',
  },
  en: {
    titulo: 'The F1 steering wheel explained',
    cabecalho: 'Inside the steering wheel',
    resumo:
      'More than 20 buttons, dials and paddles on a wheel that costs as much as a road car. Pick a number to see what each one does, switch teams and turn the wheel around to see the paddles behind it. Every team lays out its buttons its own way: the numbers mark the matching button on the chosen wheel.',
    equipe: 'Team wheel',
    sem3d: 'This browser cannot show 3D, but everything is explained in the list.',
    pontos: 'Parts of the wheel',
    explicacao: 'What it does',
    noGlossario: 'In the glossary:',
    toque: 'Tap a number on the wheel or a part in the list to see what it does.',
    garagem: 'Put this wheel on your car in the garage →',
    carro: '← The whole car inside',
  },
};

export function VolantePage() {
  const [parametros, setParametros] = useSearchParams();
  const [com3d] = useState(temWebgl);
  const t = useTextos(TEXTOS);
  const equipe =
    EQUIPES.find((item) => item.id === parametros.get('equipe')) ?? (EQUIPES[0] as EquipeDaGaragem);
  // Cada volante mostra os botões que tem.
  const pontos = pontosNoIdioma(carroDaEquipe(equipe.id));
  const idDoPonto = parametros.get('parte');
  const ponto = pontos.find((candidato) => candidato.id === idDoPonto) ?? null;
  const detalhe = useRef<HTMLElement>(null);

  function mudar(chave: string, valor: string | null) {
    const novos = new URLSearchParams(parametros);
    if (valor) {
      novos.set(chave, valor);
    } else {
      novos.delete(chave);
    }
    setParametros(novos, { replace: true, preventScrollReset: true });
  }

  function selecionar(id: string) {
    mudar('parte', id === ponto?.id ? null : id);
  }

  function selecionarNaLista(id: string) {
    selecionar(id);
    if (id !== ponto?.id && window.matchMedia?.('(max-width: 900px)').matches) {
      const suave = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      detalhe.current?.scrollIntoView({ behavior: suave ? 'smooth' : 'auto', block: 'start' });
    }
  }

  return (
    <>
      <title>{`${t.titulo} · DRS`}</title>

      <header className={styles.topo}>
        <h1 className={styles.titulo}>{t.cabecalho}</h1>
        <p className={styles.resumo}>{t.resumo}</p>
      </header>

      <div className={styles.equipes} role="group" aria-label={t.equipe}>
        {EQUIPES.map((item) => (
          <button
            key={item.id}
            type="button"
            className={item.id === equipe.id ? styles.equipeAtiva : styles.equipe}
            style={{ '--cor-da-equipe': item.cor } as React.CSSProperties}
            aria-pressed={item.id === equipe.id}
            onClick={() => mudar('equipe', item.id === EQUIPES[0]?.id ? null : item.id)}
          >
            {item.nome}
          </button>
        ))}
      </div>

      <div className={styles.layout}>
        {com3d ? (
          <Volante3D
            modelo={carroDaEquipe(equipe.id)}
            selecionado={ponto?.id ?? null}
            aoSelecionar={selecionar}
          />
        ) : (
          <p className={styles.sem3d}>{t.sem3d}</p>
        )}

        <div className={styles.lateral}>
          <ol className={styles.pontos} aria-label={t.pontos}>
            {pontos.map((item, indice) => (
              <li key={item.id}>
                <button
                  type="button"
                  className={item.id === ponto?.id ? styles.pontoAtivo : styles.ponto}
                  aria-pressed={item.id === ponto?.id}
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
            {ponto ? (
              <>
                <h2 className={styles.nome}>{ponto.nome}</h2>
                <p className={styles.texto}>{ponto.texto}</p>
                {ponto.termos.length > 0 && (
                  <p className={styles.termos}>
                    {t.noGlossario}{' '}
                    {ponto.termos.map((id, indice) => (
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

          <Link to={`/garagem?volante=${equipe.id}`} className={styles.atalho}>
            {t.garagem}
          </Link>
          <Link to="/carro?peca=volante" className={styles.atalho}>
            {t.carro}
          </Link>
        </div>
      </div>
    </>
  );
}
