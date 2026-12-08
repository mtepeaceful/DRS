import { SENHA } from '@drs/contracts';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Navigate, useNavigate, useSearchParams } from 'react-router';
import { porIdioma, useTextos } from '../../shared/i18n/idioma';
import botao from '../../shared/ui/botao.module.css';
import { CampoDeSenha } from '../../shared/ui/Campo';
import {
  ErroDaConta,
  useExcluirConta,
  useReenviarConfirmacao,
  useSair,
  useSairDosOutrosAparelhos,
  useTrocarNewsletter,
  useTrocarSenha,
  useUsuario,
  type Usuario,
} from './api';
import { ChaveDoGodMode } from './ChaveDoGodMode';
import styles from './Conta.module.css';
import { useMensagemDaConta } from './mensagens';

const TEXTOS = {
  pt: {
    titulo: 'Sua conta',
    carregando: 'Carregando a conta…',
    confirmado: 'Email confirmado. Obrigado!',
    linkFalhou: 'O link de confirmação não funcionou.',
    dados: 'Dados',
    apelido: 'Apelido',
    email: 'Email',
    emailOk: 'Confirmado',
    emailPendente: 'Não confirmado',
    reenviar: 'Mandar o link de confirmação de novo',
    reenviado: 'Link mandado. Confira sua caixa de entrada e o spam.',
    newsletter: 'Newsletter',
    recebe: 'Você recebe a newsletter.',
    naoRecebe: 'Você não recebe a newsletter.',
    receber: 'Quero receber',
    pararDeReceber: 'Parar de receber',
    depoisDeConfirmar: 'Ela começa a chegar depois que você confirmar o email.',
    desde: 'Na garagem desde',
    seguranca: 'Segurança',
    sair: 'Sair',
    sairDosOutros: 'Sair dos outros aparelhos',
    saiuDosOutros: 'Pronto: a conta ficou aberta só neste aparelho.',
    trocarSenha: 'Trocar a senha',
    senhaAtual: 'Senha atual',
    senhaNova: 'Senha nova',
    dicaDaSenha: `Pelo menos ${SENHA.minimo} caracteres.`,
    salvarSenha: 'Salvar a senha nova',
    senhaTrocada: 'Senha trocada. A conta saiu dos outros aparelhos.',
    excluir: 'Excluir a conta',
    excluirTexto:
      'Apaga a conta, o apelido e as sessões para sempre. Para confirmar, digite a sua senha.',
    excluirPraSempre: 'Excluir para sempre',
    cancelar: 'Cancelar',
    obrigatorio: 'Preencha este campo.',
    curta: `A senha precisa de pelo menos ${SENHA.minimo} caracteres.`,
  },
  en: {
    titulo: 'Your account',
    carregando: 'Loading the account…',
    confirmado: 'Email confirmed. Thanks!',
    linkFalhou: 'The confirmation link did not work.',
    dados: 'Details',
    apelido: 'Username',
    email: 'Email',
    emailOk: 'Confirmed',
    emailPendente: 'Not confirmed',
    reenviar: 'Send the confirmation link again',
    reenviado: 'Link sent. Check your inbox and spam folder.',
    newsletter: 'Newsletter',
    recebe: 'You get the newsletter.',
    naoRecebe: 'You do not get the newsletter.',
    receber: 'I want it',
    pararDeReceber: 'Stop getting it',
    depoisDeConfirmar: 'It starts arriving after you confirm your email.',
    desde: 'In the garage since',
    seguranca: 'Security',
    sair: 'Sign out',
    sairDosOutros: 'Sign out of other devices',
    saiuDosOutros: 'Done: the account stays open only on this device.',
    trocarSenha: 'Change password',
    senhaAtual: 'Current password',
    senhaNova: 'New password',
    dicaDaSenha: `At least ${SENHA.minimo} characters.`,
    salvarSenha: 'Save the new password',
    senhaTrocada: 'Password changed. The account was signed out of other devices.',
    excluir: 'Delete the account',
    excluirTexto:
      'Deletes the account, the username and the sessions forever. To confirm, type your password.',
    excluirPraSempre: 'Delete forever',
    cancelar: 'Cancel',
    obrigatorio: 'Fill in this field.',
    curta: `The password needs at least ${SENHA.minimo} characters.`,
  },
};

