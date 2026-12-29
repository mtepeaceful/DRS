import { useTextos } from '../../shared/i18n/idioma';
import { useGodMode } from './api';
import { useMensagemDaConta } from './mensagens';
import styles from './Conta.module.css';

const TEXTOS = {
  pt: {
    titulo: 'God mode',
    ligado:
      'Ligado: tudo liberado para testar (carros, peças, visuais, tokens e baús), sem teto nem espera. O que você ganha ou gasta aqui fica só no god mode. Os carros que você guardar valem no perfil e nas corridas.',
    desligado: 'Desligado: você monta como qualquer usuário.',
  },
  en: {
    titulo: 'God mode',
    ligado:
      'On: everything is unlocked for testing (cars, parts, looks, tokens and crates), with no cap and no waiting. What you win or spend here stays in god mode. Cars you keep count on your profile and in races.',
    desligado: 'Off: you build like any other user.',
  },
};

/** A chave do god mode. Só aparece para a conta que pode ligá-lo. */
export function ChaveDoGodMode() {
  const t = useTextos(TEXTOS);
  const { pode, ligado, trocar } = useGodMode();
  const mensagem = useMensagemDaConta();

  if (!pode) {
    return null;
  }

  return (
    <div className={ligado ? styles.godModeLigado : styles.godMode}>
      <button
        type="button"
        role="switch"
        aria-checked={ligado}
        className={styles.chave}
        disabled={trocar.isPending}
        onClick={() => trocar.mutate(!ligado)}
      >
        <span className={styles.trilho} aria-hidden="true">
          <span />
        </span>
        {t.titulo}
      </button>
      <span className={styles.textoDoGodMode}>{ligado ? t.ligado : t.desligado}</span>
      {trocar.isError && (
        <p className={styles.erro} role="alert">
          {mensagem(trocar.error)}
        </p>
      )}
    </div>
  );
}
