import { type ComoFoiDTO, type CorridaContadaDTO, PRIMEIRO_ANO_DO_COMO_FOI } from '@drs/contracts';
import { useQuery } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';
import { Link } from 'react-router';
import { COMUNS } from '../../shared/i18n/comuns';
import { porIdioma, useIdioma, useTextos } from '../../shared/i18n/idioma';
import { nomeDoGp } from '../../shared/lib/traducoes';
import { comoFoiACorrida } from '../historia/api';
import styles from './ComoFoi.module.css';
import { contarEvento } from './eventos';
import { TiraDePneus } from './TiraDePneus';

const EVENTOS_A_VISTA = 8;
const PARADAS_DA_CORRIDA = 5;

const TEXTOS = {
  pt: {
    titulo: 'Como foi a corrida',
    importando:
      'Buscando pneus, paradas e mensagens da direção de prova. A primeira vez leva menos de um minuto.',
    indisponivel:
      'Os dados de pneus e paradas desta corrida ainda não estão disponíveis. Eles entram algumas horas depois da bandeirada.',
    paradas: 'Paradas mais rápidas',
    daCorrida: 'Nesta corrida',
    doAno: (ano: number) => `Em ${ano}`,
    parcial: (n: number, total: number) => `Contando ${n} de ${total} GPs disputados.`,
    volta: (n: number) => `volta ${n}`,
    s: (valor: string) => `${valor} s`,
    direcao: 'Direção de prova',
    apagadas: (n: number) =>
      `${n} ${n === 1 ? 'volta apagada' : 'voltas apagadas'} por limites de pista.`,
    antes: 'Antes da largada',
    naVolta: (n: number) => `Volta ${n}`,
    todos: (n: number) => `Ver tudo (${n})`,
    menos: 'Ver menos',
    nada: 'Nenhuma interrupção nem investigação.',
    clima: 'Clima',
    ar: 'Ar',
    pista: 'Asfalto',
    umidade: 'Umidade',
    vento: 'Vento até',
    chuva: 'Chuva',
    sim: 'Sim',
    nao: 'Não',
    velocidades: 'Mais rápidos no radar',
    setores: 'Melhores setores',
    setor: (n: number) => `Setor ${n}`,
    fonte: 'Fonte:',
    licenca: ', sob a licença CC BY-NC-SA 4.0.',
    glossario: 'O que é safety car virtual?',
  },
  en: {
    titulo: 'How the race went',
    importando:
      'Fetching tyres, stops and race control messages. The first time takes under a minute.',
    indisponivel:
      'Tyre and pit stop data for this race is not available yet. It arrives a few hours after the chequered flag.',
    paradas: 'Fastest pit stops',
    daCorrida: 'In this race',
    doAno: (ano: number) => `In ${ano}`,
    parcial: (n: number, total: number) => `Counting ${n} of ${total} GPs held.`,
    volta: (n: number) => `lap ${n}`,
    s: (valor: string) => `${valor}s`,
    direcao: 'Race control',
    apagadas: (n: number) => `${n} ${n === 1 ? 'lap' : 'laps'} deleted for track limits.`,
    antes: 'Before the start',
    naVolta: (n: number) => `Lap ${n}`,
    todos: (n: number) => `See all (${n})`,
    menos: 'Show less',
    nada: 'No stoppages or investigations.',
    clima: 'Weather',
    ar: 'Air',
    pista: 'Track',
    umidade: 'Humidity',
    vento: 'Wind up to',
    chuva: 'Rain',
    sim: 'Yes',
    nao: 'No',
    velocidades: 'Fastest at the speed trap',
    setores: 'Best sectors',
    setor: (n: number) => `Sector ${n}`,
    fonte: 'Source:',
    licenca: ', under the CC BY-NC-SA 4.0 licence.',
    glossario: 'What is a virtual safety car?',
  },
};

const decimal = porIdioma(
  (locale) => new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
);
const milesimos = porIdioma(
  (locale) => new Intl.NumberFormat(locale, { minimumFractionDigits: 3, maximumFractionDigits: 3 }),
);

