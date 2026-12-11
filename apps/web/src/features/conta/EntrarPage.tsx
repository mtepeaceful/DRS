import { useForm } from 'react-hook-form';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { useTextos } from '../../shared/i18n/idioma';
import botao from '../../shared/ui/botao.module.css';
import { CampoDeSenha, CampoDeTexto } from '../../shared/ui/Campo';
import { useEntrar, useUsuario } from './api';
import { destinoSeguro } from './destino';
import styles from './Conta.module.css';
import { useMensagemDaConta } from './mensagens';

const TEXTOS = {
  pt: {
    titulo: 'Entrar',
    texto: 'Entre para guardar seus carros na conta e mostrar o seu na garagem.',
    email: 'Email',
    senha: 'Senha',
    entrar: 'Entrar',
    entrando: 'Entrando…',
    esqueci: 'Esqueci a senha',
    criar: 'Criar uma conta',
    obrigatorio: 'Preencha este campo.',
  },
  en: {
    titulo: 'Sign in',
    texto: 'Sign in to keep your cars in your account and show yours in the garage.',
    email: 'Email',
    senha: 'Password',
    entrar: 'Sign in',
    entrando: 'Signing in…',
    esqueci: 'Forgot my password',
    criar: 'Create an account',
    obrigatorio: 'Fill in this field.',
  },
};

interface Dados {
  email: string;
  senha: string;
}

export function EntrarPage() {
  const t = useTextos(TEXTOS);
  const [parametros] = useSearchParams();
  // Sem um destino pedido, quem entra volta para a página inicial.
  const destino = destinoSeguro(parametros.get('voltar'), '/');
  const navegar = useNavigate();
  const usuario = useUsuario();
  const entrar = useEntrar();
  const mensagem = useMensagemDaConta();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Dados>({ defaultValues: { email: '', senha: '' } });

  if (usuario.data) {
    return <Navigate to={destino} replace />;
  }

  function enviar(dados: Dados) {
    entrar.mutate(dados, { onSuccess: () => void navegar(destino, { replace: true }) });
  }

  return (
    <>
      <title>{`${t.titulo} · DRS`}</title>
      <div className={styles.caixa}>
        <h1 className={styles.titulo}>{t.titulo}</h1>
        <p className={styles.texto}>{t.texto}</p>
        <form className={styles.formulario} onSubmit={handleSubmit(enviar)} noValidate>
          {entrar.isError && (
            <p className={styles.erro} role="alert">
              {mensagem(entrar.error)}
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
          <CampoDeSenha
            rotulo={t.senha}
            autoComplete="current-password"
            maxLength={128}
            erro={errors.senha?.message}
            {...register('senha', { required: t.obrigatorio })}
          />
          <button type="submit" className={botao.primario} disabled={entrar.isPending}>
            {entrar.isPending ? t.entrando : t.entrar}
          </button>
        </form>
        <p className={styles.links}>
          <Link to="/esqueci-a-senha">{t.esqueci}</Link>
          <Link
            to={`/criar-conta${destino === '/' ? '' : `?voltar=${encodeURIComponent(destino)}`}`}
          >
            {t.criar}
          </Link>
        </p>
      </div>
    </>
  );
}
