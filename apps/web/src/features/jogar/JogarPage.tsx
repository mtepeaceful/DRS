import { Link, useNavigate } from 'react-router';
import { useTextos } from '../../shared/i18n/idioma';
import { Icone } from '../../shared/ui/Icone';
import { useGrupos } from '../../shared/ui/navegacao';
import { useUsuario } from '../conta/api';
import { caminhoDoPerfil } from '../perfil/api';
import { CartaoDaCorridaPausada } from '../corrida/CorridaPausada';
import { useCorridaPausada } from '../corrida/pausada';
import styles from './JogarPage.module.css';

const TEXTOS = {
  pt: {
    titulo: 'Jogar',
    resumo:
      'Monte o seu carro peça por peça, coloque na pista contra o grid de verdade ou contra os amigos e suba no ranking. O resto do site é o dicionário da F1; aqui é o jogo.',
    seuPerfil: 'Seu perfil',
    seuPerfilDescricao: 'O seu carro exposto e as suas corridas',
    entrar: 'Entre para guardar o carro e correr valendo pontos',
    entrarBotao: 'Entrar',
  },
  en: {
    titulo: 'Play',
    resumo:
      'Build your car part by part, take it to the track against the real grid or your friends and climb the ranking. The rest of the site is the F1 dictionary; this is the game.',
    seuPerfil: 'Your profile',
    seuPerfilDescricao: 'Your car on show and your races',
    entrar: 'Sign in to keep your car and race for points',
    entrarBotao: 'Sign in',
  },
};

/** A porta de entrada do jogo: tudo o que é jogo, separado do dicionário. */
export function JogarPage() {
  const t = useTextos(TEXTOS);
  const usuario = useUsuario();
  const paginas =
    useGrupos()
      .find((grupo) => grupo.id === 'jogar')
      ?.paginas.filter((pagina) => pagina.para !== '/jogar') ?? [];
  const apelido = usuario.data ? usuario.data.displayUsername || usuario.data.username : null;
  // Uma corrida que ficou no meio aparece aqui primeiro, com a pergunta de voltar.
  const pausada = useCorridaPausada(Boolean(usuario.data)).data ?? null;
  const navigate = useNavigate();
  const irPara = (pedido: 'retomar' | 'terminar' | 'nova') =>
    void navigate(`/corrida?pausada=${pedido}`);

  return (
    <>
      <title>{`${t.titulo} · DRS`}</title>
      <header className={styles.topo}>
        <h1 className={styles.titulo}>{t.titulo}</h1>
        <p className={styles.resumo}>{t.resumo}</p>
      </header>

      {pausada && (
        <CartaoDaCorridaPausada
          fonte={pausada}
          aoRetomar={() => irPara('retomar')}
          aoTerminar={() => irPara('terminar')}
          aoNova={() => irPara('nova')}
        />
      )}

      <ul className={styles.cartoes}>
        {paginas.map((pagina) => (
          <li key={pagina.para}>
            <Link to={pagina.para} className={styles.cartao}>
              <span className={styles.icone}>
                <Icone nome={pagina.icone} />
              </span>
              <span className={styles.nome}>{pagina.nome}</span>
              <span className={styles.descricao}>{pagina.descricao}</span>
            </Link>
          </li>
        ))}
        {apelido && (
          <li>
            <Link to={caminhoDoPerfil(apelido)} className={styles.cartao}>
              <span className={styles.icone}>
                <Icone nome="perfil" />
              </span>
              <span className={styles.nome}>{t.seuPerfil}</span>
              <span className={styles.descricao}>{t.seuPerfilDescricao}</span>
            </Link>
          </li>
        )}
      </ul>

      {usuario.isSuccess && !usuario.data && (
        <p className={styles.entrar}>
          {t.entrar}
          <Link to="/entrar">{t.entrarBotao} →</Link>
        </p>
      )}
    </>
  );
}