function Lista({
  itens,
}: {
  itens: { chave: string; quem: string; detalhe: string; valor: string }[];
}) {
  return (
    <ol className={styles.lista}>
      {itens.map((item) => (
        <li key={item.chave}>
          <span className={styles.quem}>
            {item.quem}
            <span className={styles.nota}>{item.detalhe}</span>
          </span>
          <span className={styles.valor}>{item.valor}</span>
        </li>
      ))}
    </ol>
  );
}

function Cartao({ id, titulo, children }: { id: string; titulo: string; children: ReactNode }) {
  return (
    <section className={styles.cartao} aria-labelledby={id}>
      <h3 id={id} className={styles.tituloDoCartao}>
        {titulo}
      </h3>
      {children}
    </section>
  );
}

function Paradas({
  ano,
  corrida,
  temporada,
}: {
  ano: number;
  corrida: CorridaContadaDTO;
  temporada: ComoFoiDTO['temporada'];
}) {
  const t = useTextos(TEXTOS);
  const daCorrida = corrida.pilotos
    .flatMap(({ nome, equipe, paradas }) =>
      paradas.flatMap(({ volta, parado }) =>
        parado === null ? [] : [{ nome, equipe, volta, parado }],
      ),
    )
    .toSorted((a, b) => a.parado - b.parado)
    .slice(0, PARADAS_DA_CORRIDA);

  if (daCorrida.length === 0) {
    return null;
  }

  return (
    <Cartao id="paradas-mais-rapidas" titulo={t.paradas}>
      <div className={styles.duas}>
        <div>
          <h4 className={styles.subtitulo}>{t.daCorrida}</h4>
          <Lista
            itens={daCorrida.map((parada) => ({
              chave: `${parada.nome}-${parada.volta}`,
              quem: parada.equipe,
              detalhe: `${parada.nome}, ${t.volta(parada.volta)}`,
              valor: t.s(decimal().format(parada.parado)),
            }))}
          />
        </div>
        {temporada && temporada.importadas > 1 && (
          <div>
            <h4 className={styles.subtitulo}>{t.doAno(ano)}</h4>
            <Lista
              itens={temporada.paradas.slice(0, PARADAS_DA_CORRIDA).map((parada) => ({
                chave: `${parada.rodada}-${parada.nome}-${parada.volta}`,
                quem: parada.equipe,
                detalhe: `${parada.nome}, ${nomeDoGp(parada.gp)}`,
                valor: t.s(decimal().format(parada.parado)),
              }))}
            />
            {temporada.importadas < temporada.disputadas && (
              <p className={styles.nota}>{t.parcial(temporada.importadas, temporada.disputadas)}</p>
            )}
          </div>
        )}
      </div>
    </Cartao>
  );
}

function DirecaoDeProva({ corrida }: { corrida: CorridaContadaDTO }) {
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();
  const [aberto, setAberto] = useState(false);
  const eventos = corrida.eventos.map((evento) => contarEvento(evento, corrida.pilotos, idioma));

  return (
    <Cartao id="direcao-de-prova" titulo={t.direcao}>
      {eventos.length === 0 && <p className={styles.nota}>{t.nada}</p>}
      <ol className={styles.eventos}>
        {(aberto ? eventos : eventos.slice(0, EVENTOS_A_VISTA)).map((evento, indice) => (
          <li key={indice} data-marca={evento.marca}>
            <span className={styles.quando}>
              {evento.volta === null ? t.antes : t.naVolta(evento.volta)}
            </span>
            <span className={styles.quem}>
              {evento.titulo}
              {evento.detalhe && <span className={styles.nota}>{evento.detalhe}</span>}
            </span>
          </li>
        ))}
      </ol>
      {eventos.length > EVENTOS_A_VISTA && (
        <button
          type="button"
          className={styles.mais}
          aria-expanded={aberto}
          onClick={() => setAberto(!aberto)}
        >
          {aberto ? t.menos : t.todos(eventos.length)}
        </button>
      )}
      <p className={styles.nota}>
        {corrida.voltasApagadas > 0 && `${t.apagadas(corrida.voltasApagadas)} `}
        <Link to="/glossario#safety-car-virtual">{t.glossario}</Link>
      </p>
    </Cartao>
  );
}

