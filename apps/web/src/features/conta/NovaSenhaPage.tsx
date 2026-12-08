import { SENHA } from '@drs/contracts';
import { useForm } from 'react-hook-form';
import { Link, useSearchParams } from 'react-router';
import { useTextos } from '../../shared/i18n/idioma';
import botao from '../../shared/ui/botao.module.css';
import { CampoDeSenha } from '../../shared/ui/Campo';
import { ErroDaConta, useTrocarSenhaPeloLink } from './api';
import styles from './Conta.module.css';
import { useMensagemDaConta } from './mensagens';

const TEXTOS = {
  pt: {
    titulo: 'Senha nova',
    texto: 'Escolha a senha nova. Por segurança, a conta sai dos outros aparelhos.',
    senha: 'Senha nova',
    dica: `Pelo menos ${SENHA.minimo} caracteres.`,
    salvar: 'Salvar a senha nova',
    salvando: 'Salvando…',
    pronto: 'Senha trocada. Agora é só entrar com ela.',
    entrar: 'Entrar',
    pedirOutro: 'Pedir outro link',
    obrigatorio: 'Preencha este campo.',
    curta: `A senha precisa de pelo menos ${SENHA.minimo} caracteres.`,
  },
  en: {
    titulo: 'New password',
    texto: 'Choose the new password. For safety, the account is signed out of other devices.',
    senha: 'New password',
    dica: `At least ${SENHA.minimo} characters.`,
    salvar: 'Save the new password',
    salvando: 'Saving…',
    pronto: 'Password changed. Now just sign in with it.',
    entrar: 'Sign in',
    pedirOutro: 'Ask for another link',
    obrigatorio: 'Fill in this field.',
    curta: `The password needs at least ${SENHA.minimo} characters.`,
  },
};

export function NovaSenhaPage() {
  const t = useTextos(TEXTOS);
  const [parametros] = useSearchParams();
  const token = parametros.get('token');
  const trocar = useTrocarSenhaPeloLink();
  const mensagem = useMensagemDaConta();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<{ senha: string }>({ defaultValues: { senha: '' } });
  const linkInvalido = !token || parametros.get('error') === 'INVALID_TOKEN';

  return (
    <>
      <title>{`${t.titulo} · DRS`}</title>
      <div className={styles.caixa}>
        <h1 className={styles.titulo}>{t.titulo}</h1>
        {trocar.isSuccess ? (
          <>
            <p className={styles.sucesso} role="status">
              {t.pronto}
            </p>
            <Link to="/entrar" className={botao.primario}>
              {t.entrar}
            </Link>
          </>
        ) : linkInvalido ? (
          <>
            <p className={styles.erro} role="alert">
              {mensagem(new ErroDaConta(400, 'INVALID_TOKEN'))}
            </p>
            <Link to="/esqueci-a-senha" className={botao.primario}>
              {t.pedirOutro}
            </Link>
          </>
        ) : (
          <>
            <p className={styles.texto}>{t.texto}</p>
            <form
              className={styles.formulario}
              onSubmit={handleSubmit(({ senha }) => trocar.mutate({ token, senha }))}
              noValidate
            >
              {trocar.isError && (
                <p className={styles.erro} role="alert">
                  {mensagem(trocar.error)}
                </p>
              )}
              <CampoDeSenha
                rotulo={t.senha}
                dica={t.dica}
                autoComplete="new-password"
                maxLength={SENHA.maximo}
                erro={errors.senha?.message}
                {...register('senha', {
                  required: t.obrigatorio,
                  minLength: { value: SENHA.minimo, message: t.curta },
                })}
              />
              <button type="submit" className={botao.primario} disabled={trocar.isPending}>
                {trocar.isPending ? t.salvando : t.salvar}
              </button>
            </form>
          </>
        )}
      </div>
    </>
  );
}
