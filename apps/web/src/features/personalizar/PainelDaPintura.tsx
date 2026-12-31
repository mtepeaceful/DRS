import {
  type DesenhoDaSuaPintura,
  DESENHOS_DA_SUA_PINTURA,
  LETRAS_DO_NOME_DA_PINTURA,
  type SuaPintura,
  suaPinturaDeTexto,
  suaPinturaParaTexto,
} from '@drs/contracts';
import { type Dispatch, useState } from 'react';
import { useIdioma, useTextos } from '../../shared/i18n/idioma';
import type { ModeloDoSite } from '../garagem/modelos';
import { enderecoDoLado } from '../garagem/arquivos';
import { partesDoModelo, suaPinturaInicial } from '../garagem/sua-pintura';
import type { EquipeDaGaragem } from '../montagem/catalogo';
import { Cores } from './Cores';
import type { AcaoNoVisual } from './edicao';
import { Carta, CartaDoItem, FilaDeItens } from './FilaDeItens';
import type { ItemNaTela } from './itens';
import styles from './Personalizar.module.css';
import { NOMES_DOS_DESENHOS, TEXTOS } from './textos';

const CORES_DO_CARRO = [
  '#c4121c',
  '#f2f2ee',
  '#111114',
  '#0a3a44',
  '#1d3fb0',
  '#e8b84a',
  '#1e7a3c',
] as const;

type Parte = 'brilhos' | 'desenhos' | 'prontas';

function sortear<T>(lista: readonly T[]): T {
  return lista[Math.floor(Math.random() * lista.length)] as T;
}

function corAleatoria() {
  return `#${Math.floor(Math.random() * 0x1000000)
    .toString(16)
    .padStart(6, '0')}`;
}

interface Props {
  equipe: EquipeDaGaragem;
  modelo: ModeloDoSite;
  pintura: string | null;
  /** O nome que a pessoa deu para a pintura dela. */
  nome: string | null;
  brilhos: readonly ItemNaTela[];
  pinturas: readonly ItemNaTela[];
  despachar: Dispatch<AcaoNoVisual>;
}

