import { type CarteiraDTO, oficinaDe } from '@drs/contracts';
import type { ReactNode } from 'react';
import { NavLink } from 'react-router';
import { useLocale, useTextos } from '../../shared/i18n/idioma';
import { useCarteira } from '../montagem/loja';
import { BotaoDoSom } from '../premios/BotaoDoSom';
import styles from './AreasDoJogo.module.css';
import oficina from './Oficina.module.css';
import { useProntos } from './useProntos';

const TEXTOS = {
  pt: {
    areas: 'Áreas do jogo',
    garagem: 'Garagem',
    baus: 'Baús',
    pecas: 'Peças',
    piloto: 'Piloto',
    colecao: 'Coleção',
    prontos: (n: number) => (n === 1 ? '1 prêmio pronto' : `${n} prêmios prontos`),
    creditos: 'Créditos',
    fragmentos: 'Fragmentos: completam as cartas que faltam',
  },
  en: {
    areas: 'Game areas',
    garagem: 'Garage',
    baus: 'Crates',
    pecas: 'Parts',
    piloto: 'Driver',
    colecao: 'Collection',
    prontos: (n: number) => (n === 1 ? '1 prize ready' : `${n} prizes ready`),
    creditos: 'Credits',
    fragmentos: 'Shards: they fill in for missing cards',
  },
};

const AREAS = [
  ['garagem', '/garagem'],
  ['pecas', '/oficina'],
  ['baus', '/baus'],
  ['piloto', '/meu-piloto'],
  ['colecao', '/colecao'],
] as const;

/** As áreas do jogo lado a lado, com o saldo: cada assunto tem a sua tela. */
export function AreasDoJogo({ children }: { children?: ReactNode }) {
  const t = useTextos(TEXTOS);
  const carteira = useCarteira();
  const prontos = useProntos();

  return (
    <div className={styles.faixa}>
      <nav aria-label={t.areas}>
        {AREAS.map(([id, para]) => (
          <NavLink key={id} to={para}>
            {t[id]}
            {id === 'baus' && prontos > 0 && <b aria-label={t.prontos(prontos)}>{prontos}</b>}
          </NavLink>
        ))}
      </nav>
      {carteira && <Saldo carteira={carteira}>{children}</Saldo>}
    </div>
  );
}

function Saldo({ carteira, children }: { carteira: CarteiraDTO; children: ReactNode }) {
  const t = useTextos(TEXTOS);
  const locale = useLocale();

  return (
    <ul className={oficina.saldo}>
      <li title={t.creditos}>
        <i className={oficina.moeda} />
        {carteira.creditos.toLocaleString(locale)} CR
      </li>
      <li title={t.fragmentos}>
        <i className={oficina.cristal} />
        {oficinaDe(carteira.inventario).fragmentos.toLocaleString(locale)}
        <span className={oficina.escondido}>{t.fragmentos}</span>
      </li>
      {children}
      <li className={styles.som}>
        <BotaoDoSom />
      </li>
    </ul>
  );
}
