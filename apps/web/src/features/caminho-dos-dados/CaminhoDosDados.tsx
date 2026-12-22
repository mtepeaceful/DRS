import { Link, useSearchParams } from 'react-router';
import { COMUNS } from '../../shared/i18n/comuns';
import { useTextos } from '../../shared/i18n/idioma';
import botao from '../../shared/ui/botao.module.css';
import { Carro3DExplicado, type MarcadorNoCarro } from '../carro-explicado/Carro3DExplicado';
import { nomeDoTermo } from '../glossario/noIdioma';
import { CenaDesenhada } from './CenaDesenhada';
import {
  CAMINHO,
  type Cena,
  CENAS,
  COR_DO_DADO,
  FLUXOS,
  noIdioma,
  type PontoDoCaminho,
  type TipoDeDado,
  TIPOS_DE_DADO,
} from './pontos';
import styles from './CaminhoDosDados.module.css';

const TEXTOS = {
  pt: {
    cenas: { carro: 'No carro', circuito: 'No circuito', fora: 'Fora da pista' } as Record<
      Cena,
      string
    >,
    partes: 'Partes do caminho',
    filtro: 'Tipo de dado',
    todos: 'Todos',
    tipos: {
      telemetria: 'Telemetria',
      cronometragem: 'Cronometragem',
      controle: 'Direção de prova',
      transmissao: 'Transmissão',
      fabrica: 'Equipe e fábrica',
    } as Record<TipoDeDado, string>,
    parada: (n: number, total: number) => `Parada ${n} de ${total}`,
    explicacao: 'Explicação da parada',
    anterior: 'Anterior',
    proxima: 'Próxima',
    segue: 'Para onde vai',
    fontes: 'Fontes:',
    glossario: 'No glossário:',
    lista: 'Paradas desta parte',
    sem3d: 'Este navegador não consegue mostrar 3D, mas o caminho inteiro está na lista.',
    desenho: 'Ilustração, fora de escala.',
    noCarro: 'Posições aproximadas: algumas peças ficam dentro do carro.',
  },
  en: {
    cenas: {
      carro: 'On the car',
      circuito: 'At the circuit',
      fora: 'Away from the track',
    } as Record<Cena, string>,
    partes: 'Parts of the path',
    filtro: 'Type of data',
    todos: 'All',
    tipos: {
      telemetria: 'Telemetry',
      cronometragem: 'Timing',
      controle: 'Race control',
      transmissao: 'Broadcast',
      fabrica: 'Team and factory',
    } as Record<TipoDeDado, string>,
    parada: (n: number, total: number) => `Stop ${n} of ${total}`,
    explicacao: 'What this stop does',
    anterior: 'Previous',
    proxima: 'Next',
    segue: 'Where it goes',
    fontes: 'Sources:',
    glossario: 'In the glossary:',
    lista: 'Stops in this part',
    sem3d: 'This browser cannot show 3D, but the whole path is in the list.',
    desenho: 'Illustration, not to scale.',
    noCarro: 'Approximate positions: some parts sit inside the car.',
  },
};

const PRIMEIRO = CAMINHO[0] as PontoDoCaminho;

/** Os pontos do carro no formato do palco 3D, com o número da parada no tour. */
const NO_CARRO = CAMINHO.flatMap((ponto, indice) =>
  ponto.cena === 'carro' ? [{ ...ponto, numero: indice + 1 }] : [],
);

