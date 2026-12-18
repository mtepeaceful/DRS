import {
  type CarroNaTela,
  DESGASTE_DAS_PECAS,
  type EstadoDoCarro,
  estadoDaPecaNaCorrida,
  PECAS_CONSERTAVEIS,
  PECAS_DO_CARRO,
  type PecaDoCarro,
} from '@drs/contracts';
import { equipePorId } from '../../montagem/catalogo';
import st from './PainelDoCarro.module.css';

type Idioma = 'pt' | 'en';

const TEXTOS = {
  pt: {
    painel: (nome: string) => `Painel do carro: ${nome}`,
    abrir: 'Abrir o painel do carro',
    fechar: 'Recolher o painel do carro',
    voltarAoSeu: 'Ver o seu',
    ficha: 'Ficha',
    pecas: 'Peças',
    semPecas: 'Corrida antiga: sem integridade das peças.',
    fora: 'Fora da corrida',
    reta: 'Reta',
    curva: 'Curva',
    tracao: 'Tração',
    energia: 'Energia',
    confiabilidade: 'Confiab.',
    nomes: {
      motor: 'Motor',
      cambio: 'Câmbio',
      ers: 'Elétrica',
      asaDianteira: 'Asa diant.',
      asaTraseira: 'Asa tras.',
      freios: 'Freios',
      suspensao: 'Suspensão',
    } satisfies Record<PecaDoCarro, string>,
    nivel: {
      ok: 'boa',
      gasta: 'gasta, perde ritmo',
      critica: 'crítica, pode quebrar',
      quebrada: 'quebrada',
    },
    soPoupar: 'não troca na corrida',
    noBox: 'conserta no box',
    dica: 'Toque num carro da lista de posições para ver o dele.',
  },
  en: {
    painel: (nome: string) => `Car panel: ${nome}`,
    abrir: 'Open the car panel',
    fechar: 'Collapse the car panel',
    voltarAoSeu: 'Show yours',
    ficha: 'Specs',
    pecas: 'Parts',
    semPecas: 'Older race: no part condition.',
    fora: 'Out of the race',
    reta: 'Straight',
    curva: 'Corner',
    tracao: 'Traction',
    energia: 'Energy',
    confiabilidade: 'Reliab.',
    nomes: {
      motor: 'Engine',
      cambio: 'Gearbox',
      ers: 'ERS',
      asaDianteira: 'Front wing',
      asaTraseira: 'Rear wing',
      freios: 'Brakes',
      suspensao: 'Suspension',
    } satisfies Record<PecaDoCarro, string>,
    nivel: {
      ok: 'good',
      gasta: 'worn, losing pace',
      critica: 'critical, may fail',
      quebrada: 'broken',
    },
    soPoupar: 'cannot be changed in the race',
    noBox: 'repaired in the pits',
    dica: 'Tap a car in the standings to see its panel.',
  },
} as const;

const COR_DO_NIVEL = {
  ok: 'var(--cor-sucesso, #30d158)',
  gasta: '#ffd60a',
  critica: 'var(--cor-corrida, #e10600)',
  quebrada: '#8e8e93',
} as const;

const FICHA = ['reta', 'curva', 'tracao', 'energia'] as const;

export interface PainelDoCarroProps {
  carro: CarroNaTela;
  estado: EstadoDoCarro | undefined;
  nome: string;
  cor: string;
  ehVoce: boolean;
  aberto: boolean;
  idioma: Idioma;
  aoAlternar: () => void;
  /** Mostrando outro carro: volta para o seu. */
  aoVoltarAoSeu?: (() => void) | undefined;
}

