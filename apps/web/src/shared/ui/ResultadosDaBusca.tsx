import { useQuery } from '@tanstack/react-query';
import { type KeyboardEvent, useDeferredValue, useId, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { listaDeCircuitos } from '../../features/circuitos/api';
import { equipesDaHistoria } from '../../features/dicionario/api';
import { termosNoIdioma } from '../../features/glossario/noIdioma';
import { pilotosDoGrid } from '../../features/pilotos/api';
import { pilotosDaHistoria } from '../../features/pilotos-da-historia/api';
import { useTextos } from '../i18n/idioma';
import { semAcento } from '../lib/texto';
import { Icone, type NomeDoIcone } from './Icone';
import { useGrupos } from './navegacao';
import styles from './Busca.module.css';

const TEXTOS = {
  pt: {
    campo: 'O que você procura?',
    paginas: 'Páginas',
    grid: 'Pilotos do grid',
    equipes: 'Equipes',
    circuitos: 'Circuitos',
    glossario: 'Glossário',
    historia: 'Pilotos da história',
    nada: 'Nada encontrado. Tente o nome de um piloto, equipe, pista ou termo.',
    dica: 'Comece a digitar ou escolha uma página.',
  },
  en: {
    campo: 'What are you looking for?',
    paginas: 'Pages',
    grid: 'Grid drivers',
    equipes: 'Teams',
    circuitos: 'Circuits',
    glossario: 'Glossary',
    historia: 'Drivers in history',
    nada: 'Nothing found. Try a driver, team, track or term.',
    dica: 'Start typing or pick a page.',
  },
};

interface Resultado {
  para: string;
  nome: string;
  detalhe?: string | undefined;
  icone?: NomeDoIcone | undefined;
}

const POR_GRUPO = 5;

function filtrar<T>(itens: T[] | undefined, busca: string, textos: (item: T) => string[]) {
  if (!itens || !busca) return [];

  return itens
    .filter((item) => textos(item).some((texto) => semAcento(texto).includes(busca)))
    .slice(0, POR_GRUPO);
}

export function ResultadosDaBusca({
  fechar,
  rotuloFechar,
}: {
  fechar: () => void;
  rotuloFechar: string;
}) {
  const t = useTextos(TEXTOS);
  const grupos = useGrupos();
  const [texto, setTexto] = useState('');
  const busca = semAcento(useDeferredValue(texto).trim());
  const lista = useId();

  const grid = useQuery(pilotosDoGrid);
  const equipes = useQuery(equipesDaHistoria);
  const circuitos = useQuery(listaDeCircuitos);
  const historia = useQuery(pilotosDaHistoria);

  const secoes = useMemo(() => {
    const paginas = grupos.flatMap((grupo) => grupo.paginas);
    const resultado: { titulo: string; icone: NomeDoIcone; itens: Resultado[] }[] = [
      {
        titulo: t.paginas,
        icone: 'calendario',
        itens: (busca
          ? paginas.filter((p) => semAcento(`${p.nome} ${p.descricao}`).includes(busca))
          : paginas
        ).map((p) => ({ para: p.para, nome: p.nome, detalhe: p.descricao, icone: p.icone })),
      },
      {
        titulo: t.grid,
        icone: 'pilotos',
        itens: filtrar(grid.data?.itens, busca, (p) => [p.nome, p.equipe.nome]).map((p) => ({
          para: `/pilotos/${p.id}`,
          nome: p.nome,
          detalhe: p.equipe.nome,
        })),
      },
      {
        titulo: t.equipes,
        icone: 'equipes',
        itens: filtrar(
          equipes.data?.toSorted((a, b) => Number(b.noGridAtual) - Number(a.noGridAtual)),
          busca,
          (e) => [e.nome],
        ).map((e) => ({ para: `/equipes/${e.id}`, nome: e.nome, detalhe: e.pais ?? undefined })),
      },
      {
        titulo: t.circuitos,
        icone: 'circuitos',
        itens: filtrar(circuitos.data, busca, (c) => [c.nome, c.cidade, c.pais]).map((c) => ({
          para: `/circuitos/${c.id}`,
          nome: c.nome,
          detalhe: `${c.cidade}, ${c.pais}`,
        })),
      },
      {
        titulo: t.glossario,
        icone: 'glossario',
        itens: filtrar(termosNoIdioma(), busca, (termo) => [termo.nome]).map((termo) => ({
          para: `/glossario#${termo.id}`,
          nome: termo.nome,
        })),
      },
      {
        titulo: t.historia,
        icone: 'pilotosDaHistoria',
        itens: filtrar(historia.data, busca, (p) => [p.nome]).map((p) => ({
          para: `/historia/pilotos/${p.id}`,
          nome: p.nome,
        })),
      },
    ];

    return resultado.filter((secao) => secao.itens.length > 0);
  }, [busca, circuitos.data, equipes.data, grid.data, grupos, historia.data, t]);

  // Setas para cima e para baixo andam entre o campo e os resultados.
  const aoTeclar = (evento: KeyboardEvent<HTMLDivElement>) => {
    if (evento.key !== 'ArrowDown' && evento.key !== 'ArrowUp') return;

    const alvos = Array.from(
      evento.currentTarget.querySelectorAll<HTMLElement>('input, [data-resultado]'),
    );
    const agora = alvos.indexOf(document.activeElement as HTMLElement);
    const proximo = alvos[agora + (evento.key === 'ArrowDown' ? 1 : -1)];

    if (proximo) {
      evento.preventDefault();
      proximo.focus();
    }
  };

  return (
    <div className={styles.conteudo} onKeyDown={aoTeclar}>
      <div className={styles.topo}>
        <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.lupa}>
          <circle cx="10.5" cy="10.5" r="6.5" />
          <path d="M15.5 15.5L21 21" />
        </svg>
        <input
          autoFocus
          type="search"
          className={styles.entrada}
          placeholder={t.campo}
          aria-label={t.campo}
          aria-controls={lista}
          value={texto}
          onChange={(evento) => setTexto(evento.target.value)}
        />
        <button type="button" className={styles.fechar} onClick={fechar} aria-label={rotuloFechar}>
          Esc
        </button>
      </div>

      <div id={lista} className={styles.resultados} aria-live="polite">
        {secoes.length === 0 ? (
          <p className={styles.vazio}>{t.nada}</p>
        ) : (
          <>
            {!busca && <p className={styles.vazio}>{t.dica}</p>}
            {secoes.map((secao) => (
              <section key={secao.titulo} className={styles.secao}>
                <h2 className={styles.tituloDaSecao}>{secao.titulo}</h2>
                <ul className={styles.itens}>
                  {secao.itens.map((item) => (
                    <li key={item.para}>
                      <Link to={item.para} className={styles.resultado} data-resultado="">
                        <span className={styles.iconeDoResultado}>
                          <Icone nome={item.icone ?? secao.icone} />
                        </span>
                        <span className={styles.nome}>{item.nome}</span>
                        {item.detalhe && <span className={styles.detalhe}>{item.detalhe}</span>}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
