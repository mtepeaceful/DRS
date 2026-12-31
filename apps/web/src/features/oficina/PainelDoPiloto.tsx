import {
  ATRIBUTOS_DO_PILOTO,
  type CarteiraDTO,
  custoDoPonto,
  NIVEL_DE_CADA_SLOT,
  nivelQueLibera,
  pilotoDe,
  pilotoDoJogador,
  pontosGastos,
  pontosLivres,
  type ProgressoDTO,
  slotsDoNivel,
  slotsDoPiloto,
  STATUS_MAXIMO,
  statsDoJogador,
  tokenPorId,
} from '@drs/contracts';
import { type CSSProperties, useState } from 'react';
import { useIdioma, useTextos } from '../../shared/i18n/idioma';
import type { AcaoDiaria } from './api';
import { CORES_DAS_RARIDADES } from './cartas';
import { ATRIBUTOS_NA_TELA, HABILIDADES_NA_TELA } from './habilidades';
import { IconeDaHabilidade } from './IconeDaHabilidade';
import { efeitoDoToken, NUMEROS_DOS_PILOTOS } from './pilotos';
import oficina from './Oficina.module.css';
import styles from './PainelDoPiloto.module.css';

const TEXTOS = {
  pt: {
    titulo: 'Seu piloto',
    nivel: (n: number) => `Nível ${n}`,
    pontos: (n: number) => (n === 1 ? '1 ponto para usar' : `${n} pontos para usar`),
    semPontos: 'Suba de nível para ganhar 3 pontos',
    subir: (nome: string, custo: number) =>
      `Subir ${nome} (${custo === 1 ? '1 ponto' : `${custo} pontos`})`,
    devolver: 'Redistribuir os pontos',
    porVez: 'Cada toque sobe',
    tudo: 'Máx',
    slots: 'Tokens na corrida',
    slot: (n: number) => `Slot ${n}`,
    vazio: 'Vazio',
    escolha: 'Escolha um token embaixo',
    abre: (n: number) => `Abre no nível ${n}`,
    tirar: 'Tirar',
  },
  en: {
    titulo: 'Your driver',
    nivel: (n: number) => `Level ${n}`,
    pontos: (n: number) => (n === 1 ? '1 point to spend' : `${n} points to spend`),
    semPontos: 'Level up to earn 3 points',
    subir: (nome: string, custo: number) =>
      `Raise ${nome} (${custo === 1 ? '1 point' : `${custo} points`})`,
    devolver: 'Reassign the points',
    porVez: 'Each tap adds',
    tudo: 'Max',
    slots: 'Tokens in the race',
    slot: (n: number) => `Slot ${n}`,
    vazio: 'Empty',
    escolha: 'Pick a token below',
    abre: (n: number) => `Opens at level ${n}`,
    tirar: 'Remove',
  },
};

/** Quanto cada toque no + sobe (100 = até onde os pontos derem). */
const PASSOS = [1, 10, 100] as const;

interface Props {
  carteira: CarteiraDTO;
  progresso: ProgressoDTO | undefined;
  ocupado: boolean;
  aoAgir: (acao: AcaoDiaria) => void;
}

