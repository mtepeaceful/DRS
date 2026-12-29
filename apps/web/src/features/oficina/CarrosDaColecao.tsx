import {
  avisoDoCarro,
  type CarroDoJogo,
  carrosDaColecao,
  type CarteiraDTO,
  idDoProjeto,
  lendarioDaVez,
  montarDaColecao,
  nomeDaCategoria,
  nomeDoCarro,
  rankDosPontos,
  situacaoDoCarro,
} from '@drs/contracts';
import { type CSSProperties, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useIdioma, useTextos } from '../../shared/i18n/idioma';
import { useMensagemDaConta } from '../conta/mensagens';
import { enderecoDoLado } from '../garagem/arquivos';
import { modeloDoCarro } from '../garagem/modelos';
import type { useMeusCarros } from '../montagem/meus-carros';
import { CORES_DAS_RARIDADES, NOMES_DAS_RARIDADES } from './cartas';
import styles from './Oficina.module.css';

const TEXTOS = {
  pt: {
    titulo: 'Carros',
    projetos: (tem: number, de: number) => `${tem} de ${de} projetos`,
    projeto: 'Os projetos saem nos baús',
    correr: 'Correr com ele',
    expor: 'Expor no perfil',
    exposto: '✓ No seu perfil',
    personalizar: 'Personalizar',
    daLiga: (liga: string) => `Alcance o Rank ${liga} e ele é seu!`,
    cheia: 'Sua garagem está cheia. Libere uma vaga para usar este carro.',
  },
  en: {
    titulo: 'Cars',
    projetos: (tem: number, de: number) => `${tem} of ${de} blueprints`,
    projeto: 'Blueprints come from crates',
    correr: 'Race it',
    expor: 'Show on profile',
    exposto: '✓ On your profile',
    personalizar: 'Customize',
    daLiga: (liga: string) => `Reach ${liga} Rank and it is yours!`,
    cheia: 'Your garage is full. Free a slot to use this car.',
  },
};

interface Props {
  carteira: CarteiraDTO;
  meus: ReturnType<typeof useMeusCarros>;
}

/** Os carros da liga, do Senna e de outras temporadas: o que já é seu vai para o perfil num toque. */
export function CarrosDaColecao({ carteira, meus }: Props) {
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();
  const mensagem = useMensagemDaConta();
  const navegar = useNavigate();
  const [erro, setErro] = useState<string | null>(null);
  const [indo, setIndo] = useState<string | null>(null);
  const { inventario, pontos, godMode } = carteira;
  const rank = godMode ? 'F1' : rankDosPontos(pontos);
  const daVez = lendarioDaVez(inventario.colecao);
  const carros = carrosDaColecao();
  if (carros.length === 0) return null;

  async function usar(carro: CarroDoJogo, fazer: () => Promise<unknown>) {
    setErro(null);
    const guardado = meus.vagas.some((item) => item?.carro === carro.id);
    if (!guardado && !meus.vagas.includes(null)) {
      setErro(t.cheia);
      return;
    }
    setIndo(carro.id);
    try {
      await fazer();
    } catch (falha) {
      setErro(mensagem(falha));
    } finally {
      setIndo(null);
    }
  }

  const expor = (carro: CarroDoJogo) =>
    usar(carro, () => meus.exporDaColecao(montarDaColecao(carro)));

  const correr = (carro: CarroDoJogo) =>
    usar(carro, async () => {
      const vaga = await meus.correrCom(montarDaColecao(carro), carro.categoria);
      if (vaga !== -1) await navegar(`/corrida?vaga=${vaga}`);
    });

  return (
    <section aria-labelledby="carros-da-colecao">
      <h2 id="carros-da-colecao">{t.titulo}</h2>
      {erro && (
        <p className={styles.erro} role="alert">
          {erro}
        </p>
      )}
      <ul className={styles.carros}>
        {carros.map((carro) => {
          const situacao = situacaoDoCarro(carro, { posse: inventario, rank }, 'treino');
          const tem = situacao.podeCorrer || situacao.motivo !== 'nao-tem';
          const exposto = meus.exposto !== null && meus.vagas[meus.exposto]?.carro === carro.id;
          const nome = nomeDoCarro(carro, idioma);
          const projetos = inventario.colecao?.[idDoProjeto(carro)] ?? 0;
          return (
            <li
              key={carro.id}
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
                  {exposto ? (
                    <>
                      <em>{t.exposto}</em>
                      <Link to="/personalizar" className={styles.discreto}>
                        {t.personalizar}
                      </Link>
                    </>
                  ) : (
                    <button
                      type="button"
                      className={situacao.podeCorrer ? styles.discreto : styles.vermelho}
                      disabled={indo !== null || meus.carregando}
                      aria-label={`${t.expor}: ${nome}`}
                      onClick={() => void expor(carro)}
                    >
                      {t.expor}
                    </button>
                  )}
                </>
              ) : carro.id === daVez?.id && carro.projetos ? (
                <>
                  <progress max={carro.projetos} value={projetos} aria-label={nome} />
                  <p>
                    <b>{t.projetos(projetos, carro.projetos)}</b> · {t.projeto}
                  </p>
                </>
              ) : (
                <p>
                  {carro.origem === 'liga'
                    ? t.daLiga(nomeDaCategoria(carro.categoria, idioma))
                    : avisoDoCarro(situacao, idioma)}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
