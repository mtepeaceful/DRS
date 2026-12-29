import { useEffect, useRef, useState } from 'react';
import styles from './Personalizar.module.css';

/** Quanto esperar o fim do arrasto no seletor antes de repintar o carro (ms). */
const ESPERA = 120;

/** Bolinhas de cor e, no fim, a que abre todas as cores. */
export function Cores({
  rotulo,
  outra,
  cores,
  cor,
  aoEscolher,
}: {
  rotulo: string;
  /** O nome da bolinha que abre todas as cores. */
  outra: string;
  cores: readonly string[];
  cor: string | null;
  /** `arrastando`: a cor ainda está mudando no seletor. */
  aoEscolher: (cor: string, arrastando: boolean) => void;
}) {
  return (
    <div className={styles.cores} role="group" aria-label={rotulo}>
      <b>{rotulo}</b>
      {cores.map((opcao) => (
        <button
          key={opcao}
          type="button"
          className={styles.cor}
          style={{ background: opcao }}
          aria-label={opcao}
          aria-pressed={cor === opcao}
          onClick={() => aoEscolher(opcao, false)}
        />
      ))}
      <CorLivre
        rotulo={`${rotulo}: ${outra}`}
        cor={cor}
        arcoIris={cores.length > 0}
        ativa={cor !== null && !cores.includes(cor)}
        aoEscolher={(nova) => aoEscolher(nova, true)}
      />
    </div>
  );
}

function CorLivre({
  rotulo,
  cor,
  arcoIris,
  ativa,
  aoEscolher,
}: {
  rotulo: string;
  cor: string | null;
  arcoIris: boolean;
  ativa: boolean;
  aoEscolher: (cor: string) => void;
}) {
  const [rascunho, setRascunho] = useState<string | null>(null);
  const espera = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(espera.current), []);

  return (
    <label
      className={styles.cor}
      data-livre={arcoIris || undefined}
      data-ativa={ativa && arcoIris ? '' : undefined}
      style={arcoIris ? undefined : { background: cor ?? 'transparent' }}
      title={rotulo}
    >
      <input
        type="color"
        aria-label={rotulo}
        value={rascunho ?? cor ?? '#ffffff'}
        onChange={(evento) => {
          const nova = evento.target.value;
          setRascunho(nova);
          window.clearTimeout(espera.current);
          espera.current = window.setTimeout(() => {
            setRascunho(null);
            aoEscolher(nova);
          }, ESPERA);
        }}
      />
    </label>
  );
}
