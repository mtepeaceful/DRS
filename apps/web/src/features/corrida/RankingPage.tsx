import { DIVISOES, divisaoDosPontos } from '@drs/contracts';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { mensagemDoErro } from '../../shared/api/http';
import { useTextos } from '../../shared/i18n/idioma';
import { Aviso } from '../../shared/ui/Aviso';
import botao from '../../shared/ui/botao.module.css';
import { caminhoDoPerfil } from '../perfil/caminho';
import { ranking } from './api';
import styles from './Corrida.module.css';

const TEXTOS = {
  pt: {
    sobretitulo: 'Corridas valendo pontos',
    titulo: 'Ranking',
    resumo: (divisoes: string) =>
      `Quem mais somou pontos nas corridas contra outros usuários. As divisões vão de ${divisoes}.`,
    posicao: 'Posição',
    piloto: 'Piloto',
    divisao: 'Divisão',
    pontos: 'Pontos',
    vitorias: 'Vitórias',
    carregando: 'Carregando o ranking…',
    vazio: 'Ninguém correu valendo pontos ainda',
    vazioTexto: 'O 1º lugar está livre: uma vitória valendo pontos já coloca você no topo.',
    correr: 'Correr valendo pontos',
    erro: 'Não deu para carregar o ranking',
  },
  en: {
    sobretitulo: 'Races for points',
    titulo: 'Ranking',
    resumo: (divisoes: string) =>
      `Who scored the most points racing other users. Divisions go from ${divisoes}.`,
    posicao: 'Position',
    piloto: 'Driver',
    divisao: 'Division',
    pontos: 'Points',
    vitorias: 'Wins',
    carregando: 'Loading the ranking…',
    vazio: 'Nobody has raced for points yet',
    vazioTexto: 'First place is open: one win in a points race puts you on top.',
    correr: 'Race for points',
    erro: 'Could not load the ranking',
  },
};

export function RankingPage() {
  const t = useTextos(TEXTOS);
  const lista = useQuery(ranking);
  const correr = (
    <Link to="/corrida?modo=valendo" className={botao.primario}>
      {t.correr}
    </Link>
  );

  return (
    <>
      <title>{`${t.titulo} · DRS`}</title>
      <header className={styles.topo}>
        <p className={styles.sobretitulo}>{t.sobretitulo}</p>
        <h1 className={styles.titulo}>{t.titulo}</h1>
        <p className={styles.resumo}>
          {t.resumo(DIVISOES.map((divisao) => divisao.nome).join(' → '))}
        </p>
      </header>

      {lista.isPending && (
        <p className={styles.detalhe} role="status">
          {t.carregando}
        </p>
      )}
      {lista.isError && (
        <Aviso tipo="erro" titulo={t.erro}>
          {mensagemDoErro(lista.error)}
        </Aviso>
      )}
      {lista.data?.pilotos.length === 0 && (
        <Aviso titulo={t.vazio} acao={correr}>
          {t.vazioTexto}
        </Aviso>
      )}
      {lista.data && lista.data.pilotos.length > 0 && (
        <>
          <div className={styles.tabelaComRolagem}>
            <table className={styles.tabela}>
              <thead>
                <tr>
                  <th scope="col">{t.posicao}</th>
                  <th scope="col">{t.piloto}</th>
                  <th scope="col">{t.divisao}</th>
                  <th scope="col">{t.pontos}</th>
                  <th scope="col">{t.vitorias}</th>
                </tr>
              </thead>
              <tbody>
                {lista.data.pilotos.map((piloto, indice) => (
                  <tr key={piloto.apelido}>
                    <td>{indice + 1}</td>
                    <th scope="row">
                      <Link to={caminhoDoPerfil(piloto.apelido)} className={styles.link}>
                        @{piloto.apelido}
                      </Link>
                    </th>
                    <td>
                      <span className={styles.divisao}>{divisaoDosPontos(piloto.pontos).nome}</span>
                    </td>
                    <td>{piloto.pontos}</td>
                    <td>
                      {piloto.vitorias}/{piloto.corridas}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className={styles.acoes}>{correr}</div>
        </>
      )}
    </>
  );
}
