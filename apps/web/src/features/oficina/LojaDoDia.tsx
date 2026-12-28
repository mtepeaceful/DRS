import type { IdDaCategoria } from '@drs/contracts';
import { useIdioma, useLocale, useTextos } from '../../shared/i18n/idioma';
import type { ModeloDaEquipe } from '../garagem/modelos';
import { formatarCreditos } from '../montagem/loja';
import type { AcaoDiaria, DiarioNaTela } from './api';
import { fotoDaPeca, nomeDaCategoria, nomeDaPeca } from './cartas';
import styles from './Oficina.module.css';
import { contagem, useAgora } from './relogio';

const TEXTOS = {
  pt: {
    titulo: 'Loja do dia',
    troca: 'Ofertas novas em',
    carta: '+1 carta',
    nova: 'Peça nova',
    desconto: '−20%',
    restam: (n: number) => (n === 1 ? 'resta 1' : `restam ${n}`),
    acabou: 'Acabou',
    vazia: 'Você já tem tudo no nível máximo. Que garagem!',
    rotulo: (preco: string, oferta: string, peca: string) => `${preco}: ${oferta}, ${peca}`,
  },
  en: {
    titulo: 'Daily shop',
    troca: 'New offers in',
    carta: '+1 card',
    nova: 'New part',
    desconto: '−20%',
    restam: (n: number) => `${n} left`,
    acabou: 'Sold out',
    vazia: 'You have everything at the top level. What a garage!',
    rotulo: (preco: string, oferta: string, peca: string) => `${preco}: ${oferta}, ${peca}`,
  },
};

interface Props {
  diario: DiarioNaTela;
  modelo: ModeloDaEquipe;
  creditos: number;
  gratis: boolean;
  ocupado: boolean;
  aoAgir: (acao: AcaoDiaria) => void;
}

/** As ofertas que trocam todo dia: cartas avulsas e uma peça nova com desconto. */
export function LojaDoDia({ diario, modelo, creditos, gratis, ocupado, aoAgir }: Props) {
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();
  const locale = useLocale();
  const agora = useAgora(diario);

  return (
    <div className={styles.loja}>
      <p className={styles.troca}>
        {t.troca} <time className={styles.tempo}>{contagem(diario.viraEm - agora)}</time>
      </p>
      {diario.ofertas.length === 0 && <p className={styles.vazio}>{t.vazia}</p>}
      <ul className={styles.ofertas}>
        {diario.ofertas.map(({ id, tipo, categoria, peca, preco, estoque, compradas }) => {
          const nome = nomeDaPeca(categoria as IdDaCategoria, peca, idioma);
          const restam = estoque - compradas;
          const valor = gratis ? 0 : preco;
          const oferta = tipo === 'peca' ? t.nova : t.carta;
          const texto = formatarCreditos(valor, locale);
          return (
            <li key={id} className={styles.oferta} data-acabou={restam === 0 || undefined}>
              <img src={fotoDaPeca(modelo, categoria)} alt="" width={420} height={263} />
              {tipo === 'peca' && <span className={styles.desconto}>{t.desconto}</span>}
              <div>
                <h4>{nome}</h4>
                <small>{nomeDaCategoria(categoria as IdDaCategoria, idioma)}</small>
              </div>
              <p>
                <b>{oferta}</b>
                {restam > 0 && tipo === 'cartas' && <small>{t.restam(restam)}</small>}
              </p>
              <button
                type="button"
                className={styles.dourado}
                disabled={ocupado || restam === 0 || creditos < valor}
                aria-label={restam > 0 ? t.rotulo(texto, oferta, nome) : undefined}
                onClick={() => aoAgir({ acao: 'oferta', id })}
              >
                {restam === 0 ? t.acabou : texto}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
