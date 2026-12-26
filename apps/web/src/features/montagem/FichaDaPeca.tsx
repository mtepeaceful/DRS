import { useRef, useState } from 'react';
import {
  type AcertoDoCarro,
  type Atributo,
  type CarroDeProva,
  type CarroMontadoDTO,
  CIRCUITOS_DA_CORRIDA,
  efeitoProvado,
  fichaComInventario,
  type IdDaCategoria,
  type InventarioDTO,
  montagemPadrao,
  PISTA_DE_EXEMPLO,
  type ResultadoDoTeste,
  SEMENTES_DO_TESTE,
  TIPOS_DE_PISTA,
} from '@drs/contracts';
import { useLocale, useTextos } from '../../shared/i18n/idioma';
import botao from '../../shared/ui/botao.module.css';
import type { Montagem } from './catalogo';
import styles from './MontagemPage.module.css';

const NOME_DA_PISTA = Object.fromEntries(CIRCUITOS_DA_CORRIDA.map((c) => [c.id, c.nome]));

const TEXTOS = {
  pt: {
    provado: 'Na pista:',
    porVolta: 's/volta',
    quebra: (valor: string) => `quebra ${valor} pp`,
    titulo: 'Testar na pista',
    dica: (contra: string) =>
      `8 corridas curtas com o carro montado e ${contra}, mesmas condições. Leva menos de 1 segundo.`,
    contraGuardado: (vaga: number) => `o guardado na vaga ${vaga}`,
    contraPadrao: (equipe: string) => `o carro padrão da ${equipe}`,
    pista: 'Pista',
    testar: 'Testar',
    testando: (feitas: number, total: number) => `Testando… ${feitas} de ${total}`,
    novo: 'Montado',
    atual: (guardado: boolean): string => (guardado ? 'Guardado' : 'Padrão'),
    posicao: (valor: string) => `${valor}º em média`,
    abandonos: (quantos: number) =>
      quantos === 0 ? 'sem abandono' : quantos === 1 ? '1 abandono' : `${quantos} abandonos`,
    ritmo: (valor: string, mais: boolean) =>
      `${valor} s por volta ${mais ? 'mais rápido' : 'mais lento'}`,
    igual: 'Mesmo ritmo',
    mesmoCarro: 'O carro montado é igual ao de comparação: troque uma peça e teste de novo.',
    resumo: (pista: string) => `Resultado em ${pista}`,
    semMotor: 'Não deu para carregar o teste. Confira a internet e tente de novo.',
  },
  en: {
    provado: 'On track:',
    porVolta: 's/lap',
    quebra: (valor: string) => `failures ${valor} pp`,
    titulo: 'Test on track',
    dica: (contra: string) =>
      `8 short races with the car you built and ${contra}, same conditions. Takes under a second.`,
    contraGuardado: (vaga: number) => `the one saved in slot ${vaga}`,
    contraPadrao: (equipe: string) => `the standard ${equipe} car`,
    pista: 'Track',
    testar: 'Test',
    testando: (feitas: number, total: number) => `Testing… ${feitas} of ${total}`,
    novo: 'Built',
    atual: (guardado: boolean): string => (guardado ? 'Saved' : 'Standard'),
    posicao: (valor: string) => `P${valor} on average`,
    abandonos: (quantos: number) =>
      quantos === 0 ? 'no retirements' : quantos === 1 ? '1 retirement' : `${quantos} retirements`,
    ritmo: (valor: string, mais: boolean) => `${valor} s per lap ${mais ? 'faster' : 'slower'}`,
    igual: 'Same pace',
    mesmoCarro:
      'The car you built is the same as the one it is compared with: swap a part and test again.',
    resumo: (pista: string) => `Result at ${pista}`,
    semMotor: 'Could not load the test. Check your connection and try again.',
  },
};

function comSinal(valor: number, locale: string, casas = 2) {
  const texto = Math.abs(valor).toLocaleString(locale, {
    minimumFractionDigits: casas,
    maximumFractionDigits: casas,
  });
  return `${valor > 0 ? '+' : valor < 0 ? '−' : ''}${texto}`;
}

/** O efeito provado da peça no banco de provas: s/volta em 3 pistas e a quebra. */
export function ProvaDaPeca({ categoria, peca }: { categoria: IdDaCategoria; peca: string }) {
  const t = useTextos(TEXTOS);
  const locale = useLocale();
  const efeito = efeitoProvado(categoria, peca);
  if (!efeito) return null;

  return (
    <span className={styles.provaDaPeca}>
      <span className={styles.rotuloDaProva}>{t.provado}</span>
      {TIPOS_DE_PISTA.map((tipo) => {
        const valor = efeito[tipo];
        return (
          <span
            key={tipo}
            className={
              valor < 0 ? styles.efeitoBom : valor > 0 ? styles.efeitoRuim : styles.efeitoNeutro
            }
          >
            {NOME_DA_PISTA[PISTA_DE_EXEMPLO[tipo]]} {comSinal(valor, locale)} {t.porVolta}
          </span>
        );
      })}
      {Math.abs(efeito.quebra) >= 1 && (
        <span className={efeito.quebra > 0 ? styles.efeitoRuim : styles.efeitoBom}>
          {t.quebra(comSinal(efeito.quebra, locale, 1))}
        </span>
      )}
    </span>
  );
}

