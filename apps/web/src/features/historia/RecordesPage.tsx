import {
  CATEGORIAS_DE_RECORDE,
  type CategoriaDeRecorde,
  type LinhaDeRecordeDTO,
} from '@drs/contracts';
import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router';
import { mensagemDoErro } from '../../shared/api/http';
import { COMUNS } from '../../shared/i18n/comuns';
import { useTextos } from '../../shared/i18n/idioma';
import { nomeDaEquipe, nomeDoGp } from '../../shared/lib/traducoes';
import { Aviso } from '../../shared/ui/Aviso';
import { Bandeira } from '../../shared/ui/Bandeira';
import botao from '../../shared/ui/botao.module.css';
import { CreditoDoAcervo } from '../acervo/CreditoDoAcervo';
import { recordesDaHistoria } from './api';
import styles from './RecordesPage.module.css';

const QUEM = ['pilotos', 'equipes', 'motores'] as const;
type Quem = (typeof QUEM)[number];

const TEXTOS = {
  pt: {
    historia: '← História',
    titulo: 'Recordes da F1',
    ate: (gp: string, ano: number) => `Contando todas as corridas até o ${gp} de ${ano}.`,
    carregando: 'Carregando os recordes…',
    erro: 'Não foi possível carregar os recordes',
    deQuem: 'De quem',
    quem: { pilotos: 'Pilotos', equipes: 'Equipes', motores: 'Motores' } as Record<Quem, string>,
    periodo: 'Período',
    sempre: 'Toda a história',
    decada: (ano: number) => `Anos ${String(ano).slice(2)}`,
    categorias: {
      vitorias: 'Vitórias',
      poles: 'Largadas na pole',
      voltasRapidas: 'Voltas mais rápidas',
      podios: 'Pódios',
      grandChelem: 'Grand Chelem',
      vitoriasSeguidas: 'Vitórias seguidas',
      polesSeguidas: 'Poles seguidas',
    } as Record<CategoriaDeRecorde, string>,
    explicacoes: {
      grandChelem: 'Pole, vitória, volta mais rápida e liderança em todas as voltas.',
      vitoriasSeguidas: 'Nas corridas em que largou, sem interrupção.',
      polesSeguidas: 'Nas corridas em que largou, sem interrupção.',
    } as Partial<Record<CategoriaDeRecorde, string>>,
    naDecada: 'Nas décadas, a sequência conta só as corridas daquele período.',
    sequencia: (de: string, ate: string) => `${de} a ${ate}`,
    ninguem: 'Ninguém neste período.',
  },
  en: {
    historia: '← History',
    titulo: 'F1 records',
    ate: (gp: string, ano: number) => `Counting every race up to the ${ano} ${gp}.`,
    carregando: 'Loading the records…',
    erro: 'Could not load the records',
    deQuem: 'Whose',
    quem: { pilotos: 'Drivers', equipes: 'Teams', motores: 'Engines' } as Record<Quem, string>,
    periodo: 'Period',
    sempre: 'All time',
    decada: (ano: number) => `${ano}s`,
    categorias: {
      vitorias: 'Wins',
      poles: 'Pole positions',
      voltasRapidas: 'Fastest laps',
      podios: 'Podiums',
      grandChelem: 'Grand slams',
      vitoriasSeguidas: 'Consecutive wins',
      polesSeguidas: 'Consecutive poles',
    } as Record<CategoriaDeRecorde, string>,
    explicacoes: {
      grandChelem: 'Pole, win, fastest lap and leading every lap.',
      vitoriasSeguidas: 'In races started, without a break.',
      polesSeguidas: 'In races started, without a break.',
    } as Partial<Record<CategoriaDeRecorde, string>>,
    naDecada: 'By decade, a streak only counts the races of that period.',
    sequencia: (de: string, ate: string) => `${de} to ${ate}`,
    ninguem: 'Nobody in this period.',
  },
};

function destino(quem: Quem, id: string | null) {
  if (!id || quem === 'motores') {
    return null;
  }

  return quem === 'pilotos' ? `/historia/pilotos/${id}` : `/equipes/${id}`;
}

function Linha({
  linha,
  posicao,
  maior,
  quem,
}: {
  linha: LinhaDeRecordeDTO;
  posicao: number;
  maior: number;
  quem: Quem;
}) {
  const t = useTextos(TEXTOS);
  const para = destino(quem, linha.id);
  const nome = quem === 'equipes' ? nomeDaEquipe(linha.nome) : linha.nome;
  const corrida = ({ gp, ano }: { gp: string; ano: number }) => `${nomeDoGp(gp)} ${ano}`;

  return (
    <li className={styles.linha}>
      <span className={styles.posicao}>{posicao}</span>
      <span className={styles.quem}>
        <span className={styles.nome}>
          {linha.pais && <Bandeira pais={linha.pais} />}
          {para ? (
            <Link to={para} className={styles.link}>
              {nome}
            </Link>
          ) : (
            nome
          )}
        </span>
        {linha.de && linha.ate && (
          <span className={styles.detalhe}>
            {t.sequencia(corrida(linha.de), corrida(linha.ate))}
          </span>
        )}
        <span
          className={styles.barra}
          style={{ width: `${(linha.valor / maior) * 100}%` }}
          aria-hidden="true"
        />
      </span>
      <span className={styles.valor}>{linha.valor}</span>
    </li>
  );
}

