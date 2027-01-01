import { CARROS } from '@drs/contracts';
import type { CSSProperties } from 'react';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router';
import { useTextos } from '../../shared/i18n/idioma';
import { useUsuario } from '../conta/api';
import { useCarteira } from '../montagem/loja';
import areas from './Areas.module.css';
import { AreasDoJogo } from './AreasDoJogo';
import { ConviteDosBaus } from './AtalhoDosBaus';
import { FUNDO_DA_GARAGEM } from './cartas';
import styles from './Oficina.module.css';
import { VisuaisDaColecao } from './VisuaisDaColecao';

const TEXTOS = {
  pt: {
    titulo: 'Coleção',
    subtitulo: 'Pinturas, capacetes e adesivos que você ganhou.',
    carros: 'Ver os carros na garagem',
  },
  en: {
    titulo: 'Collection',
    subtitulo: 'Liveries, helmets and stickers you won.',
    carros: 'See the cars in the garage',
  },
};

/** A coleção: o que muda só o visual. Os carros ficam todos na garagem. */
export function ColecaoPage() {
  const t = useTextos(TEXTOS);
  const usuario = useUsuario();
  const carteira = useCarteira();
  const [parametros] = useSearchParams();
  const { hash } = useLocation();

  // Os endereços antigos dos carros continuam abrindo, agora na garagem.
  const doCarro = CARROS.some(({ id }) => id === hash.slice(1));
  const aba = parametros.get('aba');
  if (doCarro || aba === 'historicos' || aba === 'carros') {
    return <Navigate to={`/garagem${doCarro ? hash : ''}`} replace />;
  }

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
          <Link to="/garagem">{t.carros} →</Link>
        </header>
        {!usuario.data && !usuario.isPending && <ConviteDosBaus voltar="/colecao" />}
        {carteira && (
          <div className={styles.colecao}>
            <VisuaisDaColecao carteira={carteira} />
          </div>
        )}
      </div>
    </div>
  );
}
