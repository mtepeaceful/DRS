import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router';
import { ErroDaApi, mensagemDoErro } from '../../shared/api/http';
import { porIdioma, useIdioma, useTextos } from '../../shared/i18n/idioma';
import { Aviso } from '../../shared/ui/Aviso';
import botao from '../../shared/ui/botao.module.css';
import { nomeDaPintura } from '../montagem/pintura-do-carro';
import { useUsuario } from '../conta/api';
import { CarroExposto } from '../montagem/CarroExposto';
import { montagemDoCarro, parametrosDoCarro } from '../montagem/meus-carros';
import montagem from '../montagem/MontagemPage.module.css';
import styles from './Perfil.module.css';
import { BlocoDoRival } from './BlocoDoRival';
import { CorridasDoPerfil } from './CorridasDoPerfil';
import { apelidoDoEndereco, perfilPublico } from './api';
import { caminhoDoPerfil } from './caminho';
import { Compartilhar } from './Compartilhar';
import { useMeuVisual } from './useMeuVisual';
import { EscolherVisual, MolduraDoPerfil, TituloDoPerfil } from './VisualDoPerfil';

const mesEAno = porIdioma(
  (locale) => new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }),
);

const TEXTOS = {
  pt: {
    sobretitulo: 'Perfil',
    nivel: (nivel: number) => `Nível ${nivel}`,
    carregando: 'Carregando o perfil…',
    desde: (data: string) => `Na garagem desde ${data}`,
    naoEncontrado: 'Ninguém usa esse apelido',
    naoEncontradoTexto: 'Confira o endereço. Perfis só aparecem depois que o email é confirmado.',
    erro: 'Não deu para abrir o perfil',
    garagens: 'Ver as garagens da galera',
    semCarro: (apelido: string) => `@${apelido} ainda não expôs um carro`,
    semCarroTexto: 'Quando expuser, ele aparece aqui.',
    base: (ano: number, equipe: string) => `${ano} · ${equipe}`,
    pintura: (nome: string) => `Pintura ${nome}`,
    montarIgual: 'Montar um igual',
    desafiar: 'Desafiar para uma corrida',
    titulo: (apelido: string) => `@${apelido}`,
  },
  en: {
    sobretitulo: 'Profile',
    nivel: (nivel: number) => `Level ${nivel}`,
    carregando: 'Loading the profile…',
    desde: (data: string) => `In the garage since ${data}`,
    naoEncontrado: 'Nobody uses this username',
    naoEncontradoTexto: 'Check the address. Profiles only show up after the email is confirmed.',
    erro: 'Could not open the profile',
    garagens: "See everyone's garages",
    semCarro: (apelido: string) => `@${apelido} has not put a car on show yet`,
    semCarroTexto: 'When they do, it shows up here.',
    base: (ano: number, equipe: string) => `${ano} · ${equipe}`,
    pintura: (nome: string) => `${nome} livery`,
    montarIgual: 'Build one like it',
    desafiar: 'Challenge to a race',
    titulo: (apelido: string) => `@${apelido}`,
  },
};

/** O perfil aberto de um usuário: o apelido e o carro que ele expõe. */
export function PerfilPage() {
  const apelido = apelidoDoEndereco(useParams().apelido);

  if (!apelido) {
    return <PerfilNaoEncontrado />;
  }

  return <Perfil apelido={apelido} key={apelido.toLowerCase()} />;
}

function PerfilNaoEncontrado() {
  const t = useTextos(TEXTOS);

  return (
    <Aviso
      titulo={t.naoEncontrado}
      acao={
        <Link to="/garagens" className={botao.secundario}>
          {t.garagens}
        </Link>
      }
    >
      {t.naoEncontradoTexto}
    </Aviso>
  );
}

function Perfil({ apelido }: { apelido: string }) {
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();
  const perfil = useQuery(perfilPublico(apelido));
  const usuario = useUsuario();
  const meu = usuario.data?.username === apelido.toLowerCase();
  const meuVisual = useMeuVisual(meu);

  if (perfil.isPending) {
    return (
      <p className={montagem.dica} role="status">
        {t.carregando}
      </p>
    );
  }

  if (perfil.isError) {
    if (perfil.error instanceof ErroDaApi && [400, 404].includes(perfil.error.status)) {
      return <PerfilNaoEncontrado />;
    }

    return (
      <Aviso tipo="erro" titulo={t.erro}>
        {mensagemDoErro(perfil.error)}
      </Aviso>
    );
  }

  const { carro, desde } = perfil.data;
  const nome = perfil.data.apelido;
  const lido = carro ? montagemDoCarro(carro) : null;
  const especial = lido ? nomeDaPintura(lido.tinta, idioma, lido.nomeDaPintura) : null;
  const visual = meuVisual?.visual ?? perfil.data.visual;

  return (
    <>
      <title>{`${t.titulo(nome)} · DRS`}</title>
      <header className={montagem.topo}>
        <p className={montagem.sobretitulo}>{t.sobretitulo}</p>
        <h1 className={montagem.titulo}>
          {t.titulo(nome)}
          {perfil.data.nivel !== undefined && (
            <>
              {' '}
              <span className={styles.nivel}>{t.nivel(perfil.data.nivel)}</span>
            </>
          )}
        </h1>
        {visual && <TituloDoPerfil visual={visual} />}
        <p className={montagem.resumo}>{t.desde(mesEAno().format(new Date(desde)))}</p>
      </header>
      {meuVisual && <EscolherVisual {...meuVisual} />}
      {carro && lido ? (
        <>
          <h2 className={montagem.legenda}>
            {carro.nome}{' '}
            <span className={montagem.preco}>
              · {t.base(carro.base.ano, lido.equipe.nome)}
              {especial && ` · ${t.pintura(especial)}`}
            </span>
          </h2>
          <MolduraDoPerfil visual={visual}>
            <CarroExposto
              carro={carro}
              lido={lido}
              acoes={
                <>
                  <Link
                    to={`/garagem?${parametrosDoCarro(carro).toString()}`}
                    className={botao.primario}
                  >
                    {t.montarIgual}
                  </Link>
                  {!meu && (
                    <Link
                      to={`/corrida?${new URLSearchParams({ modo: 'amigo', contra: nome }).toString()}`}
                      className={botao.secundario}
                    >
                      {t.desafiar}
                    </Link>
                  )}
                  <Compartilhar
                    caminho={caminhoDoPerfil(nome)}
                    titulo={`${t.titulo(nome)} · DRS`}
                  />
                </>
              }
            >
              <Link to="/garagens" className={montagem.saibaMais}>
                {t.garagens} →
              </Link>
            </CarroExposto>
          </MolduraDoPerfil>
        </>
      ) : (
        <Aviso
          titulo={t.semCarro(nome)}
          acao={
            <Link to="/garagens" className={botao.secundario}>
              {t.garagens}
            </Link>
          }
        >
          {t.semCarroTexto}
        </Aviso>
      )}
      {perfil.data.corridas && <CorridasDoPerfil corridas={perfil.data.corridas} />}
      {perfil.data.rival && <BlocoDoRival rival={perfil.data.rival} />}
    </>
  );
}
