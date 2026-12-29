import { Link } from 'react-router';
import { useIdioma, useTextos } from '../../shared/i18n/idioma';
import { Aviso } from '../../shared/ui/Aviso';
import botao from '../../shared/ui/botao.module.css';
import { useUsuario } from '../conta/api';
import { nomeDaPintura } from './pintura-do-carro';
import { AvisoDeConfirmar } from '../conta/AvisoDeConfirmar';
import { caminhoDoPerfil } from '../perfil/caminho';
import { Compartilhar } from '../perfil/Compartilhar';
import { CarroExposto } from './CarroExposto';
import { montagemDoCarro, parametrosDoCarro, useMeusCarros } from './meus-carros';
import styles from './MontagemPage.module.css';

const TEXTOS = {
  pt: {
    titulo: 'Meu carro',
    sobretitulo: 'Perfil',
    resumo:
      'O carro que você expõe. Com a conta, ele fica guardado no servidor e vai para o seu perfil; sem a conta, fica só neste navegador.',
    vazio: 'Você ainda não guardou nenhum carro',
    vazioTexto: 'Monte um carro na garagem e guarde numa das suas vagas.',
    irParaGaragem: 'Montar um carro',
    base: (ano: number, equipe: string) => `${ano} · ${equipe}`,
    editar: 'Editar na garagem',
    pecas: 'Mudar peças',
    pintar: 'Pintura e adesivos',
    verPerfil: 'Ver meu perfil aberto',
    entrar: 'Entre para expor o carro para todo mundo',
    vitrine: 'Ver as garagens da galera',
    outro: 'Seu outro carro',
    expor: 'Expor este',
    pintura: (nome: string) => `Pintura ${nome}`,
  },
  en: {
    titulo: 'My car',
    sobretitulo: 'Profile',
    resumo:
      'The car you put on show. With an account it is kept on the server and goes to your profile; without one it stays in this browser.',
    vazio: 'You have not kept a car yet',
    vazioTexto: 'Build a car in the garage and keep it in one of your slots.',
    irParaGaragem: 'Build a car',
    base: (ano: number, equipe: string) => `${ano} · ${equipe}`,
    editar: 'Edit in the garage',
    pecas: 'Change parts',
    pintar: 'Paint and stickers',
    verPerfil: 'See my public profile',
    entrar: 'Sign in to show your car to everyone',
    vitrine: "See everyone's garages",
    outro: 'Your other car',
    expor: 'Show this one',
    pintura: (nome: string) => `${nome} livery`,
  },
};

/** O perfil da pessoa, por enquanto só com o carro exposto e o outro da garagem. */
export function MeuCarroPage() {
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();
  const { vagas, exposto, expor, naConta } = useMeusCarros();
  const usuario = useUsuario().data;
  const carro = exposto === null ? null : vagas[exposto];
  const lido = carro ? montagemDoCarro(carro) : null;

  if (!carro || !lido) {
    return (
      <>
        <title>{`${t.titulo} · DRS`}</title>
        <Aviso
          titulo={t.vazio}
          acao={
            <Link to="/garagem" className={botao.primario}>
              {t.irParaGaragem}
            </Link>
          }
        >
          {t.vazioTexto}
        </Aviso>
      </>
    );
  }

  const { equipe, tinta } = lido;
  const especial = nomeDaPintura(tinta, idioma, carro.nomeDaPintura);
  const apelido = usuario ? (usuario.displayUsername ?? usuario.username) : null;
  const outro = vagas.findIndex((item, indice) => item && indice !== exposto);
  const outroCarro = outro === -1 ? null : vagas[outro];

  return (
    <>
      <title>{`${t.titulo} · DRS`}</title>
      <header className={styles.topo}>
        <p className={styles.sobretitulo}>{t.sobretitulo}</p>
        <h1 className={styles.titulo}>{carro.nome}</h1>
        <p className={styles.resumo}>
          {!carro.carro && t.base(carro.base.ano, equipe.nome)}
          {especial && ` · ${t.pintura(especial)}`}
        </p>
      </header>
      <CarroExposto
        carro={carro}
        lido={lido}
        acoes={
          <>
            <Link to="/personalizar" className={botao.primario}>
              {t.pintar}
            </Link>
            <Link
              to={carro.carro ? '/oficina' : `/garagem?${parametrosDoCarro(carro).toString()}`}
              className={botao.secundario}
            >
              {carro.carro ? t.pecas : t.editar}
            </Link>
          </>
        }
      >
        <p className={styles.descricao}>{t.resumo}</p>
        <div className={styles.compartilhar}>
          {naConta && apelido && usuario?.emailVerified ? (
            <>
              <Link to={caminhoDoPerfil(apelido)} className={botao.secundario}>
                {t.verPerfil}
              </Link>
              <Compartilhar caminho={caminhoDoPerfil(apelido)} titulo={`${carro.nome} · DRS`} />
            </>
          ) : naConta ? (
            <AvisoDeConfirmar />
          ) : (
            <Link to="/entrar?voltar=/meu-carro" className={styles.saibaMais}>
              {t.entrar} →
            </Link>
          )}
        </div>
        {outroCarro && (
          <div className={styles.vaga}>
            <span className={styles.numeroDaVaga}>{t.outro}</span>
            <span className={styles.nomeDaVaga}>{outroCarro.nome}</span>
            <span className={styles.acoesDaVaga}>
              <button type="button" className={botao.secundario} onClick={() => expor(outro)}>
                {t.expor}
              </button>
            </span>
          </div>
        )}
        <Link to="/garagens" className={styles.saibaMais}>
          {t.vitrine} →
        </Link>
      </CarroExposto>
    </>
  );
}
