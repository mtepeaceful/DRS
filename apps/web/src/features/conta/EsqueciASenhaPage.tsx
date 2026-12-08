import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { useTextos } from '../../shared/i18n/idioma';
import botao from '../../shared/ui/botao.module.css';
import { CampoDeTexto } from '../../shared/ui/Campo';
import { usePedirNovaSenha } from './api';
import styles from './Conta.module.css';
import { useMensagemDaConta } from './mensagens';

const TEXTOS = {
  pt: {
    titulo: 'Esqueci a senha',
    texto: 'Digite o email da conta. Mandamos um link para você criar uma senha nova.',
    email: 'Email',
    enviar: 'Mandar o link',
    enviando: 'Mandando…',
    enviado:
      'Se esse email tiver uma conta, o link já está a caminho. Ele vale por 1 hora. Confira também a caixa de spam.',
    voltar: 'Voltar para entrar',
    obrigatorio: 'Preencha este campo.',
  },
  en: {
    titulo: 'Forgot my password',
    texto: 'Enter your account email. We will send a link to create a new password.',
    email: 'Email',
    enviar: 'Send the link',
    enviando: 'Sending…',
    enviado:
      'If this email has an account, the link is on its way. It is valid for 1 hour. Check your spam folder too.',
    voltar: 'Back to sign in',
    obrigatorio: 'Fill in this field.',
  },
};

export function EsqueciASenhaPage() {
  const t = useTextos(TEXTOS);
  const pedir = usePedirNovaSenha();
  const mensagem = useMensagemDaConta();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<{ email: string }>({ defaultValues: { email: '' } });

  return (
    <>
      <title>{`${t.titulo} · DRS`}</title>
      <div className={styles.caixa}>
        <h1 className={styles.titulo}>{t.titulo}</h1>
        {pedir.isSuccess ? (
          <p className={styles.sucesso} role="status">
            {t.enviado}
          </p>
        ) : (
          <>
            <p className={styles.texto}>{t.texto}</p>
            <form
              className={styles.formulario}
              onSubmit={handleSubmit(({ email }) => pedir.mutate(email))}
              noValidate
            >
              {pedir.isError && (
                <p className={styles.erro} role="alert">
                  {mensagem(pedir.error)}
                </p>
              )}
              <CampoDeTexto
                rotulo={t.email}
                type="email"
                autoComplete="email"
                inputMode="email"
                maxLength={254}
                erro={errors.email?.message}
                {...register('email', { required: t.obrigatorio })}
              />
              <button type="submit" className={botao.primario} disabled={pedir.isPending}>
                {pedir.isPending ? t.enviando : t.enviar}
              </button>
            </form>
          </>
        )}
        <p className={styles.links}>
          <Link to="/entrar">{t.voltar}</Link>
        </p>
      </div>
    </>
  );
}
