import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router';
import { ErroDaApi, mensagemDoErro } from '../../shared/api/http';
import { estiloDaEquipe } from '../../shared/lib/equipe';
import { nomeDoPais } from '../../shared/lib/paises';
import { Aviso } from '../../shared/ui/Aviso';
import { Bandeira } from '../../shared/ui/Bandeira';
import botao from '../../shared/ui/botao.module.css';
import { FotoDoCommons } from '../../shared/ui/FotoDoCommons';
import { LinhaDeCampeao } from '../../shared/ui/SeloDeCampeao';
import { ehOCampeao, useCampeoes } from '../campeonato/campeoes';
import { SimboloDaEquipe } from '../equipes/SimboloDaEquipe';
import { detalheDoPiloto } from './api';
import styles from './PilotoDetalhesPage.module.css';
import { CarreiraDoPiloto, TemporadaDoPiloto } from './RaioXDoPiloto';
import { porIdioma, useTextos } from '../../shared/i18n/idioma';

// Quadro em pé, como os retratos; a cabeça ocupa metade da altura.
const RETRATO = { quadro: 4 / 5, cabeca: 0.5 };

const TEXTOS = {
  pt: {
    carregando: 'Carregando piloto…',
    naoEncontrado: 'Piloto não encontrado',
    erro: 'Não foi possível carregar o piloto',
    voltar: 'Voltar aos pilotos',
    excluido: 'Confira o endereço ou volte à lista.',
    grid: '← Grid',
    fotoDe: (nome: string) => `Foto de ${nome}`,
    pais: 'País',
    titulos: 'Títulos mundiais',
    atualizado: (data: string) => `Atualizado em ${data}`,
    carro3d: 'Ver o carro em 3D →',
    comparar: 'Comparar com outro piloto →',
  },
  en: {
    carregando: 'Loading driver…',
    naoEncontrado: 'Driver not found',
    erro: 'Could not load the driver',
    voltar: 'Back to the drivers',
    excluido: 'Check the address or go back to the list.',
    grid: '← Grid',
    fotoDe: (nome: string) => `Photo of ${nome}`,
    pais: 'Country',
    titulos: 'World titles',
    atualizado: (data: string) => `Updated on ${data}`,
    carro3d: 'See the car in 3D →',
    comparar: 'Compare with another driver →',
  },
};

const formatoDeData = porIdioma((locale) => new Intl.DateTimeFormat(locale, { dateStyle: 'long' }));

export function PilotoDetalhesPage() {
  const { id = '' } = useParams();
  const piloto = useQuery(detalheDoPiloto(id));
  const t = useTextos(TEXTOS);
  const campeoes = useCampeoes();

  if (piloto.isPending) {
    return (
      <div className={styles.esqueleto} role="status">
        <span className="apenas-leitor">{t.carregando}</span>
      </div>
    );
  }

  if (piloto.isError && piloto.data === undefined) {
    const inexistente =
      piloto.error instanceof ErroDaApi && [400, 404].includes(piloto.error.status);

    return (
      <Aviso
        tipo="erro"
        titulo={inexistente ? t.naoEncontrado : t.erro}
        acao={
          <Link to="/pilotos" className={botao.secundario}>
            {t.voltar}
          </Link>
        }
      >
        {inexistente ? t.excluido : mensagemDoErro(piloto.error)}
      </Aviso>
    );
  }

  const { nome, numero, pais, equipe, foto, atualizadoEm } = piloto.data;
  const campeaoDoAno = ehOCampeao(campeoes, nome) ? campeoes?.ano : undefined;
  // Os títulos guardados contam só as temporadas passadas; o do ano entra aqui.
  const titulos = piloto.data.titulos + (campeaoDoAno ? 1 : 0);

  return (
    <>
      <title>{`${nome} · DRS`}</title>

      <Link to="/pilotos" className={styles.voltar} viewTransition>
        {t.grid}
      </Link>

      <article className={styles.painel} style={estiloDaEquipe(equipe)}>
        <span className={styles.numero} aria-hidden="true">
          {numero}
        </span>

        <div className={styles.topo}>
          <header className={styles.cabecalho}>
            <Link
              to={`/pilotos?busca=${encodeURIComponent(equipe.nome)}`}
              className={styles.equipe}
            >
              <SimboloDaEquipe {...equipe} tamanho="grande" />
              {equipe.nome}
            </Link>
            <h1 className={styles.nome}>{nome}</h1>
            {campeaoDoAno && <LinhaDeCampeao ano={campeaoDoAno} tipo="piloto" />}
          </header>
          {foto && (
            <FotoDoCommons
              foto={foto}
              descricao={t.fotoDe(nome)}
              className={styles.foto}
              retrato={RETRATO}
              substituto={
                <div className={styles.semFoto} aria-hidden="true">
                  {numero}
                </div>
              }
            />
          )}
        </div>

        <dl className={styles.dados}>
          <div className={styles.dado}>
            <dt>{t.pais}</dt>
            <dd className={styles.pais}>
              <Bandeira pais={pais} />
              {nomeDoPais(pais)}
            </dd>
          </div>
          <div className={titulos > 0 ? styles.dadoCampeao : styles.dado}>
            <dt>{t.titulos}</dt>
            <dd>{titulos}</dd>
          </div>
        </dl>

        <footer className={styles.rodape}>
          <p className={styles.atualizacao}>
            {t.atualizado(formatoDeData().format(new Date(atualizadoEm)))}
          </p>
          <span className={styles.atalhos}>
            <Link to={`/pilotos/${id}/garagem`} className={styles.comparar}>
              {t.carro3d}
            </Link>
            <Link to={`/comparar?${new URLSearchParams({ a: nome })}`} className={styles.comparar}>
              {t.comparar}
            </Link>
          </span>
        </footer>
      </article>

      <TemporadaDoPiloto nome={nome} />
      <CarreiraDoPiloto id={id} />
    </>
  );
}
