import type { CarteiraDTO } from '@drs/contracts';
import { useCallback, useRef, useState } from 'react';
import { useLocale, useTextos } from '../../shared/i18n/idioma';
import { useConfirmar } from '../../shared/ui/Confirmar';
import { formatarCreditos } from '../montagem/loja';
import styles from './Oficina.module.css';

const TEXTOS = {
  pt: {
    gastar: (preco: string) => `Gastar ${preco}?`,
    sobram: (saldo: string) => `Você fica com ${saldo}.`,
    confirmar: (preco: string) => `Gastar ${preco}`,
  },
  en: {
    gastar: (preco: string) => `Spend ${preco}?`,
    sobram: (saldo: string) => `You will have ${saldo} left.`,
    confirmar: (preco: string) => `Spend ${preco}`,
  },
};

/** Um viva rápido no meio da tela ("+2 Velocidade", "Peça nova!"). */
export function useFesta() {
  const contador = useRef(0);
  const [festa, setFesta] = useState<{ id: number; texto: string } | null>(null);
  const comemorar = useCallback((texto: string) => {
    contador.current += 1;
    setFesta({ id: contador.current, texto });
  }, []);

  return [
    festa && (
      <p key={festa.id} className={styles.festa} role="status">
        {festa.texto}
      </p>
    ),
    comemorar,
  ] as const;
}

/** A partir deste preço, a tela pergunta antes de gastar. */
const GASTO_ALTO = 500;

/** Gasto alto pergunta antes: não tem como desfazer. */
export function useConfirmarGasto(carteira: CarteiraDTO | null) {
  const t = useTextos(TEXTOS);
  const locale = useLocale();
  const [janela, confirmar] = useConfirmar();

  async function podeGastar(preco: number) {
    if (preco < GASTO_ALTO || carteira?.godMode) return true;
    const valor = formatarCreditos(preco, locale);
    return confirmar({
      titulo: t.gastar(valor),
      texto: <p>{t.sobram(formatarCreditos((carteira?.creditos ?? 0) - preco, locale))}</p>,
      confirmar: t.confirmar(valor),
    });
  }

  return [janela, podeGastar] as const;
}
