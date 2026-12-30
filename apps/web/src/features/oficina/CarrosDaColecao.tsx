import {
  avisoDoCarro,
  bausComSorteExtra,
  CARRO_DO_SENNA,
  type CarroDoJogo,
  carrosDaColecao,
  carrosQueFaltam,
  type CarteiraDTO,
  CHANCES_DOS_CARROS,
  COSMETICO_DO_SENNA,
  faltaParaAGarantia,
  GARANTIA_DOS_BAUS,
  montarDaColecao,
  nomeDaCategoria,
  nomeDoCarro,
  oficinaDe,
  rankDosPontos,
  situacaoDoCarro,
  SORTE_EXTRA,
  temCosmetico,
} from '@drs/contracts';
import { type CSSProperties, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useIdioma, useLocale, useTextos } from '../../shared/i18n/idioma';
import { useMensagemDaConta } from '../conta/mensagens';
import { useConfirmar } from '../../shared/ui/Confirmar';
import { enderecoDoLado } from '../garagem/arquivos';
import { modeloDoCarro } from '../garagem/modelos';
import type { useMeusCarros } from '../montagem/meus-carros';
import { CORES_DAS_RARIDADES, NOMES_DAS_RARIDADES } from './cartas';
import styles from './Oficina.module.css';

const TEXTOS = {
  pt: {
    liga: 'Carros da carreira',
    historicos: 'Carros históricos',
    tentativa: 'Cada baú é uma tentativa. Acertou, o carro é seu!',
    giros: 'Os giros também: quanto mais caro o giro, maior a chance.',
    chances: 'Chance de carro por tentativa',
    sorte: (n: number, vezes: number) =>
      n === 1
        ? `Seu projeto virou sorte: ${vezes}× mais chance de carro lendário no próximo baú!`
        : `Seus projetos viraram sorte: ${vezes}× mais chance de carro lendário nos próximos ${n} baús!`,
    garantido: (n: number) => (n <= 1 ? 'Garantido no próximo baú!' : `Garantido em até ${n} baús`),
    correr: 'Correr com ele',
    expor: 'Expor no perfil',
    exposto: '✓ No seu perfil',
    personalizar: 'Personalizar',
    naGaragem: (vaga: number) => `Na garagem · Vaga ${vaga}`,
    pergunta: (nome: string) => `Mostrar ${nome} no seu perfil?`,
    texto: (novo: string, antigo: string) =>
      `O seu perfil passa a mostrar ${novo} no lugar de ${antigo}. ${antigo} continua na garagem.`,
    sim: 'Mostrar no perfil',
    daLiga: (liga: string) => `Alcance o Rank ${liga} e ele é seu!`,
    cheia: 'Sua garagem está cheia.',
    liberar: 'Liberar uma vaga',
  },
  en: {
    liga: 'Career cars',
    historicos: 'Historic cars',
    tentativa: 'Every crate is a try. Hit it and the car is yours!',
    giros: 'So are spins: the pricier the spin, the better the odds.',
    chances: 'Car chance per try',
    sorte: (n: number, vezes: number) =>
      n === 1
        ? `Your blueprint became luck: ${vezes}× the chance of a legendary car in your next crate!`
        : `Your blueprints became luck: ${vezes}× the chance of a legendary car in your next ${n} crates!`,
    garantido: (n: number) =>
      n <= 1 ? 'Guaranteed in the next crate!' : `Guaranteed within ${n} crates`,
    correr: 'Race it',
    expor: 'Show on profile',
    exposto: '✓ On your profile',
    personalizar: 'Customize',
    naGaragem: (vaga: number) => `In the garage · Slot ${vaga}`,
    pergunta: (nome: string) => `Show ${nome} on your profile?`,
    texto: (novo: string, antigo: string) =>
      `Your profile will show ${novo} instead of ${antigo}. ${antigo} stays in the garage.`,
    sim: 'Show on profile',
    daLiga: (liga: string) => `Reach ${liga} Rank and it is yours!`,
    cheia: 'Your garage is full.',
    liberar: 'Free a slot',
  },
};

interface Props {
  /** liga: os que vêm ao subir de liga; historicos: os do Senna e de outras temporadas. */
  grupo: 'liga' | 'historicos';
  carteira: CarteiraDTO;
  meus: ReturnType<typeof useMeusCarros>;
}

