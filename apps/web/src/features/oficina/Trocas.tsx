import {
  APELIDO,
  CARTAS_POR_TROCA,
  type CarteiraDTO,
  type IdDaCategoria,
  pecasParaTrocar,
} from '@drs/contracts';
import { type FormEvent, useState } from 'react';
import { useIdioma, useTextos } from '../../shared/i18n/idioma';
import { useMensagemDaConta } from '../conta/mensagens';
import type { ModeloDaEquipe } from '../garagem/modelos';
import { useTrocas } from './api';
import { arteDaPeca, nomeDaCategoria, nomeDaPeca } from './cartas';
import oficina from './Oficina.module.css';
import styles from './Trocas.module.css';

const TEXTOS = {
  pt: {
    titulo: 'Trocar com um amigo',
    regra: `${CARTAS_POR_TROCA} cartas suas por ${CARTAS_POR_TROCA} dele.`,
    restam: (n: number) =>
      n === 0 ? 'Amanhã tem mais trocas.' : n === 1 ? 'Resta 1 hoje.' : `Restam ${n} hoje.`,
    apelido: 'Apelido do amigo',
    ver: 'Ver cartas',
    voceDa: 'Você dá',
    voceRecebe: 'Você recebe',
    semCartas: `Junte ${CARTAS_POR_TROCA} cartas de uma peça para trocar.`,
    amigoSemCartas: (amigo: string) => `@${amigo} ainda não tem cartas para trocar.`,
    convidar: 'Mandar convite',
    convites: 'Convites',
    vazio: 'Nenhum convite ainda.',
    dele: (amigo: string) => `@${amigo} quer trocar!`,
    esperando: (amigo: string) => `Esperando @${amigo}`,
    aceitar: 'Trocar',
    recusar: 'Não',
    cancelar: 'Cancelar',
    feita: 'Trocado!',
    enviado: 'Convite enviado!',
  },
  en: {
    titulo: 'Trade with a friend',
    regra: `${CARTAS_POR_TROCA} of your cards for ${CARTAS_POR_TROCA} of theirs.`,
    restam: (n: number) => (n === 0 ? 'More trades tomorrow.' : `${n} left today.`),
    apelido: 'Friend’s username',
    ver: 'See cards',
    voceDa: 'You give',
    voceRecebe: 'You get',
    semCartas: `Collect ${CARTAS_POR_TROCA} cards of a part to trade.`,
    amigoSemCartas: (amigo: string) => `@${amigo} has no cards to trade yet.`,
    convidar: 'Send invite',
    convites: 'Invites',
    vazio: 'No invites yet.',
    dele: (amigo: string) => `@${amigo} wants to trade!`,
    esperando: (amigo: string) => `Waiting for @${amigo}`,
    aceitar: 'Trade',
    recusar: 'No',
    cancelar: 'Cancel',
    feita: 'Traded!',
    enviado: 'Invite sent!',
  },
};

interface Props {
  carteira: CarteiraDTO;
  modelo: ModeloDaEquipe;
  aoComemorar: (texto: string) => void;
}