export function RecordesPage() {
  const recordes = useQuery(recordesDaHistoria);
  const [parametros, setParametros] = useSearchParams();
  const t = useTextos(TEXTOS);
  const comuns = useTextos(COMUNS);

  const voltar = (
    <Link to="/historia" className={styles.voltar} viewTransition>
      {t.historia}
    </Link>
  );

  if (recordes.isPending) {
    return (
      <>
        {voltar}
        <div className={styles.esqueleto} role="status">
          <span className="apenas-leitor">{t.carregando}</span>
        </div>
      </>
    );
  }

  if (recordes.isError && recordes.data === undefined) {
    return (
      <Aviso
        tipo="erro"
        titulo={t.erro}
        acao={
          <button type="button" className={botao.secundario} onClick={() => recordes.refetch()}>
            {comuns.tentarDeNovo}
          </button>
        }
      >
        {mensagemDoErro(recordes.error)}
      </Aviso>
    );
  }

  const { ate, periodos } = recordes.data;
  const quem = QUEM.find((opcao) => opcao === parametros.get('quem')) ?? 'pilotos';
  const pedida = Number(parametros.get('decada')) || null;
  const periodo = periodos.find(({ decada }) => decada === pedida) ?? periodos[0];

  function mudar(chave: 'quem' | 'decada', valor: string | null) {
    setParametros(
      (atuais) => {
        const novos = new URLSearchParams(atuais);

        if (valor) {
          novos.set(chave, valor);
        } else {
          novos.delete(chave);
        }

        return novos;
      },
      { replace: true, preventScrollReset: true },
    );
  }

  return (
    <>
      <title>{`${t.titulo} · DRS`}</title>
      {voltar}
      <header className={styles.topo}>
        <h1 className={styles.titulo}>{t.titulo}</h1>
        <p className={styles.resumo}>{t.ate(nomeDoGp(ate.gp), ate.ano)}</p>
      </header>

      <div className={styles.filtros}>
        <div role="group" aria-label={t.deQuem} className={styles.opcoes}>
          {QUEM.map((opcao) => (
            <button
              key={opcao}
              type="button"
              aria-pressed={opcao === quem}
              className={styles.opcao}
              onClick={() => mudar('quem', opcao === 'pilotos' ? null : opcao)}
            >
              {t.quem[opcao]}
            </button>
          ))}
        </div>
        <label className={styles.periodo}>
          {t.periodo}
          <select
            value={periodo?.decada ?? ''}
            onChange={(evento) => mudar('decada', evento.target.value || null)}
          >
            {periodos.map(({ decada }) => (
              <option key={decada ?? 'sempre'} value={decada ?? ''}>
                {decada === null ? t.sempre : t.decada(decada)}
              </option>
            ))}
          </select>
        </label>
      </div>

      {periodo && (
        <div className={styles.quadros}>
          {CATEGORIAS_DE_RECORDE.map((categoria) => {
            const linhas = periodo[quem][categoria];
            const maior = linhas[0]?.valor ?? 1;

            return (
              <section key={categoria} className={styles.cartao} aria-labelledby={categoria}>
                <h2 id={categoria} className={styles.tituloDoCartao}>
                  {t.categorias[categoria]}
                </h2>
                {t.explicacoes[categoria] && (
                  <p className={styles.detalhe}>
                    {t.explicacoes[categoria]}
                    {periodo.decada !== null && categoria.endsWith('Seguidas') && ` ${t.naDecada}`}
                  </p>
                )}
                {linhas.length === 0 ? (
                  <p className={styles.detalhe}>{t.ninguem}</p>
                ) : (
                  <ol className={styles.lista}>
                    {linhas.map((linha) => (
                      <Linha
                        key={`${linha.id ?? linha.nome}-${linha.de?.ano ?? ''}-${linha.de?.gp ?? ''}`}
                        linha={linha}
                        // Quem empata divide a posição.
                        posicao={linhas.findIndex(({ valor }) => valor === linha.valor) + 1}
                        maior={maior}
                        quem={quem}
                      />
                    ))}
                  </ol>
                )}
              </section>
            );
          })}
        </div>
      )}
      <CreditoDoAcervo />
    </>
  );
}
