import { useTextos } from '../../shared/i18n/idioma';
import { useGodMode } from '../conta/api';
import { useMensagemDaConta } from '../conta/mensagens';
import { useOficina } from './api';
import { Bau } from './Bau';
import styles from './Oficina.module.css';

const TEXTOS = {
  pt: {
    godMode: 'God mode',
    ligar: 'Ligar',
    desligado: 'Libera tudo e deixa os giros grátis',
    pedir: '+13 baús',
    tudo: 'Tudo liberado: giros grátis e baús à vontade',
  },
  en: {
    godMode: 'God mode',
    ligar: 'Turn on',
    desligado: 'Unlocks everything and makes spins free',
    pedir: '+13 crates',
    tudo: 'Everything unlocked: free spins and all the crates you want',
  },
};

/** Só para quem pode ligar o god mode: a chave e os baús de teste, no alto da tela. */
export function BausDeTeste({ ocupado }: { ocupado: boolean }) {
  const t = useTextos(TEXTOS);
  const mensagem = useMensagemDaConta();
  const { pode, ligado, trocar } = useGodMode();
  const { bausDeTeste } = useOficina();
  const erro = trocar.error ?? bausDeTeste.error;
  if (!pode) return null;

  return (
    <article className={styles.premio}>
      <Bau tipo="guardado" />
      <div>
        <h2>{t.godMode}</h2>
        <p role={erro ? 'alert' : undefined}>
          {erro ? mensagem(erro) : ligado ? t.tudo : t.desligado}
        </p>
      </div>
      <button
        type="button"
        className={ligado ? styles.dourado : styles.vermelho}
        disabled={ocupado || trocar.isPending || bausDeTeste.isPending}
        onClick={() => (ligado ? bausDeTeste.mutate() : trocar.mutate(true))}
      >
        {ligado ? t.pedir : t.ligar}
      </button>
    </article>
  );
}