/** O nível, a barra de XP e os seis atributos, com o + de cada um. */
export function AtributosDoPiloto({ carteira, progresso, ocupado, aoAgir }: Props) {
  const t = useTextos(TEXTOS);
  const nomes = ATRIBUTOS_NA_TELA[useIdioma()];
  const piloto = pilotoDe(carteira.inventario);
  const nivel = progresso?.nivel ?? 1;
  const livres = pontosLivres(nivelQueLibera(carteira.godMode, nivel), piloto.pontos);
  const meus = statsDoJogador(piloto.pontos);
  const { stats } = pilotoDoJogador(piloto);
  const xp = progresso ? (progresso.noNivel / progresso.paraOProximo) * 100 : 0;
  const [porVez, setPorVez] = useState<(typeof PASSOS)[number]>(1);

  return (
    <section className={styles.piloto} aria-label={t.titulo}>
      <header>
        <strong>{t.nivel(nivel)}</strong>
        <span
          className={styles.xp}
          role="progressbar"
          aria-label={t.nivel(nivel)}
          aria-valuemin={0}
          aria-valuemax={progresso?.paraOProximo ?? 1}
          aria-valuenow={progresso?.noNivel ?? 0}
        >
          <i style={{ width: `${xp}%` }} />
        </span>
        <small>{progresso && `${progresso.noNivel}/${progresso.paraOProximo} XP`}</small>
      </header>
      <p className={styles.livres} data-tem={livres > 0 || undefined}>
        {livres > 0 ? t.pontos(livres) : t.semPontos}
      </p>
      {livres > 1 && (
        <div className={styles.porVez} role="group" aria-label={t.porVez}>
          <span>{t.porVez}</span>
          {PASSOS.map((passo) => (
            <button
              key={passo}
              type="button"
              aria-pressed={porVez === passo}
              onClick={() => setPorVez(passo)}
            >
              {passo === 100 ? t.tudo : `+${passo}`}
            </button>
          ))}
        </div>
      )}
      <ul>
        {ATRIBUTOS_DO_PILOTO.map((id) => {
          const custo = custoDoPonto(meus[id]);
          const doToken = stats[id] - meus[id];
          return (
            <li key={id} title={nomes[id].faz}>
              <span>{nomes[id].nome}</span>
              <span
                className={styles.barra}
                style={{ '--meu': `${meus[id]}%`, '--total': `${stats[id]}%` } as CSSProperties}
                aria-hidden="true"
              />
              <b>
                {stats[id]}
                {doToken > 0 && <em>+{doToken}</em>}
              </b>
              <button
                type="button"
                aria-label={t.subir(nomes[id].nome, custo)}
                title={t.subir(nomes[id].nome, custo)}
                disabled={ocupado || custo > livres || meus[id] >= STATUS_MAXIMO}
                onClick={() =>
                  aoAgir({
                    acao: 'atributo',
                    atributo: id,
                    ...(porVez > 1 ? { quantos: porVez } : {}),
                  })
                }
              >
                +{custo > 1 && <small>{custo}</small>}
              </button>
            </li>
          );
        })}
      </ul>
      {pontosGastos(piloto.pontos) > 0 && (
        <button
          type="button"
          className={styles.devolver}
          disabled={ocupado}
          onClick={() => aoAgir({ acao: 'atributo', atributo: null })}
        >
          {t.devolver}
        </button>
      )}
    </section>
  );
}

/** Os slots de token: o escolhido recebe o próximo "Usar". */
export function SlotsDoPiloto({
  carteira,
  progresso,
  ocupado,
  aoAgir,
  escolhido,
  aoEscolher,
}: Props & { escolhido: number; aoEscolher: (slot: number) => void }) {
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();
  const piloto = pilotoDe(carteira.inventario);
  const abertos = slotsDoNivel(nivelQueLibera(carteira.godMode, progresso?.nivel ?? 1));
  const slots = slotsDoPiloto(piloto);

  return (
    <ul className={styles.slots} aria-label={t.slots}>
      {NIVEL_DE_CADA_SLOT.map((nivel, indice) => {
        const token = tokenPorId(slots[indice] ?? undefined);
        if (indice >= abertos) {
          return (
            <li key={nivel} className={styles.fechado}>
              <small>{t.slot(indice + 1)}</small>
              <strong>{t.abre(nivel)}</strong>
            </li>
          );
        }
        return (
          <li
            key={nivel}
            data-escolhido={escolhido === indice || undefined}
            style={token ? ({ '--r': CORES_DAS_RARIDADES[token.raridade] } as CSSProperties) : {}}
          >
            <button
              type="button"
              className={styles.slot}
              aria-pressed={escolhido === indice}
              onClick={() => aoEscolher(indice)}
            >
              <small>{t.slot(indice + 1)}</small>
              <strong>{token?.nome ?? t.vazio}</strong>
              <span>
                {token ? efeitoDoToken(token, piloto.tokens[token.id] ?? 1, idioma) : t.escolha}
              </span>
              {token?.habilidade && (
                <em>
                  <IconeDaHabilidade id={token.habilidade} />
                  {HABILIDADES_NA_TELA[token.habilidade].faz[idioma]}
                </em>
              )}
              {token && <i aria-hidden="true">{NUMEROS_DOS_PILOTOS[token.id]}</i>}
            </button>
            {token && (
              <button
                type="button"
                className={`${oficina.discreto} ${styles.tirar}`}
                aria-label={`${t.tirar}: ${token.nome}`}
                disabled={ocupado}
                onClick={() => aoAgir({ acao: 'token', token: null, slot: indice })}
              >
                ✕
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