function Numeros({ corrida }: { corrida: CorridaContadaDTO }) {
  const t = useTextos(TEXTOS);
  const { clima, velocidades, setores } = corrida;
  const nome = (numero: number) =>
    corrida.pilotos.find((piloto) => piloto.numero === numero)?.nome ?? `#${numero}`;
  const faixa = ({ min, max }: { min: number; max: number }, unidade: string) =>
    Math.round(min) === Math.round(max)
      ? `${Math.round(max)}${unidade}`
      : `${Math.round(min)}–${Math.round(max)}${unidade}`;

  return (
    <div className={styles.tres}>
      {velocidades.length > 0 && (
        <Cartao id="velocidades" titulo={t.velocidades}>
          <Lista
            itens={velocidades.map(({ numero, volta, kmh }) => ({
              chave: String(numero),
              quem: nome(numero),
              detalhe: t.naVolta(volta),
              valor: `${kmh} km/h`,
            }))}
          />
        </Cartao>
      )}
      {setores.length > 0 && (
        <Cartao id="melhores-setores" titulo={t.setores}>
          <Lista
            itens={setores.map(({ setor, numero, volta, tempo }) => ({
              chave: String(setor),
              quem: nome(numero),
              detalhe: `${t.setor(setor)}, ${t.volta(volta)}`,
              valor: t.s(milesimos().format(tempo)),
            }))}
          />
        </Cartao>
      )}
      {clima && (
        <Cartao id="clima-da-corrida" titulo={t.clima}>
          <dl className={styles.clima}>
            {[
              [t.chuva, clima.choveu ? t.sim : t.nao],
              [t.ar, faixa(clima.ar, ' °C')],
              [t.pista, faixa(clima.pista, ' °C')],
              [t.umidade, faixa(clima.umidade, '%')],
              // A fonte mede em m/s.
              [t.vento, `${Math.round(clima.ventoMaximo * 3.6)} km/h`],
            ].map(([rotulo, valor]) => (
              <div key={rotulo}>
                <dt>{rotulo}</dt>
                <dd>{valor}</dd>
              </div>
            ))}
          </dl>
        </Cartao>
      )}
    </div>
  );
}

/** Pneus, paradas, direção de prova e números de uma corrida desde 2023. */
export function ComoFoi({ ano, rodada }: { ano: number; rodada: number }) {
  const t = useTextos(TEXTOS);
  const comuns = useTextos(COMUNS);
  const consulta = useQuery({
    ...comoFoiACorrida(ano, rodada),
    enabled: ano >= PRIMEIRO_ANO_DO_COMO_FOI,
  });

  // Sem estes dados, o resultado da corrida continua valendo sozinho.
  if (!consulta.data) {
    return null;
  }

  const { situacao, corrida, temporada } = consulta.data;

  return (
    <section className={styles.secao} aria-labelledby="como-foi-a-corrida">
      <h2 id="como-foi-a-corrida" className={styles.titulo}>
        {t.titulo}
      </h2>
      {corrida ? (
        <>
          <TiraDePneus corrida={corrida} />
          <DirecaoDeProva corrida={corrida} />
          <Paradas ano={ano} corrida={corrida} temporada={temporada} />
          <Numeros corrida={corrida} />
          <p className={styles.nota}>
            {t.fonte}{' '}
            <a href="https://openf1.org" target="_blank" rel="noopener noreferrer">
              OpenF1
              <span className="apenas-leitor">{comuns.novaAba}</span>
            </a>
            {t.licenca}
          </p>
        </>
      ) : (
        <p className={styles.nota} role="status">
          {situacao === 'importando' ? t.importando : t.indisponivel}
        </p>
      )}
    </section>
  );
}