/** O nome do carro, a ficha resumida e a integridade das 7 peças, no canto da pista. */
export function PainelDoCarro({
  carro,
  estado,
  nome,
  cor,
  ehVoce,
  aberto,
  idioma,
  aoAlternar,
  aoVoltarAoSeu,
}: PainelDoCarroProps) {
  const t = TEXTOS[idioma];
  const equipe = carro.nomeDaEquipe ?? equipePorId(carro.equipe)?.nome ?? carro.equipe;
  const quem = carro.piloto?.nome ?? (carro.dono ? `@${carro.dono}` : null);
  // Nos carros oficiais o nome do carro já é o do piloto: não repete.
  const subtitulo = [quem === carro.nome ? null : quem, equipe].filter(Boolean).join(' · ');
  const pecas = estado?.pecas;
  const fora = estado?.tempo === null;

  return (
    <section
      className={`${st.painel} ${ehVoce ? st.painelSeu : ''}`}
      aria-label={t.painel(nome)}
      data-testid="painel-do-carro"
    >
      <header className={st.topo}>
        <span className={st.cor} style={{ background: cor }} aria-hidden="true" />
        <span className={st.nomes}>
          <strong className={st.nome}>{carro.nome}</strong>
          <small className={st.subtitulo}>{subtitulo}</small>
        </span>
        <button
          type="button"
          className={st.alternar}
          aria-expanded={aberto}
          aria-label={aberto ? t.fechar : t.abrir}
          title={aberto ? t.fechar : t.abrir}
          onClick={aoAlternar}
        >
          {aberto ? '−' : '+'}
        </button>
      </header>

      {!aberto && pecas && (
        // Recolhido: só as 7 bolinhas de cor, para bater o olho.
        <ul className={st.bolinhas} aria-label={t.pecas}>
          {PECAS_DO_CARRO.map((peca) => {
            const nivel = estadoDaPecaNaCorrida(pecas[peca]);
            return (
              <li
                key={peca}
                className={st.bolinha}
                style={{ background: COR_DO_NIVEL[nivel] }}
                title={`${t.nomes[peca]}: ${pecas[peca]}% (${t.nivel[nivel]})`}
                aria-label={`${t.nomes[peca]}: ${pecas[peca]}%`}
              />
            );
          })}
        </ul>
      )}

      {aberto && (
        <>
          {aoVoltarAoSeu && (
            <button type="button" className={st.voltar} onClick={aoVoltarAoSeu}>
              ← {t.voltarAoSeu}
            </button>
          )}
          {carro.ficha && (
            <dl className={st.ficha} aria-label={t.ficha}>
              {FICHA.map((atributo) => (
                <div key={atributo} className={st.itemDaFicha}>
                  <dt>{t[atributo]}</dt>
                  <dd>{carro.ficha?.[atributo]}</dd>
                </div>
              ))}
            </dl>
          )}

          {fora && <p className={st.aviso}>{t.fora}</p>}
          {pecas ? (
            <ul className={st.pecas} aria-label={t.pecas}>
              {PECAS_DO_CARRO.map((peca) => {
                const valor = pecas[peca];
                const nivel = estadoDaPecaNaCorrida(valor);
                const consertavel = PECAS_CONSERTAVEIS.includes(peca);
                return (
                  <li
                    key={peca}
                    className={st.peca}
                    title={`${t.nomes[peca]}: ${t.nivel[nivel]} · ${consertavel ? t.noBox : t.soPoupar}`}
                  >
                    <span className={st.nomeDaPeca}>
                      {t.nomes[peca]}
                      {!consertavel && <span className={st.cadeado} aria-hidden="true" />}
                    </span>
                    <span
                      className={st.barra}
                      role="meter"
                      aria-label={t.nomes[peca]}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={valor}
                      aria-valuetext={`${valor}%, ${t.nivel[nivel]}`}
                    >
                      <span
                        className={`${st.preenchido} ${nivel === 'critica' ? st.pisca : ''}`}
                        style={{ width: `${valor}%`, background: COR_DO_NIVEL[nivel] }}
                      />
                      <span
                        className={st.marca}
                        style={{ left: `${DESGASTE_DAS_PECAS.gasta}%` }}
                        aria-hidden="true"
                      />
                    </span>
                    <span className={st.valor} style={{ color: COR_DO_NIVEL[nivel] }}>
                      {valor}%
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className={st.aviso}>{t.semPecas}</p>
          )}
          {ehVoce && <p className={st.dica}>{t.dica}</p>}
        </>
      )}
    </section>
  );
}
