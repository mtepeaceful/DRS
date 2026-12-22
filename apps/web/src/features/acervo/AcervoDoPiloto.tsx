import type { AcervoDoPilotoDTO } from '@drs/contracts';
import { type ReactNode, useState } from 'react';
import { Link } from 'react-router';
import { porIdioma, useTextos } from '../../shared/i18n/idioma';
import { nomeDoGp } from '../../shared/lib/traducoes';
import { faixasDeAnos } from './anos';
import styles from './acervo.module.css';

const A_VISTA = 5;
const porcentagem = porIdioma(
  (locale) => new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }),
);

type Parentesco = AcervoDoPilotoDTO['parentes'][number]['tipo'];

const TEXTOS = {
  pt: {
    pilotoDoDia: (n: number) => `Piloto do dia: ${n} ${n === 1 ? 'vez' : 'vezes'}`,
    pilotoDoDiaNota: 'Votação do público em cada corrida, desde 2016.',
    votos: (n: string) => `${n}% dos votos`,
    companheiros: 'Companheiros de equipe',
    corridas: (n: number) => (n === 1 ? '1 corrida' : `${n} corridas`),
    familia: 'Família na F1',
    todos: (n: number) => `Ver todos (${n})`,
    menos: 'Ver menos',
    parentesco: {
      PARENT: 'Pai ou mãe',
      CHILD: 'Filho ou filha',
      SIBLING: 'Irmão ou irmã',
      HALF_SIBLING: 'Meio-irmão ou meia-irmã',
      GRANDPARENT: 'Avô ou avó',
      GRANDCHILD: 'Neto ou neta',
      PARENTS_SIBLING: 'Tio ou tia',
      SIBLINGS_CHILD: 'Sobrinho ou sobrinha',
      PARENTS_SIBLINGS_CHILD: 'Primo ou prima',
      GRANDPARENTS_SIBLING: 'Tio-avô ou tia-avó',
      SIBLINGS_GRANDCHILD: 'Sobrinho-neto ou sobrinha-neta',
      PARENT_IN_LAW: 'Sogro ou sogra',
      CHILD_IN_LAW: 'Genro ou nora',
      SIBLING_IN_LAW: 'Cunhado ou cunhada',
      SIBLINGS_CHILD_IN_LAW: 'Casado com sobrinha ou sobrinho',
    } satisfies Record<Parentesco, string> as Record<Parentesco, string>,
  },
  en: {
    pilotoDoDia: (n: number) => `Driver of the Day: ${n} ${n === 1 ? 'time' : 'times'}`,
    pilotoDoDiaNota: 'Fan vote at each race, since 2016.',
    votos: (n: string) => `${n}% of the votes`,
    companheiros: 'Teammates',
    corridas: (n: number) => (n === 1 ? '1 race' : `${n} races`),
    familia: 'Family in F1',
    todos: (n: number) => `See all (${n})`,
    menos: 'Show less',
    parentesco: {
      PARENT: 'Parent',
      CHILD: 'Child',
      SIBLING: 'Sibling',
      HALF_SIBLING: 'Half-sibling',
      GRANDPARENT: 'Grandparent',
      GRANDCHILD: 'Grandchild',
      PARENTS_SIBLING: 'Aunt or uncle',
      SIBLINGS_CHILD: 'Niece or nephew',
      PARENTS_SIBLINGS_CHILD: 'Cousin',
      GRANDPARENTS_SIBLING: 'Great-aunt or great-uncle',
      SIBLINGS_GRANDCHILD: 'Great-niece or great-nephew',
      PARENT_IN_LAW: 'Parent-in-law',
      CHILD_IN_LAW: 'Child-in-law',
      SIBLING_IN_LAW: 'Sibling-in-law',
      SIBLINGS_CHILD_IN_LAW: 'Married to a niece or nephew',
    },
  },
};

interface Item {
  chave: string;
  quem: ReactNode;
  detalhe?: string;
  valor?: string | null;
}

function Cartao({
  id,
  titulo,
  nota,
  itens,
}: {
  id: string;
  titulo: string;
  nota?: string;
  itens: Item[];
}) {
  const t = useTextos(TEXTOS);
  const [aberto, setAberto] = useState(false);

  if (itens.length === 0) {
    return null;
  }

  return (
    <section className={styles.cartao} aria-labelledby={id}>
      <h2 id={id} className={styles.titulo}>
        {titulo}
      </h2>
      {nota && <p className={styles.nota}>{nota}</p>}
      <ul className={styles.lista}>
        {(aberto ? itens : itens.slice(0, A_VISTA)).map((item) => (
          <li key={item.chave}>
            <span className={styles.quem}>
              {item.quem}
              {item.detalhe && <span className={styles.detalhe}>{item.detalhe}</span>}
            </span>
            {item.valor && <span className={styles.valor}>{item.valor}</span>}
          </li>
        ))}
      </ul>
      {itens.length > A_VISTA && (
        <button
          type="button"
          className={styles.mais}
          aria-expanded={aberto}
          onClick={() => setAberto(!aberto)}
        >
          {aberto ? t.menos : t.todos(itens.length)}
        </button>
      )}
    </section>
  );
}

function Nome({ id, nome }: { id: string | null; nome: string }) {
  return id ? (
    <Link to={`/historia/pilotos/${id}`} className={styles.link}>
      {nome}
    </Link>
  ) : (
    nome
  );
}

export function AcervoDoPiloto({ acervo }: { acervo: AcervoDoPilotoDTO }) {
  const t = useTextos(TEXTOS);

  return (
    <>
      <Cartao
        id="companheiros-do-piloto"
        titulo={t.companheiros}
        itens={acervo.companheiros.map((outro) => ({
          chave: outro.id ?? outro.nome,
          quem: <Nome id={outro.id} nome={outro.nome} />,
          detalhe: faixasDeAnos(outro.anos),
          valor: t.corridas(outro.corridas),
        }))}
      />
      <Cartao
        id="piloto-do-dia"
        titulo={t.pilotoDoDia(acervo.pilotoDoDia.length)}
        nota={t.pilotoDoDiaNota}
        itens={acervo.pilotoDoDia.map((premio) => ({
          chave: `${premio.ano}-${premio.rodada}`,
          quem: `${nomeDoGp(premio.gp)} ${premio.ano}`,
          valor: premio.votos === null ? null : t.votos(porcentagem().format(premio.votos)),
        }))}
      />
      <Cartao
        id="familia-do-piloto"
        titulo={t.familia}
        itens={acervo.parentes.map((parente) => ({
          chave: `${parente.tipo}-${parente.nome}`,
          quem: <Nome id={parente.id} nome={parente.nome} />,
          detalhe: t.parentesco[parente.tipo],
        }))}
      />
    </>
  );
}
