import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { useTextos } from '../../shared/i18n/idioma';
import { nomeDaEquipe } from '../../shared/lib/traducoes';
import { EstrelaDeCampeao } from '../../shared/ui/SeloDeCampeao';
import type { Campeoes } from '../campeonato/campeoes';
import { useLinksDaClassificacao } from '../campeonato/links';
import styles from './FaixaDosCampeoes.module.css';

type Nome = ReactNode;

const TEXTOS = {
  pt: {
    sobretitulo: (ano: number) => `Temporada ${ano} · Campeões`,
    os2: (piloto: Nome, equipe: Nome, ano: number) => (
      <>
        {piloto} é o campeão mundial de {ano}, e a {equipe} fica com o título de construtores.
      </>
    ),
    piloto: (piloto: Nome, ano: number) => (
      <>
        {piloto} é o campeão mundial de {ano}.
      </>
    ),
    equipe: (equipe: Nome, ano: number) => (
      <>
        A {equipe} é a campeã de construtores de {ano}.
      </>
    ),
    parabens: 'Parabéns.',
  },
  en: {
    sobretitulo: (ano: number) => `${ano} season · Champions`,
    os2: (piloto: Nome, equipe: Nome, ano: number) => (
      <>
        {piloto} is the {ano} World Champion, and {equipe} take the constructors’ title.
      </>
    ),
    piloto: (piloto: Nome, ano: number) => (
      <>
        {piloto} is the {ano} World Champion.
      </>
    ),
    equipe: (equipe: Nome, ano: number) => (
      <>
        {equipe} are the {ano} constructors’ champions.
      </>
    ),
    parabens: 'Congratulations.',
  },
};

function NomeComLink({ texto, para }: { texto: string; para: string | null }) {
  return para ? (
    <Link to={para} className={styles.nome}>
      {texto}
    </Link>
  ) : (
    <strong className={styles.nome}>{texto}</strong>
  );
}

/** Uma linha discreta na home para registrar e parabenizar os campeões do ano. */
export function FaixaDosCampeoes({ campeoes }: { campeoes: Campeoes }) {
  const t = useTextos(TEXTOS);
  const links = useLinksDaClassificacao();
  const { ano, piloto, construtor } = campeoes;
  const nomeDoPiloto = piloto && (
    <NomeComLink texto={piloto.nome} para={links.piloto(piloto.nome, piloto.id)} />
  );
  const nomeDaCampea = construtor && (
    <NomeComLink
      texto={nomeDaEquipe(construtor.nome)}
      para={links.equipe(construtor.nome, construtor.id)}
    />
  );

  return (
    <section className={styles.faixa} aria-labelledby="campeoes-da-temporada">
      <p id="campeoes-da-temporada" className={styles.sobretitulo}>
        <EstrelaDeCampeao className={styles.estrela} />
        {t.sobretitulo(ano)}
      </p>
      <p className={styles.texto}>
        {nomeDoPiloto && nomeDaCampea
          ? t.os2(nomeDoPiloto, nomeDaCampea, ano)
          : nomeDoPiloto
            ? t.piloto(nomeDoPiloto, ano)
            : t.equipe(nomeDaCampea, ano)}{' '}
        <span className={styles.parabens}>{t.parabens}</span>
      </p>
    </section>
  );
}
