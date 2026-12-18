import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useTextos } from '../i18n/idioma';
import { anosQueFaria, dataDoSenna, liberarTributo } from '../lib/senna';
import styles from './SegredosDoSenna.module.css';

const TEXTOS = {
  pt: {
    digitou: 'Modo Senna ligado. A pintura secreta "Tributo" apareceu na garagem da McLaren.',
    titulos: 'Três cliques, três títulos: 1988, 1990 e 1991.',
    aniversario: (anos: number) => `Hoje o Ayrton Senna faria ${anos} anos.`,
    saudade: '1º de maio. Saudade do Ayrton Senna (1960–1994).',
    pagina: 'Conheça a história →',
    garagem: 'Ver a pintura →',
    fechar: 'Fechar',
  },
  en: {
    digitou: 'Senna mode on. The secret "Tribute" livery is now in the McLaren garage.',
    titulos: 'Three clicks, three titles: 1988, 1990 and 1991.',
    aniversario: (anos: number) => `Ayrton Senna would have turned ${anos} today.`,
    saudade: 'May 1st. Remembering Ayrton Senna (1960–1994).',
    pagina: 'Read his story →',
    garagem: 'See the livery →',
    fechar: 'Close',
  },
};

type Aviso = { texto: string; link: { para: string; texto: string } } | null;

const DATA_VISTA = 'drs:senna-visto';
const PALAVRA = 'senna';

/**
 * Os easter eggs do Ayrton Senna: digitar "senna" em qualquer lugar, três
 * cliques rápidos no logo e as datas 21/3 e 1/5. Cada um mostra um aviso
 * pequeno e acende a linha do topo nas cores do capacete por uns segundos.
 */
export function useSegredosDoSenna() {
  const t = useTextos(TEXTOS);
  const [aviso, setAviso] = useState<Aviso>(null);
  const cliques = useRef<number[]>([]);

  const mostrar = useCallback((novo: Aviso) => {
    setAviso(novo);
    document.body.dataset.senna = '1';
    window.setTimeout(() => delete document.body.dataset.senna, 6000);
  }, []);

  // "senna" digitado em qualquer lugar (também dentro da busca).
  useEffect(() => {
    let digitado = '';
    const aoTeclar = (evento: KeyboardEvent) => {
      if (evento.key.length !== 1) return;
      digitado = (digitado + evento.key.toLowerCase()).slice(-PALAVRA.length);
      if (digitado === PALAVRA) {
        digitado = '';
        liberarTributo();
        mostrar({
          texto: t.digitou,
          link: { para: '/garagem?pintura=senna', texto: t.garagem },
        });
      }
    };
    window.addEventListener('keydown', aoTeclar);
    return () => window.removeEventListener('keydown', aoTeclar);
  }, [mostrar, t]);

  // As datas: uma vez por dia, no horário de Brasília.
  useEffect(() => {
    const agora = new Date();
    const data = dataDoSenna(agora);
    if (!data) return;
    const hoje = agora.toISOString().slice(0, 10);
    try {
      if (localStorage.getItem(DATA_VISTA) === hoje) return;
    } catch {
      // Sem armazenamento: mostra a cada visita.
    }
    // Um instante depois de abrir, para não brigar com o carregamento da página.
    const espera = window.setTimeout(() => {
      try {
        localStorage.setItem(DATA_VISTA, hoje);
      } catch {
        // Idem.
      }
      mostrar({
        texto: data === 'aniversario' ? t.aniversario(anosQueFaria(agora)) : t.saudade,
        link: { para: '/senna', texto: t.pagina },
      });
    }, 1200);
    return () => window.clearTimeout(espera);
  }, [mostrar, t]);

  /** Chame no clique do logo: o terceiro em 1,5 s mostra os títulos. */
  const cliqueNoLogo = useCallback(() => {
    const agora = Date.now();
    cliques.current = [...cliques.current.filter((quando) => agora - quando < 1500), agora];
    if (cliques.current.length >= 3) {
      cliques.current = [];
      liberarTributo();
      mostrar({ texto: t.titulos, link: { para: '/senna', texto: t.pagina } });
    }
  }, [mostrar, t]);

  const quadro = aviso && (
    <div className={styles.aviso} role="status">
      <span className={styles.capacete} aria-hidden="true" />
      <p>
        {aviso.texto}{' '}
        <Link to={aviso.link.para} onClick={() => setAviso(null)}>
          {aviso.link.texto}
        </Link>
      </p>
      <button type="button" aria-label={t.fechar} onClick={() => setAviso(null)}>
        ×
      </button>
    </div>
  );

  return { cliqueNoLogo, quadro };
}