const formatoDeData = porIdioma((locale) => new Intl.DateTimeFormat(locale, { dateStyle: 'long' }));

export function ContaPage() {
  const t = useTextos(TEXTOS);
  const usuario = useUsuario();

  if (usuario.isPending) {
    return (
      <p role="status" className={styles.texto}>
        {t.carregando}
      </p>
    );
  }

  if (!usuario.data) {
    return <Navigate to="/entrar?voltar=%2Fconta" replace />;
  }

  return <PainelDaConta usuario={usuario.data} />;
}

function PainelDaConta({ usuario }: { usuario: Usuario }) {
  const t = useTextos(TEXTOS);
  const [parametros] = useSearchParams();
  const navegar = useNavigate();
  const sair = useSair();
  const sairDosOutros = useSairDosOutrosAparelhos();
  const reenviar = useReenviarConfirmacao();
  const mensagem = useMensagemDaConta();
  const apelido = usuario.displayUsername || usuario.username;

  return (
    <>
      <title>{`${t.titulo} · DRS`}</title>
      <div className={styles.painel}>
        <header>
          <h1 className={styles.titulo}>@{apelido}</h1>
          <p className={styles.texto}>{t.titulo}</p>
        </header>

        {parametros.get('error') && !usuario.emailVerified && (
          <p className={styles.erro} role="alert">
            {t.linkFalhou} {mensagem(new ErroDaConta(400, parametros.get('error') ?? ''))}
          </p>
        )}
        {parametros.get('email') === 'confirmado' && usuario.emailVerified && (
          <p className={styles.sucesso} role="status">
            {t.confirmado}
          </p>
        )}

        <section className={styles.secao} aria-labelledby="conta-dados">
          <h2 id="conta-dados">{t.dados}</h2>
          <dl className={styles.dados}>
            <dt>{t.apelido}</dt>
            <dd>@{apelido}</dd>
            <dt>{t.email}</dt>
            <dd>
              {usuario.email}
              <span className={usuario.emailVerified ? styles.seloOk : styles.selo}>
                {usuario.emailVerified ? t.emailOk : t.emailPendente}
              </span>
            </dd>
            <dt>{t.newsletter}</dt>
            <dd>
              <Newsletter usuario={usuario} />
            </dd>
            <dt>{t.desde}</dt>
            <dd>{formatoDeData().format(new Date(usuario.createdAt))}</dd>
          </dl>
          {!usuario.emailVerified &&
            (reenviar.isSuccess ? (
              <p className={styles.sucesso} role="status">
                {t.reenviado}
              </p>
            ) : (
              <div className={styles.acoes}>
                <button
                  type="button"
                  className={botao.secundario}
                  disabled={reenviar.isPending}
                  onClick={() => reenviar.mutate(usuario.email)}
                >
                  {t.reenviar}
                </button>
                {reenviar.isError && (
                  <p className={styles.erro} role="alert">
                    {mensagem(reenviar.error)}
                  </p>
                )}
              </div>
            ))}
        </section>

        <ChaveDoGodMode />

        <section className={styles.secao} aria-labelledby="conta-seguranca">
          <h2 id="conta-seguranca">{t.seguranca}</h2>
          <div className={styles.acoes}>
            <button
              type="button"
              className={botao.primario}
              disabled={sair.isPending}
              onClick={() => {
                void navegar('/');
                sair.mutate();
              }}
            >
              {t.sair}
            </button>
            <button
              type="button"
              className={botao.secundario}
              disabled={sairDosOutros.isPending}
              onClick={() => sairDosOutros.mutate()}
            >
              {t.sairDosOutros}
            </button>
          </div>
          {sairDosOutros.isSuccess && (
            <p className={styles.sucesso} role="status">
              {t.saiuDosOutros}
            </p>
          )}
          <TrocarSenha />
        </section>

        <ExcluirConta />
      </div>
    </>
  );
}

