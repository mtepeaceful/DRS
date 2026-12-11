import { useTextos } from '../../shared/i18n/idioma';
import type { IdDaBandeira } from '../../shared/lib/bandeirasDaPista';
import { BandeiraDaPista } from '../../shared/ui/BandeiraDaPista';
import styles from './GlossarioPage.module.css';
import type { Termo } from './termos';

interface Item {
  bandeira: IdDaBandeira;
  termo: string;
  curto: string;
}

interface Grupo {
  titulo: string;
  itens: Item[];
}

const TEXTOS: {
  pt: { titulo: string; resumo: string; grupos: Grupo[] };
  en: { titulo: string; resumo: string; grupos: Grupo[] };
} = {
  pt: {
    titulo: 'Guia das bandeiras',
    resumo:
      'Os fiscais mostram as bandeiras em cada trecho da pista, e os painéis de luz e o volante repetem o aviso. Toque numa para ver a explicação.',
    grupos: [
      {
        titulo: 'Corrida normal',
        itens: [{ bandeira: 'verde', termo: 'bandeira-verde', curto: 'Pista livre.' }],
      },
      {
        titulo: 'Perigo',
        itens: [
          {
            bandeira: 'amarela',
            termo: 'bandeira-amarela',
            curto: 'Perigo: reduza e não ultrapasse.',
          },
          { bandeira: 'listrada', termo: 'bandeira-listrada', curto: 'Pista escorregadia.' },
          { bandeira: 'branca', termo: 'bandeira-branca', curto: 'Veículo lento à frente.' },
        ],
      },
      {
        titulo: 'Neutralização',
        itens: [
          { bandeira: 'sc', termo: 'safety-car', curto: 'Fila atrás do carro de segurança.' },
          {
            bandeira: 'vsc',
            termo: 'safety-car-virtual',
            curto: 'Todos devagar, distâncias mantidas.',
          },
          { bandeira: 'vermelha', termo: 'bandeira-vermelha', curto: 'Sessão interrompida.' },
        ],
      },
      {
        titulo: 'Avisos a um piloto',
        itens: [
          { bandeira: 'azul', termo: 'bandeira-azul', curto: 'Deixe o carro mais rápido passar.' },
          {
            bandeira: 'preta-laranja',
            termo: 'bandeira-preta-e-laranja',
            curto: 'Problema no carro: vá ao box.',
          },
          {
            bandeira: 'preta-branca',
            termo: 'bandeira-preta-e-branca',
            curto: 'Advertência por conduta.',
          },
          { bandeira: 'preta', termo: 'bandeira-preta', curto: 'Desclassificado.' },
        ],
      },
      {
        titulo: 'Fim',
        itens: [
          { bandeira: 'quadriculada', termo: 'bandeira-quadriculada', curto: 'Fim da sessão.' },
        ],
      },
    ],
  },
  en: {
    titulo: 'Flag guide',
    resumo:
      'Marshals show the flags in each section of the track, and the light panels and steering wheel repeat the warning. Tap one for the full explanation.',
    grupos: [
      {
        titulo: 'Normal running',
        itens: [{ bandeira: 'verde', termo: 'bandeira-verde', curto: 'Track clear.' }],
      },
      {
        titulo: 'Danger',
        itens: [
          {
            bandeira: 'amarela',
            termo: 'bandeira-amarela',
            curto: 'Danger: slow down, no overtaking.',
          },
          { bandeira: 'listrada', termo: 'bandeira-listrada', curto: 'Slippery track.' },
          { bandeira: 'branca', termo: 'bandeira-branca', curto: 'Slow vehicle ahead.' },
        ],
      },
      {
        titulo: 'Neutralisation',
        itens: [
          { bandeira: 'sc', termo: 'safety-car', curto: 'Line up behind the safety car.' },
          { bandeira: 'vsc', termo: 'safety-car-virtual', curto: 'Everyone slow, gaps kept.' },
          { bandeira: 'vermelha', termo: 'bandeira-vermelha', curto: 'Session stopped.' },
        ],
      },
      {
        titulo: 'Warnings to one driver',
        itens: [
          { bandeira: 'azul', termo: 'bandeira-azul', curto: 'Let the faster car through.' },
          {
            bandeira: 'preta-laranja',
            termo: 'bandeira-preta-e-laranja',
            curto: 'Car problem: pit now.',
          },
          {
            bandeira: 'preta-branca',
            termo: 'bandeira-preta-e-branca',
            curto: 'Warning for conduct.',
          },
          { bandeira: 'preta', termo: 'bandeira-preta', curto: 'Disqualified.' },
        ],
      },
      {
        titulo: 'End',
        itens: [
          {
            bandeira: 'quadriculada',
            termo: 'bandeira-quadriculada',
            curto: 'End of the session.',
          },
        ],
      },
    ],
  },
};

/** A grade com o desenho de cada bandeira, em ordem de aprender (não alfabética). */
export function GuiaDasBandeiras({ termos }: { termos: ReadonlyMap<string, Termo> }) {
  const t = useTextos(TEXTOS);

  return (
    <section
      id="bandeiras"
      tabIndex={-1}
      className={styles.guia}
      aria-labelledby="guia-das-bandeiras"
    >
      <h2 id="guia-das-bandeiras" className={styles.guiaTitulo}>
        {t.titulo}
      </h2>
      <p className={styles.guiaResumo}>{t.resumo}</p>
      <div className={styles.guiaGrupos}>
        {t.grupos.map((grupo) => (
          <div key={grupo.titulo} className={styles.guiaGrupo}>
            <h3 className={styles.guiaGrupoTitulo}>{grupo.titulo}</h3>
            <ul className={styles.guiaLista}>
              {grupo.itens.map((item) => (
                <li key={item.termo}>
                  <a href={`#${item.termo}`} className={styles.guiaItem}>
                    <BandeiraDaPista id={item.bandeira} largura={42} />
                    <span>
                      <strong>{termos.get(item.termo)?.nome ?? item.termo}</strong>
                      <span className={styles.guiaCurto}>{item.curto}</span>
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
