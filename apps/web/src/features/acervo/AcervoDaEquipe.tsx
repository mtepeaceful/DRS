import type { AcervoDaEquipeDTO } from '@drs/contracts';
import { useState } from 'react';
import { Link } from 'react-router';
import { useTextos } from '../../shared/i18n/idioma';
import styles from './acervo.module.css';

const ANOS_A_VISTA = 8;

const TEXTOS = {
  pt: {
    linhagem: 'A mesma equipe, outros nomes',
    hoje: 'hoje',
    carros: 'Carros e motores',
    ano: 'Ano',
    chassi: 'Chassi',
    motor: 'Motor',
    todos: (n: number) => `Ver os ${n} anos`,
    menos: 'Ver menos',
  },
  en: {
    linhagem: 'Same team, other names',
    hoje: 'today',
    carros: 'Cars and engines',
    ano: 'Year',
    chassi: 'Chassis',
    motor: 'Engine',
    todos: (n: number) => `See all ${n} years`,
    menos: 'Show less',
  },
};

export function LinhagemDaEquipe({ id, acervo }: { id: string; acervo: AcervoDaEquipeDTO }) {
  const t = useTextos(TEXTOS);

  if (acervo.linhagem.length < 2) {
    return null;
  }

  return (
    <section className={styles.cartao} aria-labelledby="linhagem-da-equipe">
      <h2 id="linhagem-da-equipe" className={styles.titulo}>
        {t.linhagem}
      </h2>
      <ol className={styles.linhagem}>
        {acervo.linhagem.map((passo) => {
          const conteudo = (
            <>
              {passo.nome}
              <span className={styles.detalhe}>
                {passo.ate === passo.de ? passo.de : `${passo.de}–${passo.ate ?? t.hoje}`}
              </span>
            </>
          );

          return (
            <li key={`${passo.nome}-${passo.de}`}>
              {passo.id && passo.id !== id ? (
                <Link to={`/equipes/${passo.id}`} className={styles.nome}>
                  {conteudo}
                </Link>
              ) : (
                <span className={passo.id === id ? styles.atual : styles.nome}>{conteudo}</span>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export function CarrosDaEquipe({ acervo }: { acervo: AcervoDaEquipeDTO }) {
  const t = useTextos(TEXTOS);
  const [aberto, setAberto] = useState(false);
  const { carros } = acervo;

  if (carros.length === 0) {
    return null;
  }

  return (
    <section className={styles.cartao} aria-labelledby="carros-da-equipe">
      <h2 id="carros-da-equipe" className={styles.titulo}>
        {t.carros}
      </h2>
      <table className={styles.tabela}>
        <thead>
          <tr>
            <th scope="col">{t.ano}</th>
            <th scope="col">{t.chassi}</th>
            <th scope="col">{t.motor}</th>
          </tr>
        </thead>
        <tbody>
          {(aberto ? carros : carros.slice(0, ANOS_A_VISTA)).map((carro) => (
            <tr key={carro.ano}>
              <th scope="row">{carro.ano}</th>
              <td>{carro.chassis.join(', ')}</td>
              <td>{carro.motores.join(', ')}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {carros.length > ANOS_A_VISTA && (
        <button
          type="button"
          className={styles.mais}
          aria-expanded={aberto}
          onClick={() => setAberto(!aberto)}
        >
          {aberto ? t.menos : t.todos(carros.length)}
        </button>
      )}
    </section>
  );
}
