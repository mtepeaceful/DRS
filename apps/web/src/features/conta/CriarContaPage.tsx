import { APELIDO, apelidoPermitido, SENHA } from '@drs/contracts';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { useTextos } from '../../shared/i18n/idioma';
import botao from '../../shared/ui/botao.module.css';
import campo from '../../shared/ui/Campo.module.css';
import { CampoDeSenha, CampoDeTexto } from '../../shared/ui/Campo';
import { useCriarConta, useUsuario } from './api';
import styles from './Conta.module.css';
import { destinoSeguro } from './destino';
import { useMensagemDaConta } from './mensagens';

const TEXTOS = {
  pt: {
    titulo: 'Criar conta',
    texto: 'Ganhe 3 baús na hora, mais um grátis todo dia, e guarde os seus carros e créditos.',
    apelido: 'Apelido',
    dicaDoApelido: `De ${APELIDO.minimo} a ${APELIDO.maximo} letras, números ou _. Vira o endereço do seu perfil.`,
    email: 'Email',
    senha: 'Senha',
    dicaDaSenha: `Pelo menos ${SENHA.minimo} caracteres. Uma frase curta é mais forte que uma palavra.`,
    newsletter: 'Quero receber a newsletter do DRS por email.',
    criar: 'Criar conta',
    criando: 'Criando…',
    jaTenho: 'Já tenho conta',
    seguranca:
      'Sua senha nunca fica guardada: o DRS guarda só um código feito a partir dela (hash). Dá para excluir a conta quando quiser.',
    obrigatorio: 'Preencha este campo.',
    apelidoCurto: `O apelido precisa de pelo menos ${APELIDO.minimo} caracteres.`,
    apelidoLongo: `Use no máximo ${APELIDO.maximo} caracteres.`,
    apelidoInvalido: 'Use só letras, números e _ (sem espaço nem acento).',
    apelidoProibido: 'Esse apelido não pode ser usado. Escolha outro.',
    emailInvalido: 'Digite um email válido.',
    senhaCurta: `A senha precisa de pelo menos ${SENHA.minimo} caracteres.`,
  },
  en: {
    titulo: 'Create account',
    texto: 'Get 3 crates right away, a free one every day, and keep your cars and credits.',
    apelido: 'Username',
    dicaDoApelido: `${APELIDO.minimo} to ${APELIDO.maximo} letters, numbers or _. It becomes your profile address.`,
    email: 'Email',
    senha: 'Password',
    dicaDaSenha: `At least ${SENHA.minimo} characters. A short phrase is stronger than a word.`,
    newsletter: 'I want to get the DRS newsletter by email.',
    criar: 'Create account',
    criando: 'Creating…',
    jaTenho: 'I already have an account',
    seguranca:
      'Your password is never stored: DRS keeps only a code made from it (a hash). You can delete the account whenever you want.',
    obrigatorio: 'Fill in this field.',
    apelidoCurto: `The username needs at least ${APELIDO.minimo} characters.`,
    apelidoLongo: `Use at most ${APELIDO.maximo} characters.`,
    apelidoInvalido: 'Use only letters, numbers and _ (no spaces or accents).',
    apelidoProibido: 'This username cannot be used. Pick another one.',
    emailInvalido: 'Enter a valid email.',
    senhaCurta: `The password needs at least ${SENHA.minimo} characters.`,
  },
};

const FORMATO_DE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface Dados {
  apelido: string;
  email: string;
  senha: string;
  newsletter: boolean;
}

export function CriarContaPage() {
  const t = useTextos(TEXTOS);
  const [parametros] = useSearchParams();
  const destino = destinoSeguro(parametros.get('voltar'), '/boas-vindas');
  const navegar = useNavigate();
  const usuario = useUsuario();
  const criar = useCriarConta();
  const mensagem = useMensagemDaConta();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Dados>({
    defaultValues: { apelido: '', email: '', senha: '', newsletter: false },
  });

  if (usuario.data && !criar.isSuccess) {
    return <Navigate to={destino} replace />;
  }

  function enviar(dados: Dados) {
    criar.mutate(dados, { onSuccess: () => void navegar(destino, { replace: true }) });
  }

  return (
    <>
      <title>{`${t.titulo} · DRS`}</title>
      <div className={styles.caixa}>
        <h1 className={styles.titulo}>{t.titulo}</h1>
        <p className={styles.texto}>{t.texto}</p>
        <form className={styles.formulario} onSubmit={handleSubmit(enviar)} noValidate>
          {criar.isError && (
            <p className={styles.erro} role="alert">
              {mensagem(criar.error)}
            </p>
          )}
          <CampoDeTexto
            rotulo={t.apelido}
            dica={t.dicaDoApelido}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={APELIDO.maximo}
            erro={errors.apelido?.message}
            {...register('apelido', {
              required: t.obrigatorio,
              minLength: { value: APELIDO.minimo, message: t.apelidoCurto },
              maxLength: { value: APELIDO.maximo, message: t.apelidoLongo },
              pattern: { value: APELIDO.formato, message: t.apelidoInvalido },
              validate: (apelido) => apelidoPermitido(apelido) || t.apelidoProibido,
            })}
          />
          <CampoDeTexto
            rotulo={t.email}
            type="email"
            autoComplete="email"
            inputMode="email"
            maxLength={254}
            erro={errors.email?.message}
            {...register('email', {
              required: t.obrigatorio,
              pattern: { value: FORMATO_DE_EMAIL, message: t.emailInvalido },
            })}
          />
          <CampoDeSenha
            rotulo={t.senha}
            dica={t.dicaDaSenha}
            autoComplete="new-password"
            maxLength={SENHA.maximo}
            erro={errors.senha?.message}
            {...register('senha', {
              required: t.obrigatorio,
              minLength: { value: SENHA.minimo, message: t.senhaCurta },
            })}
          />
          <label className={campo.caixinha}>
            <input type="checkbox" {...register('newsletter')} />
            <span>{t.newsletter}</span>
          </label>
          <button type="submit" className={botao.primario} disabled={criar.isPending}>
            {criar.isPending ? t.criando : t.criar}
          </button>
          <p className={styles.seguranca}>{t.seguranca}</p>
        </form>
        <p className={styles.links}>
          <Link to="/entrar">{t.jaTenho}</Link>
        </p>
      </div>
    </>
  );
}
