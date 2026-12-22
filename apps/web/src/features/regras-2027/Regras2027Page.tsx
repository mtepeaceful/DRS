import { Link } from 'react-router';
import { COMUNS } from '../../shared/i18n/comuns';
import { useTextos } from '../../shared/i18n/idioma';
import { nomeDoTermo } from '../glossario/noIdioma';
import styles from './Regras2027Page.module.css';

const FONTES = {
  tecnico: {
    nome: 'FIA, 2027 Technical Regulations (10/12/2026)',
    url: 'https://www.fia.com/system/files/documents/fia_2027_f1_regulations_-_section_c_technical_-_iss_05_-_2026-12-10.pdf',
  },
  esportivo: {
    nome: 'FIA, 2027 Sporting Regulations (10/12/2026)',
    url: 'https://www.fia.com/system/files/documents/fia_2027_f1_regulations_-_section_b_sporting_-_iss_02_-_2026-12-10.pdf',
  },
  formula1: {
    nome: 'Formula 1',
    url: 'https://www.formula1.com/en/latest/article/agreement-reached-on-proposed-f1-regulatory-changes-for-2027-and-2028.dlv3dZcWoXsXGbhw2WWyb',
  },
  divisao: {
    nome: 'Motor Sport Magazine',
    url: 'https://www.motorsportmagazine.com/articles/single-seaters/f1/f1-2027-engine-regulations-how-and-why-the-power-unit-rules-are-changing/',
  },
  grid: {
    nome: 'Grande Prêmio',
    url: 'https://grandepremio.com/en/f1/f1-2027-grid-complete-all-22-drivers-and-11-teams-confirmed-after-haas-bearman-deal/',
  },
} as const;

interface Mudanca {
  tema: string;
  antes: string;
  depois: string;
  efeito: string;
}

const TEXTOS = {
  pt: {
    calendario: '← Calendário',
    titulo: 'O que muda em 2027',
    resumo:
      'Mais motor a combustão, bateria maior e corridas um pouco mais curtas. A ideia é que o piloto acelere mais e economize menos.',
    grupos: [
      {
        nome: 'Motor e bateria',
        mudancas: [
          {
            tema: 'Divisão entre combustão e elétrica',
            antes: 'cerca de 53/47',
            depois: 'cerca de 58/42',
            efeito:
              'O motor a combustão volta a pesar mais. A conta é da imprensa, não do regulamento.',
          },
          {
            tema: 'Potência do motor a combustão',
            antes: '400 kW',
            depois: '420 kW',
            efeito: 'Cerca de 27 cavalos a mais.',
          },
          {
            tema: 'Energia do combustível por hora',
            antes: '3.000 MJ',
            depois: '3.150 MJ',
            efeito: 'São 5% a mais, e é daí que vem a força extra do motor.',
          },
          {
            tema: 'Potência elétrica para acelerar',
            antes: '350 kW',
            depois: '300 kW',
            efeito:
              'Os 350 kW ficam só para quem usa o modo de ultrapassagem na corrida e na sprint.',
          },
          {
            tema: 'Potência para recarregar',
            antes: '350 kW',
            depois: '375 kW',
            efeito: 'A bateria enche mais depressa.',
          },
          {
            tema: 'Energia útil da bateria',
            antes: '4 MJ',
            depois: '4,5 MJ',
            efeito: 'Sobra mais carga para atacar ou se defender.',
          },
        ],
      },
      {
        nome: 'Carro',
        mudancas: [
          {
            tema: 'Troca de posição das asas',
            antes: 'até 0,4 s',
            depois: 'até 0,3 s',
            efeito: 'A asa abre e fecha mais rápido entre a reta e a curva.',
          },
          {
            tema: 'Lâminas na entrada do assoalho',
            antes: 'até 5 seções',
            depois: 'até 3 seções',
            efeito: 'Menos espaço para as equipes complicarem essa região.',
          },
        ],
      },
      {
        nome: 'Corrida e testes',
        mudancas: [
          {
            tema: 'Distância da corrida',
            antes: '305 km',
            depois: '290 km',
            efeito: 'Algumas voltas a menos. Mônaco continua com 260 km.',
          },
        ],
      },
    ],
    tema: 'O que',
    efeito: 'Na prática',
    testes: 'A pré-temporada terá um único teste coletivo, de quatro dias seguidos.',
    grid: 'O grid',
    gridTexto:
      'As 11 equipes continuam, e só a Haas troca de piloto: o brasileiro Rafa Câmara entra no lugar de Esteban Ocon.',
    depois: 'E em 2028?',
    depoisTexto:
      'O regulamento já prevê o passo seguinte: 3.400 MJ de combustível por hora, recarga de até 400 kW, 5 MJ de bateria e a corrida de volta aos 305 km.',
    calendarioDe2027: 'Calendário de 2027',
    glossario: 'No glossário:',
    fontes: 'Fontes:',
    aviso: 'A FIA ainda pode mudar o regulamento antes da primeira corrida.',
  },
  en: {
    calendario: '← Calendar',
    titulo: 'What changes in 2027',
    resumo:
      'More combustion power, a bigger battery and slightly shorter races. The idea is for drivers to push more and save less.',
    grupos: [
      {
        nome: 'Engine and battery',
        mudancas: [
          {
            tema: 'Split between combustion and electric',
            antes: 'about 53/47',
            depois: 'about 58/42',
            efeito:
              'The combustion engine matters more again. The press did this sum, not the rulebook.',
          },
          {
            tema: 'Combustion engine power',
            antes: '400 kW',
            depois: '420 kW',
            efeito: 'About 27 horsepower more.',
          },
          {
            tema: 'Fuel energy per hour',
            antes: '3,000 MJ',
            depois: '3,150 MJ',
            efeito: 'That is 5% more, and it is where the extra engine power comes from.',
          },
          {
            tema: 'Electric power to accelerate',
            antes: '350 kW',
            depois: '300 kW',
            efeito:
              'The full 350 kW is only for drivers using overtake mode in the race and the sprint.',
          },
          {
            tema: 'Power to recharge',
            antes: '350 kW',
            depois: '375 kW',
            efeito: 'The battery fills up faster.',
          },
          {
            tema: 'Usable battery energy',
            antes: '4 MJ',
            depois: '4.5 MJ',
            efeito: 'More charge left to attack or defend.',
          },
        ],
      },
      {
        nome: 'Car',
        mudancas: [
          {
            tema: 'Time for the wings to switch',
            antes: 'up to 0.4 s',
            depois: 'up to 0.3 s',
            efeito: 'The wing opens and closes faster between straight and corner.',
          },
          {
            tema: 'Blades at the floor entry',
            antes: 'up to 5 sections',
            depois: 'up to 3 sections',
            efeito: 'Less room for teams to make this area complex.',
          },
        ],
      },
      {
        nome: 'Races and testing',
        mudancas: [
          {
            tema: 'Race distance',
            antes: '305 km',
            depois: '290 km',
            efeito: 'A few laps fewer. Monaco stays at 260 km.',
          },
        ],
      },
    ],
    tema: 'What',
    efeito: 'In practice',
    testes: 'Pre-season will have a single group test, over four days in a row.',
    grid: 'The grid',
    gridTexto:
      'All 11 teams stay, and only Haas changes a driver: Brazil’s Rafa Câmara replaces Esteban Ocon.',
    depois: 'And in 2028?',
    depoisTexto:
      'The rulebook already sets the next step: 3,400 MJ of fuel per hour, recharging at up to 400 kW, 5 MJ of battery and races back to 305 km.',
    calendarioDe2027: '2027 calendar',
    glossario: 'In the glossary:',
    fontes: 'Sources:',
    aviso: 'The FIA can still change the rules before the first race.',
  },
};

