import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { useTextos } from '../../shared/i18n/idioma';
import type { CarroNaVitrine, girarNaVitrine } from './fotografo';
import styles from './FotoDeEstudio.module.css';
import { preferePoucoMovimento } from './suporte';
import { useFotoDeVitrine } from './useFotoDeVitrine';

const TEXTOS = {
  pt: { girar: 'Girar em 3D' },
  en: { girar: 'Spin in 3D' },
};

type Giro = Awaited<ReturnType<typeof girarNaVitrine>>;

interface Props extends CarroNaVitrine {
  alt?: string;
}

/**
 * A foto do carro no estúdio. Com o mouse em cima (ou um toque) ele gira em 3D,
 * e arrastar vira o carro.
 */
export function FotoDeEstudio({ alt = '', ...carro }: Props) {
  const t = useTextos(TEXTOS);
  const quadro = useRef<HTMLDivElement>(null);
  const tela = useRef<HTMLCanvasElement>(null);
  const giro = useRef<Giro | null>(null);
  const toque = useRef<{ x: number; andou: number; ligou: boolean } | null>(null);
  const [ligado, setLigado] = useState(false);
  const [girando, setGirando] = useState(false);
  const { foto, pronta } = useFotoDeVitrine(quadro, carro);
  const { modelo, tinta, adesivos, kit, cor } = carro;

  useEffect(() => {
    const destino = tela.current;
    if (!ligado || !destino) return;
    let cancelado = false;
    void import('./fotografo')
      .then(({ girarNaVitrine }) =>
        girarNaVitrine({ modelo, tinta, adesivos, kit, cor }, destino, !preferePoucoMovimento()),
      )
      .then((novo) => {
        if (cancelado) return novo.parar();
        giro.current = novo;
        setGirando(true);
      })
      .catch(() => setLigado(false));
    return () => {
      cancelado = true;
      giro.current?.parar();
      giro.current = null;
      setGirando(false);
    };
  }, [ligado, modelo, tinta, adesivos, kit, cor]);

  // Um giro por vez: tocar fora ou rolar o cartão para longe desliga.
  useEffect(() => {
    const cartao = quadro.current;
    if (!ligado || !cartao) return;
    const fora = (evento: globalThis.PointerEvent) => {
      if (!cartao.contains(evento.target as Node)) setLigado(false);
    };
    document.addEventListener('pointerdown', fora);
    const vigia = new IntersectionObserver((entradas) => {
      if (entradas.every((entrada) => !entrada.isIntersecting)) setLigado(false);
    });
    vigia.observe(cartao);
    return () => {
      document.removeEventListener('pointerdown', fora);
      vigia.disconnect();
    };
  }, [ligado]);

  function apertar(evento: PointerEvent) {
    toque.current = { x: evento.clientX, andou: 0, ligou: !ligado };
    setLigado(true);
  }

  function arrastar(evento: PointerEvent) {
    const atual = toque.current;
    if (!atual) return;
    const passo = evento.clientX - atual.x;
    atual.x = evento.clientX;
    atual.andou += Math.abs(passo);
    giro.current?.virar(passo * 0.012);
  }

  function soltar(evento: PointerEvent) {
    // No toque, um segundo toque parado desliga. O mouse desliga ao sair.
    const atual = toque.current;
    if (evento.pointerType !== 'mouse' && atual && !atual.ligou && atual.andou < 8) {
      setLigado(false);
    }
    toque.current = null;
  }

  return (
    <div
      ref={quadro}
      className={styles.palco}
      style={{ '--equipe': cor } as CSSProperties}
      data-pronta={pronta}
      data-girando={girando}
      onPointerEnter={(evento) => evento.pointerType === 'mouse' && setLigado(true)}
      onPointerLeave={(evento) => {
        toque.current = null;
        if (evento.pointerType === 'mouse') setLigado(false);
      }}
      onPointerDown={apertar}
      onPointerUp={soltar}
      onPointerCancel={() => {
        // O dedo virou rolagem da página: não era para girar.
        if (toque.current?.ligou) setLigado(false);
        toque.current = null;
      }}
      onPointerMove={arrastar}
    >
      <img src={foto} alt={alt} decoding="async" draggable={false} />
      <canvas ref={tela} aria-hidden="true" />
      <span className={styles.dica} aria-hidden="true">
        ⟳ {t.girar}
      </span>
    </div>
  );
}
