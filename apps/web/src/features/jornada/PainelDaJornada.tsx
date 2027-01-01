import {
  type IdDaCategoria,
  type JornadaDTO,
  MINIMO_DE_DUELOS,
  PREMIO_DO_RIVAL,
  barraDaMaestria,
  circuitoDaCorrida,
} from '@drs/contracts';
import { useState } from 'react';
import { useIdioma, useTextos } from '../../shared/i18n/idioma';
import { useMensagemDaConta } from '../conta/mensagens';
import { useEscolherRival, useTrocarContrato } from '../corrida/api';
import { equipePorId } from '../montagem/catalogo';
import { nomeDaPeca } from '../oficina/cartas';
import { ParaReceber } from '../premios/ParaReceber';
import styles from './Jornada.module.css';
import { textoDoContrato } from './textos';

const ATRIBUTOS = {
  pt: {
    reta: 'reta',
    curva: 'curva',
    tracao: 'tração',
    energia: 'energia',
    confiabilidade: 'confiabilidade',
  },
  en: {
    reta: 'straights',
    curva: 'corners',
    tracao: 'traction',
    energia: 'energy',
    confiabilidade: 'reliability',
  },
} as Record<string, Record<string, string>>;

const TEXTOS = {
  pt: {
    contratos: 'Contratos',
    cumpridos: (n: number) => `${n} ${n === 1 ? 'cumprido' : 'cumpridos'} até hoje`,
    trocar: 'Trocar este',
    semTroca: 'Troca de hoje já usada',
    explicaContratos:
      'Valem em qualquer corrida sozinho. Cumpriu, é só receber aqui: outro contrato já entra no lugar.',
    rival: 'Rival do mês',
    placar: 'Você × rival',
    semRival: 'Corra uma vez para conhecer o seu rival do mês.',
    premio: (duelos: number) =>
      `Termine o mês na frente (com pelo menos ${MINIMO_DE_DUELOS} duelos; você tem ${duelos}) e ganhe ${PREMIO_DO_RIVAL} créditos.`,
    doGrid: 'piloto do grid com o ritmo mais parecido com o seu',
    amigo: 'seu amigo',
    escolherAmigo: 'Desafiar um amigo o mês todo',
    apelido: '@apelido',
    escolher: 'Escolher',
    voltarAoGrid: 'Voltar para o piloto do grid',
    vitoria: 'V',
    derrota: 'D',
    anteriores: 'Meses anteriores',
    maestria: 'Rodagem das peças',
    explicaMaestria:
      'Cada volta conta. A partir do nível 2, a peça soma no atributo forte dela, e o dobro nas pistas que combinam.',
    semPecas: 'Seu carro ainda só tem peças de série. Peças novas ganham rodagem correndo.',
    nivel: (n: number) => `nível ${n}`,
    faltam: (n: number) => `faltam ${n} voltas`,
    maximo: 'nível máximo',
    ganho: (s: string) => `−${s} s/volta`,
    semGanho: 'sem ganho ainda',
    pistas: (lista: string) => `combina com ${lista}`,
  },
  en: {
    contratos: 'Contracts',
    cumpridos: (n: number) => `${n} completed so far`,
    trocar: 'Swap this one',
    semTroca: 'Today’s swap already used',
    explicaContratos:
      'They count in any solo race. Complete one and claim it here: a new contract takes its place.',
    rival: 'Rival of the month',
    placar: 'You × rival',
    semRival: 'Race once to meet your rival of the month.',
    premio: (duelos: number) =>
      `Finish the month ahead (with at least ${MINIMO_DE_DUELOS} duels; you have ${duelos}) and win ${PREMIO_DO_RIVAL} credits.`,
    doGrid: 'grid driver with the pace closest to yours',
    amigo: 'your friend',
    escolherAmigo: 'Challenge a friend all month',
    apelido: '@username',
    escolher: 'Choose',
    voltarAoGrid: 'Back to the grid driver',
    vitoria: 'W',
    derrota: 'L',
    anteriores: 'Previous months',
    maestria: 'Part mileage',
    explicaMaestria:
      'Every lap counts. From level 2, a part adds to its strong stat, and twice as much on tracks that suit it.',
    semPecas: 'Your car only has stock parts so far. New parts gain mileage as you race.',
    nivel: (n: number) => `level ${n}`,
    faltam: (n: number) => `${n} laps to go`,
    maximo: 'max level',
    ganho: (s: string) => `−${s} s/lap`,
    semGanho: 'no gain yet',
    pistas: (lista: string) => `suits ${lista}`,
  },
};

function nomeDaPista(id: string) {
  return circuitoDaCorrida(id)?.nome ?? id;
}

