import {
  type CarroMontadoDTO,
  decalquesParaTexto,
  fichaDoCarro,
  PERIODOS_DO_RANKING,
} from '@drs/contracts';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { mensagemDoErro } from '../../shared/api/http';
import { useIdioma, useTextos } from '../../shared/i18n/idioma';
import { Aviso } from '../../shared/ui/Aviso';
import { AvisoDeEspera } from '../../shared/ui/AvisoDeEspera';
import botao from '../../shared/ui/botao.module.css';
import chip from '../../shared/ui/chip.module.css';
import { FotoDeEstudio } from '../garagem/FotoDeEstudio';
import { useFotoDoLado } from '../garagem/useFotoDoLado';
import { temVitrine } from '../garagem/useFotoDeVitrine';
import { EQUIPES, equipePorId } from '../montagem/catalogo';
import { montagemDoCarro } from '../montagem/meus-carros';
import { nomeDaPintura, pinturaDe } from '../montagem/pintura-do-carro';
import montagem from '../montagem/MontagemPage.module.css';
import { vitrine } from './api';
import { BotaoCurtir } from './BotaoCurtir';
import { caminhoDoPerfil } from './caminho';
import styles from './Perfil.module.css';

const NOTAS = [0, 60, 70, 80] as const;

const TEXTOS = {
  pt: {
    sobretitulo: 'Comunidade',
    titulo: 'Garagens',
    resumo:
      'Os carros que a galera montou e expõe no perfil. Abra um para ver os números e montar um igual.',
    lista: 'Lista',
    listas: { todas: 'Vitrine', dia: 'Top do dia', semana: 'Top da semana' },
    semCurtidas: 'Ninguém foi curtido ainda',
    semCurtidasTexto: 'Curta um carro e ele aparece aqui.',
    verTodas: 'Ver todas',
    equipe: 'Equipe',
    todas: 'Todas',
    nota: 'Nota mínima',
    qualquer: 'Qualquer',
    ordem: 'Ordem',
    recentes: 'Mais recentes',
    maiorNota: 'Maior nota',
    notaDoCarro: (nota: number) => `Nota ${nota}`,
    de: (apelido: string) => `de @${apelido}`,
    vazio: 'Nenhum carro exposto com esses filtros',
    vazioTexto: 'Monte o seu e seja o primeiro.',
    montar: 'Montar um carro',
    erro: 'Não deu para carregar as garagens',
    foto: (nome: string, equipe: string) => `${nome}, montado sobre a ${equipe}, visto de lado`,
  },
  en: {
    sobretitulo: 'Community',
    titulo: 'Garages',
    resumo:
      'The cars people built and show on their profile. Open one to see the numbers and build one like it.',
    lista: 'List',
    listas: { todas: 'Showroom', dia: 'Top today', semana: 'Top this week' },
    semCurtidas: 'No likes yet',
    semCurtidasTexto: 'Like a car and it shows up here.',
    verTodas: 'See all',
    equipe: 'Team',
    todas: 'All',
    nota: 'Minimum rating',
    qualquer: 'Any',
    ordem: 'Order',
    recentes: 'Most recent',
    maiorNota: 'Highest rating',
    notaDoCarro: (nota: number) => `Rating ${nota}`,
    de: (apelido: string) => `by @${apelido}`,
    vazio: 'No car on show with these filters',
    vazioTexto: 'Build yours and be the first.',
    montar: 'Build a car',
    erro: 'Could not load the garages',
    foto: (nome: string, equipe: string) => `${nome}, built on the ${equipe}, seen from the side`,
  },
};

