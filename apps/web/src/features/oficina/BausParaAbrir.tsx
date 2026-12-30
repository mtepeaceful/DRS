import type { Bau as TipoDoBau, PainelDiarioDTO, PedidoDeBauDTO } from '@drs/contracts';
import { Link } from 'react-router';
import { useIdioma, useTextos } from '../../shared/i18n/idioma';
import type { AvisoNoCartao } from './api';
import { Bau } from './Bau';
import styles from './Baus.module.css';
import { NOMES_DOS_BAUS } from './cartas';
import { ErroNoCartao } from './ErroNoCartao';
import oficina from './Oficina.module.css';

const TEXTOS = {
  pt: {
    titulo: 'Baús para abrir',
    abrir: 'Abrir',
    todos: 'Abrir todos',
    vazio: 'Cada corrida dá um baú, e ele abre na hora.',
    corra: 'Correr',
    rotulo: (nome: string, n: number) => `Abrir ${nome} (${n})`,
  },
  en: {
    titulo: 'Crates to open',
    abrir: 'Open',
    todos: 'Open all',
    vazio: 'Every race gives you a crate, and it opens right away.',
    corra: 'Race',
    rotulo: (nome: string, n: number) => `Open ${nome} (${n})`,
  },
};

interface Props {
  daCorrida: PainelDiarioDTO['vagas'];
  guardados: number;
  erro: AvisoNoCartao | null;
  ocupado: boolean;
  aoAbrir: (pedido: PedidoDeBauDTO) => void;
}

/** Os baús ganhos correndo e os guardados: todos abrem na hora, um a um ou de uma vez. */
export function BausParaAbrir({ daCorrida, guardados, erro, ocupado, aoAbrir }: Props) {
  const t = useTextos(TEXTOS);
  const nomes = NOMES_DOS_BAUS[useIdioma()];
  const total = daCorrida.length + guardados;
  const grupos = new Map<TipoDoBau, { quantos: number; pedido: PedidoDeBauDTO }>();
  for (const { id, tipo } of daCorrida) {
    const quantos = (grupos.get(tipo)?.quantos ?? 0) + 1;
    grupos.set(tipo, { quantos, pedido: grupos.get(tipo)?.pedido ?? { tipo: 'vaga', id } });
  }
  if (guardados > 0) grupos.set('guardado', { quantos: guardados, pedido: { tipo: 'guardado' } });

  return (
    <section id="da-corrida" className={styles.paraAbrir} aria-labelledby="baus-para-abrir">
      <header>
        <h2 id="baus-para-abrir">
          {t.titulo} {total > 0 && <em>{total}</em>}
        </h2>
        {total > 1 && (
          <button
            type="button"
            className={oficina.dourado}
            disabled={ocupado}
            onClick={() => aoAbrir({ tipo: 'todos' })}
          >
            {t.todos}
          </button>
        )}
      </header>
      {total === 0 ? (
        <p className={styles.semBau}>
          {t.vazio} <Link to="/corrida">{t.corra}</Link>
        </p>
      ) : (
        <ul>
          {[...grupos].map(([tipo, { quantos, pedido }]) => (
            <li key={tipo}>
              <button
                type="button"
                disabled={ocupado}
                aria-label={t.rotulo(nomes[tipo], quantos)}
                onClick={() => aoAbrir(pedido)}
              >
                <Bau tipo={tipo} />
                <span>
                  <b>{nomes[tipo]}</b>
                  <em>{t.abrir}</em>
                </span>
                {quantos > 1 && <i>×{quantos}</i>}
              </button>
            </li>
          ))}
        </ul>
      )}
      <ErroNoCartao erro={erro} onde="para-abrir" />
    </section>
  );
}