interface PropsDoTeste {
  equipe: { id: string; nome: string };
  montagem: Montagem;
  /** Os atributos do carro montado (com evoluções e ajustes). */
  atributos: Record<Atributo, number>;
  acerto: AcertoDoCarro | null;
  /** O carro guardado que está sendo editado (null = compara com o padrão da equipe). */
  guardado: { vaga: number; carro: CarroMontadoDTO } | null;
  inventario: InventarioDTO | null;
}

/** "Testar na pista": simulação rápida do carro montado contra o atual, numa pista. */
export function TestarNaPista({
  equipe,
  montagem,
  atributos,
  acerto,
  guardado,
  inventario,
}: PropsDoTeste) {
  const t = useTextos(TEXTOS);
  const locale = useLocale();
  const [circuito, setCircuito] = useState('monza');
  const [feitas, setFeitas] = useState<number | null>(null);
  const [teste, setTeste] = useState<{ chave: string; resultado: ResultadoDoTeste } | null>(null);
  const [semMotor, setSemMotor] = useState(false);
  const vez = useRef(0);

  // Mudou o carro ou a pista: o resultado antigo não vale mais.
  const chave = JSON.stringify([equipe.id, montagem, atributos, acerto, guardado?.vaga, circuito]);
  const resultado = teste?.chave === chave ? teste.resultado : null;

  function carroAtual(): CarroDeProva {
    const ficha = guardado ? fichaComInventario(guardado.carro, inventario) : null;
    if (guardado && ficha) {
      return {
        equipe: guardado.carro.base.equipe,
        montagem: ficha.montagem,
        atributos: ficha.atributos,
        acerto: guardado.carro.acerto,
      };
    }
    return { equipe: equipe.id, montagem: montagemPadrao() };
  }

  async function testar() {
    const minha = (vez.current += 1);
    const atual = carroAtual();
    const novo: CarroDeProva = {
      equipe: equipe.id,
      montagem,
      atributos,
      ...(acerto ? { acerto } : {}),
    };
    const rodadas = [];
    const desta = chave;
    setTeste(null);
    setSemMotor(false);
    setFeitas(0);
    const motor = await import('./teste-na-pista').catch(() => null);
    if (vez.current !== minha) return;
    if (!motor) {
      setFeitas(null);
      setSemMotor(true);
      return;
    }
    for (const semente of SEMENTES_DO_TESTE) {
      // Uma corrida de cada vez: a página continua respondendo.
      await new Promise((pronto) => setTimeout(pronto, 0));
      if (vez.current !== minha) return;
      rodadas.push(motor.rodadaDoTeste(atual, novo, circuito, semente));
      setFeitas(rodadas.length);
    }
    setFeitas(null);
    setTeste({ chave: desta, resultado: motor.resultadoDoTeste(circuito, rodadas) });
  }

  const atualAgora = carroAtual();
  const mesmoCarro =
    atualAgora.equipe === equipe.id &&
    JSON.stringify(atualAgora.montagem) === JSON.stringify(montagem) &&
    (!atualAgora.atributos || JSON.stringify(atualAgora.atributos) === JSON.stringify(atributos));
  const contra = guardado ? t.contraGuardado(guardado.vaga + 1) : t.contraPadrao(equipe.nome);
  const numero = (valor: number) =>
    valor.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });

  return (
    <section className={styles.testarNaPista} aria-labelledby="testar-na-pista">
      <h3 id="testar-na-pista" className={styles.legenda}>
        {t.titulo}
      </h3>
      <p className={styles.descricao}>{t.dica(contra)}</p>
      <div className={styles.linhaDoTeste}>
        <label className={styles.campoDaPista}>
          <span>{t.pista}</span>
          <select value={circuito} onChange={(evento) => setCircuito(evento.target.value)}>
            {CIRCUITOS_DA_CORRIDA.map((item) => (
              <option key={item.id} value={item.id}>
                {item.nome}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className={botao.primario}
          disabled={feitas !== null || mesmoCarro}
          onClick={() => void testar()}
        >
          {feitas !== null ? t.testando(feitas, SEMENTES_DO_TESTE.length) : t.testar}
        </button>
      </div>
      <div role="status" aria-live="polite">
        {mesmoCarro && <p className={styles.descricao}>{t.mesmoCarro}</p>}
        {semMotor && <p className={styles.descricao}>{t.semMotor}</p>}
        {resultado && !mesmoCarro && (
          <div className={styles.resultadoDoTeste}>
            <p className={styles.resumoDoTeste}>
              <strong>{t.resumo(NOME_DA_PISTA[resultado.circuito] ?? resultado.circuito)}: </strong>
              {resultado.diferenca === null || Math.abs(resultado.diferenca) < 0.005 ? (
                t.igual
              ) : (
                <span className={resultado.diferenca < 0 ? styles.ganho : styles.perda}>
                  {t.ritmo(
                    Math.abs(resultado.diferenca).toLocaleString(locale, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    }),
                    resultado.diferenca < 0,
                  )}
                </span>
              )}
            </p>
            <dl className={styles.ladosDoTeste}>
              <div>
                <dt>{t.novo}</dt>
                <dd>
                  {t.posicao(numero(resultado.novo.posicao))} ·{' '}
                  {t.abandonos(resultado.novo.abandonos)}
                </dd>
              </div>
              <div>
                <dt>{t.atual(Boolean(guardado))}</dt>
                <dd>
                  {t.posicao(numero(resultado.atual.posicao))} ·{' '}
                  {t.abandonos(resultado.atual.abandonos)}
                </dd>
              </div>
            </dl>
          </div>
        )}
      </div>
    </section>
  );
}