/** Trocar cartas com um amigo: escolher as duas peças, convidar e responder convites. */
export function Trocas({ carteira, modelo, aoComemorar }: Props) {
  const t = useTextos(TEXTOS);
  const mensagem = useMensagemDaConta();
  const { trocas, verAmigo, convidar, responder } = useTrocas();
  const [apelido, setApelido] = useState('');
  const [da, setDa] = useState<string | null>(null);
  const [quer, setQuer] = useState<string | null>(null);
  const minhas = pecasParaTrocar(carteira.inventario);
  const amigo = verAmigo.data;
  const ocupado = verAmigo.isPending || convidar.isPending || responder.isPending;
  const erro = verAmigo.error ?? convidar.error ?? responder.error;
  const restam = trocas?.restamHoje ?? 0;

  function procurar(evento: FormEvent) {
    evento.preventDefault();
    setQuer(null);
    convidar.reset();
    verAmigo.mutate(apelido.trim().replace(/^@/, ''));
  }

  function mandar() {
    if (!amigo || !da || !quer) return;
    convidar.mutate(
      { apelido: amigo.apelido, da, quer },
      {
        onSuccess: () => {
          setDa(null);
          setQuer(null);
          verAmigo.reset();
          aoComemorar(t.enviado);
        },
      },
    );
  }

  return (
    <div className={styles.trocas}>
      <section aria-label={t.titulo}>
        <h3>{t.titulo}</h3>
        <p>
          {t.regra} {trocas && t.restam(restam)}
        </p>
        {minhas.length === 0 ? (
          <p>{t.semCartas}</p>
        ) : (
          <form onSubmit={procurar}>
            <input
              value={apelido}
              onChange={(evento) => setApelido(evento.target.value)}
              aria-label={t.apelido}
              placeholder={t.apelido}
              maxLength={APELIDO.maximo + 1}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              required
            />
            <button type="submit" className={oficina.dourado} disabled={ocupado || restam === 0}>
              {t.ver}
            </button>
          </form>
        )}
        {erro && (
          <p className={oficina.erro} role="alert">
            {mensagem(erro)}
          </p>
        )}
        {amigo && amigo.pecas.length === 0 && <p>{t.amigoSemCartas(amigo.apelido)}</p>}
        {amigo && amigo.pecas.length > 0 && (
          <>
            <Escolha
              titulo={t.voceDa}
              pecas={minhas.filter((chave) => chave !== quer)}
              escolhida={da}
              modelo={modelo}
              aoEscolher={setDa}
            />
            <Escolha
              titulo={t.voceRecebe}
              pecas={amigo.pecas.filter((chave) => chave !== da)}
              escolhida={quer}
              modelo={modelo}
              aoEscolher={setQuer}
            />
            <button
              type="button"
              className={oficina.melhorar}
              disabled={ocupado || !da || !quer}
              onClick={mandar}
            >
              {t.convidar}
            </button>
          </>
        )}
      </section>
      <section aria-label={t.convites}>
        <h3>{t.convites}</h3>
        {trocas?.abertas.length === 0 && <p>{t.vazio}</p>}
        <ul className={styles.convites}>
          {trocas?.abertas.map((troca) => (
            <li key={troca.id} data-recebido={!troca.minha || undefined}>
              <strong>{troca.minha ? t.esperando(troca.amigo) : t.dele(troca.amigo)}</strong>
              <div>
                <PecaDaTroca chave={troca.da} modelo={modelo} rotulo={t.voceDa} />
                <span aria-hidden="true">⇄</span>
                <PecaDaTroca chave={troca.recebe} modelo={modelo} rotulo={t.voceRecebe} />
              </div>
              <p>
                {!troca.minha && (
                  <button
                    type="button"
                    className={oficina.vermelho}
                    disabled={ocupado || restam === 0}
                    onClick={() =>
                      responder.mutate(
                        { id: troca.id, aceitar: true },
                        { onSuccess: () => aoComemorar(t.feita) },
                      )
                    }
                  >
                    {t.aceitar}
                  </button>
                )}
                <button
                  type="button"
                  className={oficina.discreto}
                  disabled={ocupado}
                  onClick={() => responder.mutate({ id: troca.id, aceitar: false })}
                >
                  {troca.minha ? t.cancelar : t.recusar}
                </button>
              </p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function useNomes(chave: string) {
  const idioma = useIdioma();
  const [categoria = '', peca = ''] = chave.split(':');
  return {
    categoria,
    nome: nomeDaPeca(categoria as IdDaCategoria, peca, idioma),
    onde: nomeDaCategoria(categoria as IdDaCategoria, idioma),
  };
}

function PecaDaTroca({
  chave,
  modelo,
  rotulo,
}: {
  chave: string;
  modelo: ModeloDaEquipe;
  rotulo?: string;
}) {
  const { categoria, nome, onde } = useNomes(chave);

  return (
    <span className={styles.peca}>
      <img src={arteDaPeca(modelo, categoria as IdDaCategoria)} alt="" width={420} height={263} />
      <span>
        {rotulo && <em>{rotulo}</em>}
        <strong>{nome}</strong>
        <small>{onde}</small>
      </span>
    </span>
  );
}

function Escolha({
  titulo,
  pecas,
  escolhida,
  modelo,
  aoEscolher,
}: {
  titulo: string;
  pecas: readonly string[];
  escolhida: string | null;
  modelo: ModeloDaEquipe;
  aoEscolher: (chave: string) => void;
}) {
  return (
    <div className={styles.escolha} role="group" aria-label={titulo}>
      <h4>{titulo}</h4>
      <div>
        {pecas.map((chave) => (
          <button
            key={chave}
            type="button"
            aria-pressed={chave === escolhida}
            onClick={() => aoEscolher(chave)}
          >
            <PecaDaTroca chave={chave} modelo={modelo} />
          </button>
        ))}
      </div>
    </div>
  );
}