function Newsletter({ usuario }: { usuario: Usuario }) {
  const t = useTextos(TEXTOS);
  const trocar = useTrocarNewsletter();
  const mensagem = useMensagemDaConta();

  return (
    <div className={styles.newsletter}>
      <span>
        {usuario.newsletter ? t.recebe : t.naoRecebe}
        {usuario.newsletter && !usuario.emailVerified && ` ${t.depoisDeConfirmar}`}
      </span>
      <button
        type="button"
        className={botao.secundario}
        disabled={trocar.isPending}
        onClick={() => trocar.mutate(!usuario.newsletter)}
      >
        {usuario.newsletter ? t.pararDeReceber : t.receber}
      </button>
      {trocar.isError && (
        <p className={styles.erro} role="alert">
          {mensagem(trocar.error)}
        </p>
      )}
    </div>
  );
}

function TrocarSenha() {
  const t = useTextos(TEXTOS);
  const trocar = useTrocarSenha();
  const mensagem = useMensagemDaConta();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<{ atual: string; nova: string }>({ defaultValues: { atual: '', nova: '' } });

  return (
    <form
      className={styles.formulario}
      onSubmit={handleSubmit((dados) => trocar.mutate(dados, { onSuccess: () => reset() }))}
      noValidate
      aria-label={t.trocarSenha}
    >
      <h3>{t.trocarSenha}</h3>
      {trocar.isError && (
        <p className={styles.erro} role="alert">
          {mensagem(trocar.error)}
        </p>
      )}
      {trocar.isSuccess && (
        <p className={styles.sucesso} role="status">
          {t.senhaTrocada}
        </p>
      )}
      <CampoDeSenha
        rotulo={t.senhaAtual}
        autoComplete="current-password"
        maxLength={SENHA.maximo}
        erro={errors.atual?.message}
        {...register('atual', { required: t.obrigatorio })}
      />
      <CampoDeSenha
        rotulo={t.senhaNova}
        dica={t.dicaDaSenha}
        autoComplete="new-password"
        maxLength={SENHA.maximo}
        erro={errors.nova?.message}
        {...register('nova', {
          required: t.obrigatorio,
          minLength: { value: SENHA.minimo, message: t.curta },
        })}
      />
      <div className={styles.acoes}>
        <button type="submit" className={botao.secundario} disabled={trocar.isPending}>
          {t.salvarSenha}
        </button>
      </div>
    </form>
  );
}

function ExcluirConta() {
  const t = useTextos(TEXTOS);
  const [aberto, setAberto] = useState(false);
  const navegar = useNavigate();
  const excluir = useExcluirConta();
  const mensagem = useMensagemDaConta();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<{ senha: string }>({ defaultValues: { senha: '' } });

  return (
    <section className={styles.secao} aria-labelledby="conta-excluir">
      <h2 id="conta-excluir">{t.excluir}</h2>
      {aberto ? (
        <form
          className={styles.formulario}
          onSubmit={handleSubmit(({ senha }) =>
            excluir.mutate(senha, { onSuccess: () => void navegar('/', { replace: true }) }),
          )}
          noValidate
        >
          <p className={styles.texto}>{t.excluirTexto}</p>
          {excluir.isError && (
            <p className={styles.erro} role="alert">
              {mensagem(excluir.error)}
            </p>
          )}
          <CampoDeSenha
            rotulo={t.senhaAtual}
            autoComplete="current-password"
            maxLength={SENHA.maximo}
            erro={errors.senha?.message}
            {...register('senha', { required: t.obrigatorio })}
          />
          <div className={styles.acoes}>
            <button type="submit" className={botao.perigo} disabled={excluir.isPending}>
              {t.excluirPraSempre}
            </button>
            <button type="button" className={botao.secundario} onClick={() => setAberto(false)}>
              {t.cancelar}
            </button>
          </div>
        </form>
      ) : (
        <div className={styles.acoes}>
          <button type="button" className={botao.perigo} onClick={() => setAberto(true)}>
            {t.excluir}
          </button>
        </div>
      )}
    </section>
  );
}
