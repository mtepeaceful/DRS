import { lazy, Suspense } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useTextos } from '../../shared/i18n/idioma';
import botao from '../../shared/ui/botao.module.css';
import { useUsuario } from '../conta/api';
import { caminhoDoPerfil } from '../perfil/caminho';
import { Compartilhar } from '../perfil/Compartilhar';
import { useMeusCarros } from './meus-carros';
import { MinhaGaragem } from './MinhaGaragem';
import styles from './MontagemPage.module.css';
import { SaldoDaGaragem } from './SaldoDaGaragem';

// A bancada (e o 3D dela) só desce quando a pessoa vai montar um carro.
const MontagemPage = lazy(() =>
  import('./MontagemPage').then((m) => ({ default: m.MontagemPage })),
);

const TEXTOS = {
  pt: {
    sobretitulo: 'Garagem',
    titulo: 'Minha garagem',
    verPerfil: 'Ver meu perfil',
    entrar: 'Entre para expor o carro para todo mundo',
    vitrine: 'Ver as garagens da galera',
  },
  en: {
    sobretitulo: 'Garage',
    titulo: 'My garage',
    verPerfil: 'See my profile',
    entrar: 'Sign in to show your car to everyone',
    vitrine: "See everyone's garages",
  },
};

/** /garagem: os carros da pessoa. Com algo no endereço, a bancada de montar. */
export function MinhaGaragemPage() {
  const [parametros] = useSearchParams();

  if (parametros.size > 0) {
    return (
      <Suspense fallback={null}>
        <MontagemPage />
      </Suspense>
    );
  }

  return <MeusCarrosPage />;
}

function MeusCarrosPage() {
  const t = useTextos(TEXTOS);
  const meus = useMeusCarros();
  const usuario = useUsuario().data;
  const carro = meus.exposto === null ? null : meus.vagas[meus.exposto];
  const apelido = usuario ? (usuario.displayUsername ?? usuario.username) : null;

  return (
    <>
      <title>{`${t.titulo} · DRS`}</title>
      <header className={styles.topo}>
        <p className={styles.sobretitulo}>{t.sobretitulo}</p>
        <h1 className={styles.titulo}>{t.titulo}</h1>
        <SaldoDaGaragem />
      </header>
      <MinhaGaragem meus={meus} />
      <div className={styles.compartilhar}>
        {carro && apelido && usuario?.emailVerified && (
          <>
            <Link to={caminhoDoPerfil(apelido)} className={botao.secundario}>
              {t.verPerfil}
            </Link>
            <Compartilhar caminho={caminhoDoPerfil(apelido)} titulo={`${carro.nome} · DRS`} />
          </>
        )}
        {carro && !meus.naConta && (
          <Link to="/entrar?voltar=/garagem" className={styles.saibaMais}>
            {t.entrar} →
          </Link>
        )}
        <Link to="/garagens" className={styles.saibaMais}>
          {t.vitrine} →
        </Link>
      </div>
    </>
  );
}