const TERMOS = [
  'ers',
  'unidade-de-potencia',
  'modo-de-ultrapassagem',
  'aerodinamica-ativa',
  'super-clipping',
];

export function Regras2027Page() {
  const t = useTextos(TEXTOS);
  const comuns = useTextos(COMUNS);

  return (
    <>
      <title>{`${t.titulo} · DRS`}</title>

      <Link to="/calendario?ano=2027" className={styles.voltar}>
        {t.calendario}
      </Link>
      <header className={styles.topo}>
        <h1 className={styles.titulo}>{t.titulo}</h1>
        <p className={styles.resumo}>{t.resumo}</p>
      </header>

      {t.grupos.map((grupo: { nome: string; mudancas: Mudanca[] }) => (
        <section key={grupo.nome} className={styles.grupo}>
          <h2>{grupo.nome}</h2>
          <table className={styles.tabela}>
            <thead>
              <tr>
                <th scope="col">{t.tema}</th>
                <th scope="col">2026</th>
                <th scope="col">2027</th>
                <th scope="col">{t.efeito}</th>
              </tr>
            </thead>
            <tbody>
              {grupo.mudancas.map((mudanca) => (
                <tr key={mudanca.tema}>
                  <th scope="row">{mudanca.tema}</th>
                  <td data-ano="2026">{mudanca.antes}</td>
                  <td data-ano="2027" className={styles.depois}>
                    {mudanca.depois}
                  </td>
                  <td className={styles.efeito}>{mudanca.efeito}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
      <p className={styles.texto}>{t.testes}</p>

      <div className={styles.blocos}>
        <section className={styles.bloco}>
          <h2>{t.grid}</h2>
          <p>{t.gridTexto}</p>
        </section>
        <section className={styles.bloco}>
          <h2>{t.depois}</h2>
          <p>{t.depoisTexto}</p>
        </section>
      </div>

      <footer className={styles.rodape}>
        <p>
          <Link to="/calendario?ano=2027">{t.calendarioDe2027}</Link>
        </p>
        <p>
          {t.glossario}{' '}
          {TERMOS.map((id, indice) => (
            <span key={id}>
              {indice > 0 && ', '}
              <Link to={`/glossario#${id}`}>{nomeDoTermo(id) ?? id}</Link>
            </span>
          ))}
        </p>
        <p>
          {t.fontes}{' '}
          {Object.values(FONTES).map((fonte, indice) => (
            <span key={fonte.url}>
              {indice > 0 && ', '}
              <a href={fonte.url} target="_blank" rel="noopener noreferrer">
                {fonte.nome}
                <span className="apenas-leitor">{comuns.novaAba}</span>
              </a>
            </span>
          ))}
          . {t.aviso}
        </p>
      </footer>
    </>
  );
}
