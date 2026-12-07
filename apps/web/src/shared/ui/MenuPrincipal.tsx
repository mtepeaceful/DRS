import { useEffect, useId, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router';
import { useTextos } from '../i18n/idioma';
import { Icone } from './Icone';
import { ondeEsta, useGrupos, type GrupoDoMenu } from './navegacao';
import styles from './MenuPrincipal.module.css';

const TEXTOS = {
  pt: { principal: 'Principal', inicio: 'Início' },
  en: { principal: 'Main', inicio: 'Home' },
};

export function LinkDoMenu({
  para,
  nome,
  descricao,
  icone,
}: Pick<GrupoDoMenu['paginas'][number], 'para' | 'nome' | 'descricao' | 'icone'>) {
  return (
    <NavLink to={para} end className={() => styles.item}>
      <span className={styles.icone}>
        <Icone nome={icone} />
      </span>
      <span className={styles.textos}>
        <span className={styles.nome}>{nome}</span>
        <span className={styles.descricao}>{descricao}</span>
      </span>
    </NavLink>
  );
}

function Grupo({
  grupo,
  aberto,
  ativo,
  alternar,
}: {
  grupo: GrupoDoMenu;
  aberto: boolean;
  ativo: boolean;
  alternar: () => void;
}) {
  const painel = useId();

  return (
    <div className={styles.grupo}>
      <button
        type="button"
        className={styles.gatilho}
        data-ativo={ativo || undefined}
        aria-expanded={aberto}
        aria-controls={painel}
        onClick={alternar}
      >
        {grupo.nome}
        <svg className={styles.seta} viewBox="0 0 12 12" aria-hidden="true">
          <path d="M3 4.5l3 3 3-3" />
        </svg>
      </button>
      <div id={painel} className={styles.painel} hidden={!aberto}>
        <p className={styles.resumo}>{grupo.resumo}</p>
        <ul className={styles.lista}>
          {grupo.paginas.map((pagina) => (
            <li key={pagina.para}>
              <LinkDoMenu {...pagina} />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** O menu do topo: Início e os três grupos, cada um com as suas páginas. */
export function MenuPrincipal() {
  const { pathname } = useLocation();
  const grupos = useGrupos();
  const t = useTextos(TEXTOS);
  const [aberto, setAberto] = useState<{ id: string; em: string } | null>(null);
  const raiz = useRef<HTMLDivElement>(null);
  const atual = ondeEsta(grupos, pathname)?.grupo.id;
  const abertoAqui = aberto?.em === pathname ? aberto.id : null;

  useEffect(() => {
    if (!abertoAqui) return;

    const fechar = (evento: Event) => {
      if (evento instanceof KeyboardEvent && evento.key !== 'Escape') return;
      if (evento.type === 'pointerdown' && raiz.current?.contains(evento.target as Node)) return;
      setAberto(null);
    };
    window.addEventListener('keydown', fechar);
    window.addEventListener('pointerdown', fechar);

    return () => {
      window.removeEventListener('keydown', fechar);
      window.removeEventListener('pointerdown', fechar);
    };
  }, [abertoAqui]);

  return (
    <div ref={raiz} className={styles.menu} role="navigation" aria-label={t.principal}>
      <NavLink to="/" end className={() => styles.inicio}>
        {t.inicio}
      </NavLink>
      {grupos.map((grupo) => (
        <Grupo
          key={grupo.id}
          grupo={grupo}
          aberto={abertoAqui === grupo.id}
          ativo={atual === grupo.id}
          alternar={() =>
            setAberto(abertoAqui === grupo.id ? null : { id: grupo.id, em: pathname })
          }
        />
      ))}
    </div>
  );
}