/** Contratos, rival do mês e rodagem das peças: o que faz voltar todo dia. */
export function PainelDaJornada({ jornada }: { jornada: JornadaDTO }) {
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();
  const mensagem = useMensagemDaConta();
  const trocar = useTrocarContrato();
  const escolher = useEscolherRival();
  const [apelido, setApelido] = useState('');
  const { contratos, rival, maestria } = jornada;
  const erro = trocar.error ?? escolher.error;

  return (
    <div className={styles.painel}>
      <section className={styles.secao} aria-labelledby="jornada-contratos">
        <h3 className={styles.titulo} id="jornada-contratos">
          {t.contratos}
          <small>{t.cumpridos(contratos.cumpridos)}</small>
        </h3>
        <ParaReceber mostra="contratos" rival={rival?.nome ?? null} />
        <ul className={styles.contratos}>
          {contratos.ativos.map((contrato) => (
            <li key={contrato.id} className={styles.contrato}>
              <span>{textoDoContrato(contrato, idioma, rival?.nome ?? null)}</span>
              <strong>+{contrato.creditos} CR</strong>
              <button
                type="button"
                className={styles.trocar}
                disabled={contratos.trocasRestantes <= 0 || trocar.isPending}
                onClick={() => trocar.mutate(contrato.id)}
              >
                {contratos.trocasRestantes > 0 ? t.trocar : t.semTroca}
              </button>
            </li>
          ))}
        </ul>
        <p className={styles.quem}>{t.explicaContratos}</p>
      </section>

      <section className={styles.secao} aria-labelledby="jornada-rival">
        <h3 className={styles.titulo} id="jornada-rival">
          {t.rival}
          {rival && <small>{rival.temporada}</small>}
        </h3>
        {rival ? (
          <>
            <div className={styles.rival}>
              <span className={styles.placar} aria-label={t.placar}>
                {rival.vitorias} <span>×</span> {rival.derrotas}
              </span>
              <span className={styles.quem}>
                <strong>{rival.tipo === 'amigo' ? `@${rival.nome}` : rival.nome}</strong>
                {rival.tipo === 'amigo'
                  ? t.amigo
                  : `${equipePorId(rival.equipe)?.nome ?? rival.equipe} · ${t.doGrid}`}
              </span>
              <ul className={styles.duelos} aria-label={t.placar}>
                {rival.duelos.slice(0, 6).map((duelo, indice) => {
                  const venceu = duelo.voce < duelo.ele;
                  return (
                    <li
                      key={`${duelo.quando}-${indice}`}
                      className={venceu ? styles.venceu : styles.perdeu}
                      title={`${nomeDaPista(duelo.circuito)}: P${duelo.voce} × P${duelo.ele}`}
                    >
                      {venceu ? t.vitoria : t.derrota}
                    </li>
                  );
                })}
              </ul>
            </div>
            <p className={styles.quem}>{t.premio(rival.vitorias + rival.derrotas)}</p>
          </>
        ) : (
          <p className={styles.quem}>{t.semRival}</p>
        )}
        <form
          className={styles.escolher}
          onSubmit={(evento) => {
            evento.preventDefault();
            if (apelido.trim()) escolher.mutate(apelido.trim());
          }}
        >
          <label htmlFor="jornada-amigo">{t.escolherAmigo}</label>
          <input
            id="jornada-amigo"
            value={apelido}
            placeholder={t.apelido}
            maxLength={40}
            onChange={(evento) => setApelido(evento.target.value)}
          />
          <button type="submit" className={styles.trocar} disabled={escolher.isPending}>
            {t.escolher}
          </button>
          {rival?.tipo === 'amigo' && (
            <button
              type="button"
              className={styles.trocar}
              disabled={escolher.isPending}
              onClick={() => escolher.mutate('')}
            >
              {t.voltarAoGrid}
            </button>
          )}
        </form>
        {rival && rival.anteriores.length > 0 && (
          <p className={styles.quem}>
            {t.anteriores}:{' '}
            {rival.anteriores
              .slice(0, 3)
              .map(
                (mes) =>
                  `${mes.temporada} ${mes.nome} ${mes.vitorias}×${mes.derrotas}${mes.premio ? ` (+${mes.premio})` : ''}`,
              )
              .join(' · ')}
          </p>
        )}
      </section>

      <section className={styles.secao} aria-labelledby="jornada-maestria">
        <h3 className={styles.titulo} id="jornada-maestria">
          {t.maestria}
        </h3>
        {maestria.length === 0 ? (
          <p className={styles.quem}>{t.semPecas}</p>
        ) : (
          <ul className={styles.maestria}>
            {maestria.map((peca) => {
              const barra = barraDaMaestria(peca.voltas);
              return (
                <li key={`${peca.categoria}:${peca.peca}`}>
                  <span className={styles.nome}>
                    {nomeDaPeca(peca.categoria as IdDaCategoria, peca.peca, idioma)}
                    <small>
                      {t.nivel(peca.nivel)} · {ATRIBUTOS[idioma]?.[peca.atributo] ?? peca.atributo}
                      {peca.pistas.length > 0 &&
                        ` · ${t.pistas(peca.pistas.slice(0, 3).map(nomeDaPista).join(', '))}`}
                    </small>
                  </span>
                  <span
                    className={styles.barra}
                    title={peca.faltam === null ? t.maximo : t.faltam(peca.faltam)}
                  >
                    <span
                      style={{
                        width: `${barra.doNivel ? (barra.noNivel / barra.doNivel) * 100 : 100}%`,
                      }}
                    />
                  </span>
                  <span className={styles.ganho}>
                    {peca.ganho > 0
                      ? t.ganho(
                          peca.ganho.toLocaleString(idioma === 'pt' ? 'pt-BR' : 'en', {
                            maximumFractionDigits: 3,
                          }),
                        )
                      : t.semGanho}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
        <p className={styles.quem}>{t.explicaMaestria}</p>
      </section>

      {erro && (
        <p className={styles.quem} role="alert">
          {mensagem(erro)}
        </p>
      )}
    </div>
  );
}
