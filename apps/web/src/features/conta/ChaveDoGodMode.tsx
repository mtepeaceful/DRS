import { useTextos } from '../../shared/i18n/idioma';
import { useGodMode } from './api';
import { useMensagemDaConta } from './mensagens';
import styles from './Conta.module.css';

const TEXTOS = {
  pt: {
    titulo: 'God mode',
    ligado:
      'Ligado: qualquer peça, sem teto de gastos nem nível de tecnologia. Os carros que você guardar assim valem no perfil e nas corridas.',
    desligado: 'Desligado: você monta como qualquer usuário.',
  },
  en: {
    titulo: 'God mode',
    ligado:
      'On: any part, no cost cap and no technology level. Cars you keep like this count on your profile and in races.',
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