/** A vitrine: os carros expostos de todo mundo, com filtro de equipe e nota. */
export function GaragensPage() {
  const t = useTextos(TEXTOS);
  const [parametros, setParametros] = useSearchParams();
  const equipe = equipePorId(parametros.get('equipe'))?.id ?? null;
  const [notaMinima, setNotaMinima] = useState(0);
  const [ordem, setOrdem] = useState<'recentes' | 'nota'>('recentes');
  const ranking = PERIODOS_DO_RANKING.find((item) => item === parametros.get('ranking')) ?? null;
  const lista = useQuery(vitrine(equipe, ranking));

  const carros = (lista.data?.carros ?? [])
    .flatMap((item) => {
      const lido = montagemDoCarro(item.carro);
      return lido ? [{ ...item, lido, nota: fichaDoCarro(item.carro)?.nota ?? 0 }] : [];
    })
    .filter((item) => item.nota >= notaMinima)
    // No ranking a ordem é a do servidor: quem tem mais curtidas.
    .sort((a, b) => (ordem === 'nota' && !ranking ? b.nota - a.nota : 0));

  function filtrar(nova: { equipe: string | null; ranking: string | null }) {
    setParametros(
      {
        ...(nova.equipe ? { equipe: nova.equipe } : {}),
        ...(nova.ranking ? { ranking: nova.ranking } : {}),
      },
      { replace: true },
    );
  }

  const escolherEquipe = (id: string | null) => filtrar({ equipe: id, ranking });

  return (
    <>
      <title>{`${t.titulo} · DRS`}</title>
      <header className={montagem.topo}>
        <p className={montagem.sobretitulo}>{t.sobretitulo}</p>
        <h1 className={montagem.titulo}>{t.titulo}</h1>
        <p className={montagem.resumo}>{t.resumo}</p>
      </header>

      <div role="group" aria-label={t.lista} className={`${styles.chips} ${styles.listas}`}>
        {([null, ...PERIODOS_DO_RANKING] as const).map((item) => (
          <button
            key={item ?? 'todas'}
            type="button"
            className={ranking === item ? chip.chipAtivo : chip.chip}
            aria-pressed={ranking === item}
            onClick={() => filtrar({ equipe, ranking: item })}
          >
            {t.listas[item ?? 'todas']}
          </button>
        ))}
      </div>

      <div className={styles.filtros}>
        <div role="group" aria-label={t.equipe} className={styles.chips}>
          <button
            type="button"
            className={equipe === null ? chip.chipAtivo : chip.chip}
            aria-pressed={equipe === null}
            onClick={() => escolherEquipe(null)}
          >
            {t.todas}
          </button>
          {EQUIPES.map((item) => (
            <button
              key={item.id}
              type="button"
              className={equipe === item.id ? chip.chipAtivo : chip.chip}
              aria-pressed={equipe === item.id}
              onClick={() => escolherEquipe(item.id)}
            >
              <span
                className={montagem.amostra}
                aria-hidden="true"
                style={{ background: item.cor }}
              />
              {item.nome}
            </button>
          ))}
        </div>
        <label className={styles.escolha}>
          {t.nota}
          <select
            value={notaMinima}
            onChange={(evento) => setNotaMinima(Number(evento.target.value))}
          >
            {NOTAS.map((nota) => (
              <option key={nota} value={nota}>
                {nota === 0 ? t.qualquer : `${nota}+`}
              </option>
            ))}
          </select>
        </label>
        {!ranking && (
          <label className={styles.escolha}>
            {t.ordem}
            <select
              value={ordem}
              onChange={(evento) => setOrdem(evento.target.value === 'nota' ? 'nota' : 'recentes')}
            >
              <option value="recentes">{t.recentes}</option>
              <option value="nota">{t.maiorNota}</option>
            </select>
          </label>
        )}
      </div>

      {lista.isPending ? (
        <AvisoDeEspera ativo />
      ) : lista.isError ? (
        <Aviso tipo="erro" titulo={t.erro}>
          {mensagemDoErro(lista.error)}
        </Aviso>
      ) : ranking && carros.length === 0 ? (
        <Aviso
          titulo={t.semCurtidas}
          acao={
            <button
              type="button"
              className={botao.primario}
              onClick={() => filtrar({ equipe, ranking: null })}
            >
              {t.verTodas}
            </button>
          }
        >
          {t.semCurtidasTexto}
        </Aviso>
      ) : carros.length === 0 ? (
        <Aviso
          titulo={t.vazio}
          acao={
            <Link to="/garagem?montar=1" className={botao.primario}>
              {t.montar}
            </Link>
          }
        >
          {t.vazioTexto}
        </Aviso>
      ) : (
        <ul className={styles.vitrine}>
          {carros.map(({ apelido, carro, lido, nota, curtidas }, lugar) => (
            <CartaoDoCarro
              key={apelido}
              apelido={apelido}
              carro={carro}
              lido={lido}
              nota={nota}
              curtidas={curtidas}
              lugar={ranking ? lugar + 1 : null}
            />
          ))}
        </ul>
      )}
    </>
  );
}

interface PropsDoCartao {
  apelido: string;
  carro: CarroMontadoDTO;
  lido: NonNullable<ReturnType<typeof montagemDoCarro>>;
  nota: number;
  curtidas: number;
  /** A posição no ranking; null fora dele. */
  lugar: number | null;
}

function FotoDeLado({
  modelo,
  tinta,
  adesivos,
  kit,
  alt,
}: {
  modelo: Parameters<typeof useFotoDoLado>[0];
  tinta: string | null;
  adesivos: string | null;
  kit: string | null;
  alt: string;
}) {
  const foto = useFotoDoLado(modelo, tinta, adesivos, kit);
  return (
    <img
      className={styles.foto}
      src={foto}
      width={1200}
      height={360}
      alt={alt}
      loading="lazy"
      decoding="async"
    />
  );
}

/** Um carro da vitrine, com a pintura que a pessoa escolheu. */
function CartaoDoCarro({ apelido, carro, lido, nota, curtidas, lugar }: PropsDoCartao) {
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();
  const pintura = nomeDaPintura(lido.tinta, idioma, lido.nomeDaPintura);
  const { modelo } = pinturaDe(
    lido.equipe,
    lido.montagem,
    lido.tinta,
    lido.volante,
    lido.decalques,
    carro.carro,
  );
  const [noEstudio] = useState(temVitrine);

  return (
    <li className={styles.cartao} style={{ borderTopColor: lido.equipe.cor }}>
      {noEstudio ? (
        <FotoDeEstudio
          modelo={modelo}
          tinta={lido.tinta}
          adesivos={decalquesParaTexto(lido.decalques)}
          kit={carro.kit ?? null}
          cor={lido.equipe.cor}
          alt={t.foto(carro.nome, lido.equipe.nome)}
        />
      ) : (
        <FotoDeLado
          modelo={modelo}
          tinta={lido.tinta}
          adesivos={decalquesParaTexto(lido.decalques)}
          kit={carro.kit ?? null}
          alt={t.foto(carro.nome, lido.equipe.nome)}
        />
      )}
      <div className={styles.legenda}>
        <span>
          <Link to={caminhoDoPerfil(apelido)} className={styles.nome}>
            {lugar && `${lugar}º · `}
            {carro.nome}
          </Link>
        </span>
        <span className={styles.dono}>
          {t.de(apelido)}
          {!carro.carro && ` · ${lido.equipe.nome}`}
          {pintura && ` · ${pintura}`}
        </span>
      </div>
      <span className={styles.nota}>{t.notaDoCarro(nota)}</span>
      <BotaoCurtir apelido={apelido} total={curtidas} />
    </li>
  );
}
