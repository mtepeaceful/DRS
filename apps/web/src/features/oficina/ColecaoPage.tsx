import { CARROS } from '@drs/contracts';
import { type CSSProperties, useEffect } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { useTextos } from '../../shared/i18n/idioma';
import { setasNasAbas } from '../../shared/lib/setasNasAbas';
import { useUsuario } from '../conta/api';
import { useCarteira } from '../montagem/loja';
import { useMeusCarros } from '../montagem/meus-carros';
import areas from './Areas.module.css';
import { AreasDoJogo } from './AreasDoJogo';
import { ConviteDosBaus } from './AtalhoDosBaus';
import { CarrosDaColecao } from './CarrosDaColecao';
import { FUNDO_DA_GARAGEM } from './cartas';
import styles from './Oficina.module.css';
import { VisuaisDaColecao } from './VisuaisDaColecao';

const TEXTOS = {
  pt: {
    titulo: 'Coleção',
    subtitulo: 'O que você já ganhou e o que falta.',
    grupos: 'Grupos da coleção',
    historicos: 'Históricos',
    carros: 'Carreira',
    visuais: 'Pinturas e adesivos',
  },
  en: {
    titulo: 'Collection',
    subtitulo: 'What you have won and what is left.',
    grupos: 'Collection groups',
    historicos: 'Historic',
    carros: 'Career',
    visuais: 'Liveries and stickers',
  },
};

const ABAS = ['historicos', 'carros', 'visuais'] as const;

/** A coleção: os carros históricos, os da carreira e o que muda só o visual, cada um na sua aba. */
export function ColecaoPage() {
  const t = useTextos(TEXTOS);
  const usuario = useUsuario();
  const carteira = useCarteira();
  const meus = useMeusCarros();
  const [parametros] = useSearchParams();
  const { hash } = useLocation();
  const navegar = useNavigate();
  const carro = hash.slice(1);
  const doCarro = CARROS.find(({ id }) => id === carro);
  const aba =
    ABAS.find((id) => id === parametros.get('aba')) ??
    (doCarro && doCarro.origem !== 'bau' ? 'carros' : 'historicos');

  // Quem vem do baú ou do perfil já para no carro.
  const pronto = carteira !== null;
  useEffect(() => {
    if (!pronto || !carro) return;
    const cartao = document.getElementById(carro);
    cartao?.scrollIntoView?.({ block: 'center' });
    cartao?.querySelector<HTMLElement>('button')?.focus({ preventScroll: true });
  }, [pronto, carro]);

  return (
    <div
      className={`${styles.pagina} ${areas.pagina}`}
      style={{ '--fundo-da-garagem': `url(${FUNDO_DA_GARAGEM})` } as CSSProperties}
    >
      <title>{`${t.titulo} · DRS`}</title>
      <AreasDoJogo />
      <div className={areas.tela}>
        <header className={areas.cabecalho}>
          <h1>{t.titulo}</h1>
          <p>{t.subtitulo}</p>
        </header>
        {!usuario.data && !usuario.isPending && <ConviteDosBaus voltar="/colecao" />}
        {carteira && (
          <>
            <div
              className={styles.abas}
              role="tablist"
              aria-label={t.grupos}
              onKeyDown={setasNasAbas}
            >
              {ABAS.map((id) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  id={`aba-${id}`}
                  aria-selected={aba === id}
                  aria-controls="painel-da-colecao"
                  tabIndex={aba === id ? 0 : -1}
                  onClick={() => void navegar(`?aba=${id}`, { replace: true })}
                >
                  {t[id]}
                </button>
              ))}
            </div>
            <div
              id="painel-da-colecao"
              className={styles.colecao}
              role="tabpanel"
              aria-labelledby={`aba-${aba}`}
            >
              {aba === 'visuais' ? (
                <VisuaisDaColecao carteira={carteira} />
              ) : (
                <CarrosDaColecao
                  grupo={aba === 'historicos' ? 'historicos' : 'liga'}
                  carteira={carteira}
                  meus={meus}
                />
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