/** Um grupo de carros da coleção: o que já é seu vai para o perfil, a pista ou o editor num toque. */
export function CarrosDaColecao({ grupo, carteira, meus }: Props) {
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();
  const locale = useLocale();
  const mensagem = useMensagemDaConta();
  const navegar = useNavigate();
  /** O motivo aparece no cartão do carro tocado: a lista é maior que a tela. */
  const [erro, setErro] = useState<{ carro: string; texto: string; cheia: boolean } | null>(null);
  const [indo, setIndo] = useState<string | null>(null);
  const [janela, confirmar] = useConfirmar();
  const { inventario, pontos, godMode } = carteira;
  const rank = godMode ? 'F1' : rankDosPontos(pontos);
  const comSorte = bausComSorteExtra(inventario.colecao);
  const naRoda = (['epica', 'lendaria', 'mitica'] as const).filter(
    (raridade) => carrosQueFaltam(inventario.colecao, raridade).length > 0,
  );
  // A primeira mítica garantida é a pintura do Senna; a segunda, o MP4/5.
  const ateOMitico =
    faltaParaAGarantia(oficinaDe(inventario)).mitica +
    (temCosmetico(inventario.colecao, COSMETICO_DO_SENNA) ? 0 : GARANTIA_DOS_BAUS.mitica);
  const historicos = grupo === 'historicos';
  const carros = carrosDaColecao().filter(({ origem }) => (origem === 'bau') === historicos);
  if (carros.length === 0) return null;

  async function usar(carro: CarroDoJogo, fazer: () => Promise<unknown>) {
    setErro(null);
    const guardado = meus.vagas.some((item) => item?.carro === carro.id);
    if (!guardado && !meus.vagas.includes(null)) {
      setErro({ carro: carro.id, texto: t.cheia, cheia: true });
      return;
    }
    setIndo(carro.id);
    try {
      await fazer();
    } catch (falha) {
      setErro({ carro: carro.id, texto: mensagem(falha), cheia: false });
    } finally {
      setIndo(null);
    }
  }

  // Quem já mostra um carro no perfil decide antes de trocar, como na garagem.
  async function expor(carro: CarroDoJogo) {
    const atual = meus.exposto === null ? null : meus.vagas[meus.exposto];
    if (atual) {
      const nome = nomeDoCarro(carro, idioma);
      const sim = await confirmar({
        titulo: t.pergunta(nome),
        texto: <p>{t.texto(nome, atual.nome)}</p>,
        confirmar: t.sim,
      });
      if (!sim) return;
    }
    await usar(carro, () => meus.exporDaColecao(montarDaColecao(carro)));
  }

  const correr = (carro: CarroDoJogo) =>
    usar(carro, async () => {
      const vaga = await meus.correrCom(montarDaColecao(carro), carro.categoria);
      if (vaga !== -1) await navegar(`/corrida?vaga=${vaga}`);
    });

  const personalizar = (carro: CarroDoJogo) =>
    usar(carro, async () => {
      const vaga = await meus.guardarDaColecao(montarDaColecao(carro));
      if (vaga !== -1) await navegar(`/personalizar?vaga=${vaga + 1}`);
    });

  return (
    <section aria-labelledby="carros-da-colecao">
      <h2 id="carros-da-colecao">{t[grupo]}</h2>
      {historicos && naRoda.length > 0 && (
        <div className={styles.sorteio}>
          <p>
            <b>{t.tentativa}</b> {t.giros}
          </p>
          <ul aria-label={t.chances}>
            {naRoda.map((raridade) => (
              <li key={raridade} style={{ '--r': CORES_DAS_RARIDADES[raridade] } as CSSProperties}>
                {NOMES_DAS_RARIDADES[idioma][raridade]}{' '}
                <b>
                  {CHANCES_DOS_CARROS[raridade].toLocaleString(locale, {
                    style: 'percent',
                    maximumFractionDigits: 3,
                  })}
                </b>
              </li>
            ))}
          </ul>
          {comSorte > 0 && <p data-sorte>{t.sorte(comSorte, SORTE_EXTRA)}</p>}
        </div>
      )}
      <ul className={styles.carros}>
        {carros.map((carro) => {
          const situacao = situacaoDoCarro(carro, { posse: inventario, rank }, 'treino');
          const tem = situacao.podeCorrer || situacao.motivo !== 'nao-tem';
          const exposto = meus.exposto !== null && meus.vagas[meus.exposto]?.carro === carro.id;
          const vaga = meus.vagas.findIndex((item) => item?.carro === carro.id);
          const nome = nomeDoCarro(carro, idioma);
          return (
            <li
              key={carro.id}
              id={carro.id}
              data-tem={tem || undefined}
              style={{ '--r': CORES_DAS_RARIDADES[carro.raridade] } as CSSProperties}
            >
              <img
                src={enderecoDoLado(modeloDoCarro({ equipe: carro.regra, veiculo: carro.veiculo }))}
                alt=""
                width={1200}
                height={360}
                loading="lazy"
                decoding="async"
              />
              <strong>{nome}</strong>
              <small>
                {nomeDaCategoria(carro.categoria, idioma)} ·{' '}
                {NOMES_DAS_RARIDADES[idioma][carro.raridade]}
              </small>
              {tem ? (
                <>
                  <p>{avisoDoCarro(situacao, idioma)}</p>
                  {vaga !== -1 && (
                    <Link to={`/garagem#vaga-${vaga + 1}`} className={styles.naGaragem}>
                      {t.naGaragem(vaga + 1)}
                    </Link>
                  )}
                  {situacao.podeCorrer && (
                    <button
                      type="button"
                      className={styles.vermelho}
                      disabled={indo !== null || meus.carregando}
                      aria-label={`${t.correr}: ${nome}`}
                      onClick={() => void correr(carro)}
                    >
                      {t.correr}
                    </button>
                  )}
                  <button
                    type="button"
                    className={situacao.podeCorrer ? styles.discreto : styles.vermelho}
                    disabled={indo !== null || meus.carregando}
                    aria-label={`${t.personalizar}: ${nome}`}
                    onClick={() => void personalizar(carro)}
                  >
                    {t.personalizar}
                  </button>
                  {exposto ? (
                    <em>{t.exposto}</em>
                  ) : (
                    <button
                      type="button"
                      className={styles.discreto}
                      disabled={indo !== null || meus.carregando}
                      aria-label={`${t.expor}: ${nome}`}
                      onClick={() => void expor(carro)}
                    >
                      {t.expor}
                    </button>
                  )}
                  {erro?.carro === carro.id && (
                    <p className={styles.erro} role="alert">
                      {erro.texto}{' '}
                      {erro.cheia && <Link to="/garagem#minha-garagem">{t.liberar}</Link>}
                    </p>
                  )}
                </>
              ) : (
                <p>
                  {carro.origem === 'liga'
                    ? t.daLiga(nomeDaCategoria(carro.categoria, idioma))
                    : carro.id === CARRO_DO_SENNA
                      ? t.garantido(ateOMitico)
                      : avisoDoCarro(situacao, idioma)}
                </p>
              )}
            </li>
          );
        })}
      </ul>
      {janela}
    </section>
  );
}