/** As cores do carro, o brilho, o desenho e as pinturas prontas. */
export function PainelDaPintura({
  equipe,
  modelo,
  pintura,
  nome,
  brilhos,
  pinturas,
  despachar,
}: Props) {
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();
  const lida = suaPinturaDeTexto(pintura);
  const [parte, setParte] = useState<Parte>(() => (pintura && !lida ? 'prontas' : 'brilhos'));
  // Mexer numa pintura pronta começa a da pessoa, com as cores da equipe.
  const sua = lida ?? suaPinturaInicial(equipe.cor, equipe.corSecundaria);

  function mudar(mudanca: Partial<SuaPintura>, gesto?: string) {
    despachar({
      tipo: 'pintar',
      pintura: suaPinturaParaTexto({ ...sua, ...mudanca }),
      ...(gesto ? { gesto } : {}),
    });
  }

  function mudarCor(campo: 'principal' | 'secundaria' | 'detalhes' | 'logos' | 'corDoDesenho') {
    return (cor: string, arrastando: boolean) =>
      mudar({ [campo]: cor }, arrastando ? `cor-${campo}` : undefined);
  }

  function sortearTudo() {
    mudar({
      principal: corAleatoria(),
      secundaria: corAleatoria(),
      detalhes: corAleatoria(),
      acabamento: sortear(brilhos.filter(({ tem }) => tem)).chave as SuaPintura['acabamento'],
      desenho: sortear([null, ...DESENHOS_DA_SUA_PINTURA]),
      corDoDesenho: corAleatoria(),
    });
  }

  return (
    <>
      <div className={styles.ajustes}>
        {lida && (
          <label className={styles.nomeDaPintura}>
            {t.nomeDaPintura}
            <input
              type="text"
              value={nome ?? ''}
              placeholder={t.semNome}
              maxLength={LETRAS_DO_NOME_DA_PINTURA}
              autoComplete="off"
              enterKeyHint="done"
              onChange={(evento) =>
                despachar({ tipo: 'nomear', nome: evento.target.value || null })
              }
            />
            <small aria-hidden="true">
              {(nome ?? '').length}/{LETRAS_DO_NOME_DA_PINTURA}
            </small>
          </label>
        )}
        <Cores
          rotulo={t.corDoCarro}
          outra={t.outraCor}
          cores={CORES_DO_CARRO}
          cor={lida?.principal ?? null}
          aoEscolher={mudarCor('principal')}
        />
        <Cores
          rotulo={t.segundaCor}
          outra={t.outraCor}
          cores={[]}
          cor={sua.secundaria}
          aoEscolher={mudarCor('secundaria')}
        />
        {partesDoModelo(modelo).detalhes && (
          <Cores
            rotulo={t.detalhes}
            outra={t.outraCor}
            cores={[]}
            cor={sua.detalhes}
            aoEscolher={mudarCor('detalhes')}
          />
        )}
        <div className={styles.cores}>
          <Cores
            rotulo={t.marcas}
            outra={t.outraCor}
            cores={[]}
            cor={sua.logos}
            aoEscolher={mudarCor('logos')}
          />
          {sua.logos && (
            <button type="button" className={styles.chip} onClick={() => mudar({ logos: null })}>
              {t.original}
            </button>
          )}
        </div>
        <button type="button" className={styles.chip} onClick={sortearTudo}>
          🎲 {t.sortear}
        </button>
        <i className={styles.risco} />
        {(['brilhos', 'desenhos', 'prontas'] as const).map((id) => (
          <button
            key={id}
            type="button"
            className={styles.chip}
            aria-pressed={parte === id}
            onClick={() => setParte(id)}
          >
            {t[id]}
          </button>
        ))}
        {parte === 'desenhos' && sua.desenho && (
          <Cores
            rotulo={t.corDoDesenho}
            outra={t.outraCor}
            cores={[]}
            cor={sua.corDoDesenho}
            aoEscolher={mudarCor('corDoDesenho')}
          />
        )}
      </div>

      <FilaDeItens key={parte} rotulo={t[parte]}>
        {parte === 'brilhos' &&
          brilhos.map((item) => (
            <CartaDoItem
              key={item.id}
              item={item}
              ativa={lida?.acabamento === item.chave}
              aoTocar={() => mudar({ acabamento: item.chave as SuaPintura['acabamento'] })}
            />
          ))}
        {parte === 'desenhos' &&
          [null, ...DESENHOS_DA_SUA_PINTURA].map((desenho: DesenhoDaSuaPintura | null) => (
            <Carta
              key={desenho ?? 'nenhum'}
              nome={NOMES_DOS_DESENHOS[idioma][desenho ?? 'nenhum']}
              detalhe={t.gratis}
              ativa={lida !== null && lida.desenho === desenho}
              aoTocar={() => mudar({ desenho })}
            >
              <img src={`/itens/desenho-${desenho ?? 'nenhum'}.webp`} alt="" loading="lazy" />
            </Carta>
          ))}
        {parte === 'prontas' && (
          <Carta
            nome={t.oficial}
            detalhe={t.gratis}
            ativa={pintura === null}
            aoTocar={() => despachar({ tipo: 'pintar', pintura: null })}
          >
            <img src={enderecoDoLado(modelo)} alt="" loading="lazy" className={styles.desenho} />
          </Carta>
        )}
        {parte === 'prontas' &&
          pinturas.map((item) => (
            <CartaDoItem
              key={item.id}
              item={item}
              ativa={pintura === item.chave}
              aoTocar={() => despachar({ tipo: 'pintar', pintura: item.chave })}
            />
          ))}
      </FilaDeItens>
    </>
  );
}
