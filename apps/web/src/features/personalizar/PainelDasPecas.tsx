import { kitDeTexto, kitDoVeiculo, kitParaTexto } from '@drs/contracts';
import type { Dispatch } from 'react';
import { useTextos } from '../../shared/i18n/idioma';
import type { AcaoNoVisual } from './edicao';
import { Carta, FilaDeItens } from './FilaDeItens';
import styles from './Personalizar.module.css';
import { TEXTOS } from './textos';
import { TEXTOS_DO_KIT } from './textos-do-kit';

interface Props {
  veiculo: string | null;
  kit: string | null;
  /** A peça que está sendo trocada (bico, rodas…). */
  daVez: string;
  aoEscolher: (peca: string) => void;
  despachar: Dispatch<AcaoNoVisual>;
}

/** As peças que trocam no carro: escolhe qual, e cada toque troca na hora. */
export function PainelDasPecas({ veiculo, kit, daVez, aoEscolher, despachar }: Props) {
  const t = useTextos(TEXTOS);
  const textos = useTextos(TEXTOS_DO_KIT);
  const nomes: Record<string, string> = textos.nomes;
  const nomesDasOpcoes: Record<string, string> = textos.opcoes;
  const pecas = kitDoVeiculo(veiculo);
  const escolhido = kitDeTexto(veiculo, kit);
  const peca = pecas.find(({ id }) => id === daVez) ?? pecas[0];
  if (!peca) return null;

  return (
    <>
      <div className={styles.ajustes}>
        {pecas.map(({ id }) => (
          <button
            key={id}
            type="button"
            className={styles.chip}
            aria-pressed={id === peca.id}
            onClick={() => aoEscolher(id)}
          >
            {nomes[id]}
          </button>
        ))}
      </div>
      <FilaDeItens key={peca.id} rotulo={nomes[peca.id] ?? peca.id}>
        {peca.opcoes.map((opcao) => (
          <Carta
            key={opcao}
            nome={nomesDasOpcoes[`${peca.id}-${opcao}`] ?? opcao}
            detalhe={t.gratis}
            ativa={escolhido[peca.id] === opcao}
            aoTocar={() =>
              despachar({
                tipo: 'montar',
                kit: kitParaTexto(veiculo, { ...escolhido, [peca.id]: opcao }),
              })
            }
          >
            <img
              src={`/itens/kart-${peca.id}-${opcao}.webp`}
              alt=""
              loading="lazy"
              className={styles.pecaDoKit}
            />
          </Carta>
        ))}
      </FilaDeItens>
    </>
  );
}
