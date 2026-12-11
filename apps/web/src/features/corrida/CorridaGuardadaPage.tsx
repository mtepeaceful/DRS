import { circuitoDaCorrida } from '@drs/contracts';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router';
import { ErroDaApi, mensagemDoErro } from '../../shared/api/http';
import { useLocale, useTextos } from '../../shared/i18n/idioma';
import { Aviso } from '../../shared/ui/Aviso';
import botao from '../../shared/ui/botao.module.css';
import { caminhoDoPerfil } from '../perfil/api';
import { Compartilhar } from '../perfil/Compartilhar';
import { corridaGuardada } from './api';
import { coresDosCarros } from './cores';
import { Replay } from './Replay';
import styles from './Corrida.module.css';

const TEXTOS = {
  pt: {
    sobretitulo: (tipo: 'ranking' | 'desafio'): string =>
      tipo === 'ranking' ? 'Corrida valendo pontos' : 'Desafio entre amigos',
    titulo: (a: string, b: string) => `${a} × ${b}`,
    em: (pista: string, quando: string) => `Em ${pista}, ${quando}.`,
    venceu: (apelido: string) => `@${apelido} venceu.`,
    pontos: (pontos: number) => `${pontos >= 0 ? '+' : ''}${pontos} pontos para quem largou.`,
    alguem: 'conta excluída',
    carregando: 'Carregando a corrida…',
    naoEncontrada: 'Essa corrida não existe',
    naoEncontradaTexto: 'Confira o link ou faça uma corrida nova.',
    correr: 'Fazer uma corrida',
    erro: 'Não deu para carregar a corrida',
  },
  en: {
    sobretitulo: (tipo: 'ranking' | 'desafio'): string =>
      tipo === 'ranking' ? 'Race for points' : 'Friends challenge',
    titulo: (a: string, b: string) => `${a} × ${b}`,
    em: (pista: string, quando: string) => `At ${pista}, ${quando}.`,
    venceu: (apelido: string) => `@${apelido} won.`,
    pontos: (pontos: number) => `${pontos >= 0 ? '+' : ''}${pontos} points for the starter.`,
    alguem: 'deleted account',
    carregando: 'Loading the race…',
    naoEncontrada: 'This race does not exist',
    naoEncontradaTexto: 'Check the link or start a new race.',
    correr: 'Start a race',
    erro: 'Could not load the race',
  },
};

/** O replay de uma corrida guardada, com link para compartilhar. */
export function CorridaGuardadaPage() {
  const t = useTextos(TEXTOS);
  const locale = useLocale();
  const { id = '' } = useParams();
  const corrida = useQuery(corridaGuardada(id));

  if (corrida.isPending) {
    return (
      <p className={styles.detalhe} role="status">
        {t.carregando}
      </p>
    );
  }

  if (corrida.isError) {
    const naoExiste =
      corrida.error instanceof ErroDaApi && [400, 404].includes(corrida.error.status);
    return (
      <Aviso
        {...(naoExiste ? {} : { tipo: 'erro' as const })}
        titulo={naoExiste ? t.naoEncontrada : t.erro}
        acao={
          <Link to="/corrida" className={botao.secundario}>
            {t.correr}
          </Link>
        }
      >
        {naoExiste ? t.naoEncontradaTexto : mensagemDoErro(corrida.error)}
      </Aviso>
    );
  }

  const { resultado, piloto, adversario, tipo, criadaEm, pontos } = corrida.data;
  const nomes = [piloto ?? t.alguem, adversario ?? t.alguem];
  const pista = circuitoDaCorrida(resultado.circuito)?.nome ?? resultado.circuito;
  const cores = coresDosCarros(resultado.carros.map((carro) => carro.equipe));
  const vencedor = nomes[resultado.ordem[0] ?? 0] ?? '';
  const quando = new Intl.DateTimeFormat(locale, { dateStyle: 'long' }).format(new Date(criadaEm));
  const titulo = t.titulo(`@${nomes[0]}`, `@${nomes[1]}`);

  return (
    <>
      <title>{`${titulo} · DRS`}</title>
      <header className={styles.topo}>
        <p className={styles.sobretitulo}>{t.sobretitulo(tipo)}</p>
        <h1 className={styles.titulo}>
          {piloto ? <Link to={caminhoDoPerfil(piloto)}>@{piloto}</Link> : t.alguem} ×{' '}
          {adversario ? <Link to={caminhoDoPerfil(adversario)}>@{adversario}</Link> : t.alguem}
        </h1>
        <p className={styles.resumo}>
          {t.em(pista, quando)} {t.venceu(vencedor)} {pontos !== null && t.pontos(pontos)}
        </p>
      </header>
      <section className={styles.cartao} aria-label={titulo}>
        <Replay
          resultado={resultado}
          nomeDaPista={pista}
          carros={resultado.carros.map((carro, indice) => ({
            nome: `${carro.nome} (@${nomes[indice] ?? ''})`,
            cor: cores[indice] ?? '#fff',
            seu: false,
          }))}
        />
        <div className={styles.acoes}>
          <Compartilhar caminho={`/corrida/${id}`} titulo={`${titulo} · DRS`} />
          <Link to="/corrida" className={botao.secundario}>
            {t.correr}
          </Link>
        </div>
      </section>
    </>
  );
}
