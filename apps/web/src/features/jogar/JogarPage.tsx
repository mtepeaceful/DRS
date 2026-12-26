import { Link, useNavigate } from 'react-router';
import { useTextos } from '../../shared/i18n/idioma';
import { Icone } from '../../shared/ui/Icone';
import { useGrupos } from '../../shared/ui/navegacao';
import { useUsuario } from '../conta/api';
import { caminhoDoPerfil } from '../perfil/caminho';
import { CartaoDaCorridaPausada } from '../corrida/CorridaPausada';
import { useCorridaPausada } from '../corrida/pausada';
import styles from './JogarPage.module.css';

const TEXTOS = {
  pt: {
    titulo: 'Gerenciador de Fórmula 1',
    resumo:
      'Monte o seu carro peça por peça, coloque na pista contra o grid de verdade ou contra os amigos e suba no ranking. Cada decisão é um conceito de F1 na prática: o resto do site é o dicionário, aqui é o jogo.',
    aprenda: 'Aprenda jogando',
    aprendaResumo: 'O que acontece na corrida e onde ler o conceito de verdade.',
    conceitos: [
      {
        id: 'modo-de-ultrapassagem',
        nome: 'Overtake Mode',
        jogo: 'Chegue a menos de 1 s do carro da frente para liberar energia extra e atacar.',
      },
      {
        id: 'ers',
        nome: 'Bateria (ERS)',
        jogo: 'Ela recarrega nas frenagens e acaba nas retas: sem carga, o carro perde tempo (clipping).',
      },
      {
        id: 'pit-stop',
        nome: 'Pit stop',
        jogo: 'Parar custa uns 20 s na pista; a hora certa do box e o Pit Pop decidem a posição.',
      },
      {
        id: 'compostos',
        nome: 'Pneus',
        jogo: 'Macio é rápido e gasta; duro dura. Passou de 100% de desgaste, o pneu pode furar.',
      },
      {
        id: 'safety-car',
        nome: 'Safety car',
        jogo: 'Um incidente neutraliza a pista, junta o pelotão e deixa o box mais barato.',
      },
      {
        id: 'aerodinamica-ativa',
        nome: 'Asa ativa',
        jogo: 'Em 2026 as asas abrem na reta no lugar do DRS: o acerto do carro muda onde você ganha tempo.',
      },
    ],
    lerNoGlossario: 'Ler no glossário',
    seuPerfil: 'Seu perfil',
    seuPerfilDescricao: 'O seu carro exposto e as suas corridas',
    entrar: 'Entre para guardar o carro e correr valendo pontos',
    entrarBotao: 'Entrar',
  },
  en: {
    titulo: 'Formula 1 Manager',
    resumo:
      'Build your car part by part, take it to the track against the real grid or your friends and climb the ranking. Every decision is an F1 concept in practice: the rest of the site is the dictionary, this is the game.',
    aprenda: 'Learn by playing',
    aprendaResumo: 'What happens in the race and where to read the real concept.',
    conceitos: [
      {
        id: 'modo-de-ultrapassagem',
        nome: 'Overtake Mode',
        jogo: 'Get within 1 s of the car ahead to unlock extra energy and attack.',
      },
      {
        id: 'ers',
        nome: 'Battery (ERS)',
        jogo: 'It recharges under braking and runs out on the straights: with no charge the car loses time (clipping).',
      },
      {
        id: 'pit-stop',
        nome: 'Pit stop',
        jogo: 'A stop costs about 20 s on track; the timing of the box and Pit Pop decide your position.',
      },
      {
        id: 'compostos',
        nome: 'Tyres',
        jogo: 'Soft is fast and wears; hard lasts. Past 100% wear, the tyre can puncture.',
      },
      {
        id: 'safety-car',
        nome: 'Safety car',
        jogo: 'An incident neutralises the track, bunches the field and makes the pit stop cheaper.',
      },
      {
        id: 'aerodinamica-ativa',
        nome: 'Active aero',
        jogo: 'In 2026 the wings open on the straight instead of DRS: the car setup changes where you gain time.',
      },
    ],
    lerNoGlossario: 'Read in the glossary',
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

      <section className={styles.aprenda} aria-labelledby="aprenda-jogando">
        <h2 id="aprenda-jogando" className={styles.subtitulo}>
          {t.aprenda}
        </h2>
        <p className={styles.aprendaResumo}>{t.aprendaResumo}</p>
        <ul className={styles.conceitos}>
          {t.conceitos.map((conceito) => (
            <li key={conceito.id} className={styles.conceito}>
              <strong>{conceito.nome}</strong>
              <span>{conceito.jogo}</span>
              <Link to={`/glossario#${conceito.id}`}>{t.lerNoGlossario} →</Link>
            </li>
          ))}
        </ul>
      </section>

      {usuario.isSuccess && !usuario.data && (
        <p className={styles.entrar}>
          {t.entrar}
          <Link to="/entrar">{t.entrarBotao} →</Link>
        </p>
      )}
    </>
  );
}