export function CaminhoDosDados({ com3d }: { com3d: boolean }) {
  const [parametros, setParametros] = useSearchParams();
  const t = useTextos(TEXTOS);
  const comuns = useTextos(COMUNS);

  const tipo = TIPOS_DE_DADO.find((opcao) => opcao === parametros.get('dado')) ?? null;
  const tour = CAMINHO.filter((ponto) => tipo === null || ponto.tipos.includes(tipo));
  const atual = tour.find((ponto) => ponto.id === parametros.get('parada')) ?? tour[0] ?? PRIMEIRO;
  const indice = tour.indexOf(atual);
  const daCena = tour.filter((ponto) => ponto.cena === atual.cena);
  const textos = noIdioma(atual);

  function ir(parada: string, dado: TipoDeDado | null = tipo) {
    setParametros(
      { ver: 'dados', parada, ...(dado ? { dado } : {}) },
      { replace: true, preventScrollReset: true },
    );
  }

  function filtrar(dado: TipoDeDado | null) {
    const primeira = CAMINHO.find((ponto) => dado === null || ponto.tipos.includes(dado));
    const continua = dado === null || atual.tipos.includes(dado);
    ir(continua ? atual.id : (primeira ?? PRIMEIRO).id, dado);
  }

  const marcadores: MarcadorNoCarro[] = NO_CARRO.map((ponto) => ({
    id: ponto.id,
    nome: noIdioma(ponto).nome,
    ponto: ponto.ponto,
    numero: ponto.numero,
    apagado: tipo !== null && !ponto.tipos.includes(tipo),
  }));
  const arcos = FLUXOS.carro.map((fluxo) => ({
    de: fluxo.de,
    para: fluxo.para,
    cor: COR_DO_DADO[fluxo.tipo],
    apagado: tipo !== null && fluxo.tipo !== tipo,
  }));

  return (
    <div className={styles.caminho}>
      <div className={styles.controles}>
        <nav aria-label={t.partes} className={styles.cenas}>
          {CENAS.map((cena) => {
            const primeira = tour.find((ponto) => ponto.cena === cena);

            return (
              <button
                key={cena}
                type="button"
                className={styles.opcao}
                aria-current={cena === atual.cena ? 'step' : undefined}
                disabled={!primeira}
                onClick={() => primeira && ir(primeira.id)}
              >
                {t.cenas[cena]}
              </button>
            );
          })}
        </nav>
        <div role="group" aria-label={t.filtro} className={styles.filtros}>
          <button
            type="button"
            className={styles.filtro}
            aria-pressed={tipo === null}
            onClick={() => filtrar(null)}
          >
            {t.todos}
          </button>
          {TIPOS_DE_DADO.map((opcao) => (
            <button
              key={opcao}
              type="button"
              className={styles.filtro}
              aria-pressed={opcao === tipo}
              onClick={() => filtrar(opcao)}
            >
              <span
                className={styles.cor}
                style={{ background: COR_DO_DADO[opcao] }}
                aria-hidden="true"
              />
              {t.tipos[opcao]}
            </button>
          ))}
        </div>
      </div>

      <div className={styles.layout}>
        <div className={styles.quadro}>
          {atual.cena !== 'carro' ? (
            <CenaDesenhada
              cena={atual.cena}
              rotulo={t.cenas[atual.cena]}
              selecionada={atual.id}
              tipo={tipo}
              aoSelecionar={ir}
            />
          ) : com3d ? (
            <Carro3DExplicado
              selecionada={atual.id}
              aoSelecionar={ir}
              marcadores={marcadores}
              arcos={arcos}
            />
          ) : (
            <p className={styles.sem3d}>{t.sem3d}</p>
          )}
          <p className={styles.nota}>{atual.cena === 'carro' ? t.noCarro : t.desenho}</p>
        </div>

        <div className={styles.lateral}>
          <section className={styles.detalhe} aria-label={t.explicacao}>
            <div aria-live="polite" className={styles.fala}>
              <p className={styles.contador}>{t.parada(indice + 1, tour.length)}</p>
              <h2 className={styles.nome}>{textos.nome}</h2>
              <ul className={styles.tipos}>
                {atual.tipos.map((opcao) => (
                  <li key={opcao}>
                    <span
                      className={styles.cor}
                      style={{ background: COR_DO_DADO[opcao] }}
                      aria-hidden="true"
                    />
                    {t.tipos[opcao]}
                  </li>
                ))}
              </ul>
              <p className={styles.texto}>{textos.texto}</p>
              <p className={styles.segue}>
                <strong>{t.segue}:</strong> {textos.segue}
              </p>
            </div>
            {atual.termos.length > 0 && (
              <p className={styles.nota}>
                {t.glossario}{' '}
                {atual.termos.map((id, i) => (
                  <span key={id}>
                    {i > 0 && ', '}
                    <Link to={`/glossario#${id}`}>{nomeDoTermo(id) ?? id}</Link>
                  </span>
                ))}
              </p>
            )}
            <p className={styles.nota}>
              {t.fontes}{' '}
              {atual.fontes.map((fonte, i) => (
                <span key={fonte.url}>
                  {i > 0 && ', '}
                  <a href={fonte.url} target="_blank" rel="noopener noreferrer">
                    {fonte.nome}
                    <span className="apenas-leitor">{comuns.novaAba}</span>
                  </a>
                </span>
              ))}
            </p>
            <div className={styles.passos}>
              <button
                type="button"
                className={botao.secundario}
                disabled={indice <= 0}
                onClick={() => ir((tour[indice - 1] ?? atual).id)}
              >
                ← {t.anterior}
              </button>
              <button
                type="button"
                className={botao.primario}
                disabled={indice >= tour.length - 1}
                onClick={() => ir((tour[indice + 1] ?? atual).id)}
              >
                {t.proxima} →
              </button>
            </div>
          </section>

          <ol className={styles.lista} aria-label={t.lista}>
            {daCena.map((ponto) => (
              <li key={ponto.id}>
                <button
                  type="button"
                  className={styles.item}
                  aria-pressed={ponto.id === atual.id}
                  onClick={() => ir(ponto.id)}
                >
                  <span className={styles.numero}>{CAMINHO.indexOf(ponto) + 1}</span>
                  {noIdioma(ponto).nome}
                </button>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}
