import { useEffect, useRef, useState } from 'react';
import { useTextos } from '../../shared/i18n/idioma';
import { preferePoucoMovimento, quandoO3dPuderComecar, temWebgl } from '../garagem/suporte';
import type { CenaDoCapacete } from './capacete';
import styles from './SennaPage.module.css';

const TEXTOS = {
  pt: { rotulo: 'Capacete em 3D nas cores do Brasil. Arraste para girar.' },
  en: { rotulo: 'A 3D helmet in the colours of Brazil. Drag to rotate.' },
};

export function CapaceteDoSenna() {
  const recipiente = useRef<HTMLDivElement>(null);
  const t = useTextos(TEXTOS);
  const [semWebgl] = useState(() => !temWebgl());

  useEffect(() => {
    if (semWebgl) return;
    let cancelado = false;
    let cena: CenaDoCapacete | null = null;
    void quandoO3dPuderComecar()
      .then(() => import('./capacete'))
      .then(({ montarCapacete }) => {
        if (cancelado || !recipiente.current) return;
        cena = montarCapacete(recipiente.current, { girar: !preferePoucoMovimento() });
      });
    return () => {
      cancelado = true;
      cena?.destruir();
    };
  }, [semWebgl]);

  return (
    <div
      ref={recipiente}
      className={styles.capacete}
      role="img"
      aria-label={t.rotulo}
      data-sem-webgl={semWebgl || undefined}
    />
  );
}
