import { useState } from 'react';
import { Link } from 'react-router';
import { useIdioma, useTextos } from '../../shared/i18n/idioma';
import { Aviso } from '../../shared/ui/Aviso';
import botao from '../../shared/ui/botao.module.css';
import { FotoDoCarro } from '../garagem/FotoDoCarro';
import { preferePoucoMovimento, temWebgl } from '../garagem/suporte';
import { tintaPorId } from '../garagem/tintas';
import { ATRIBUTOS, atributos, notaGeral } from './catalogo';
import { ATRIBUTOS_EN } from './catalogo.en';
import { montagemDoCarro, parametrosDoCarro, useMeusCarros } from './meus-carros';
import { Montagem3D } from './Montagem3D';
import { pinturaDe } from './pintura-do-carro';
import styles from './MontagemPage.module.css';

const TEXTOS = {
  pt: {
    titulo: 'Meu carro',
    sobretitulo: 'Perfil',
    resumo:
      'O carro que você expõe. Por enquanto ele fica salvo neste navegador; com a conta de usuário, ele vai para o seu perfil e para as corridas contra outros usuários e amigos.',
    vazio: 'Você ainda não guardou nenhum carro',
    vazioTexto: 'Monte um carro na garagem e guarde numa das suas duas vagas.',
    irParaGaragem: 'Montar um carro',
    base: (ano: number, equipe: string) => `${ano} · ${equipe}`,
    nota: 'Nota geral',
    desempenho: 'Desempenho',
    editar: 'Editar na garagem',
    outro: 'Seu outro carro',
    expor: 'Expor este',
    pintura: (nome: string) => `Pintura ${nome}`,
    descricao: (nome: string, equipe: string) => `${nome}, carro montado sobre a ${equipe}.`,
  },
  en: {
    titulo: 'My car',
    sobretitulo: 'Profile',
    resumo:
      'The car you put on show. For now it is saved in this browser; with a user account it goes to your profile and to races against other users and friends.',
    vazio: 'You have not kept a car yet',
    vazioTexto: 'Build a car in the garage and keep it in one of your two slots.',
    irParaGaragem: 'Build a car',
    base: (ano: number, equipe: string) => `${ano} · ${equipe}`,
    nota: 'Overall rating',
    desempenho: 'Performance',
    editar: 'Edit in the garage',
    outro: 'Your other car',
    expor: 'Show this one',
    pintura: (nome: string) => `${nome} livery`,
    descricao: (nome: string, equipe: string) => `${nome}, a car built on the ${equipe}.`,
  },
};

/** O perfil da pessoa, por enquanto só com o carro exposto e o outro da garagem. */
export function MeuCarroPage() {
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();
  const [modo] = useState(() => (temWebgl() ? ('3d' as const) : ('sem-3d' as const)));
  const [girando, setGirando] = useState(() => !preferePoucoMovimento());
  const { vagas, exposto, expor } = useMeusCarros();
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

  const { equipe, montagem, tinta, volante } = lido;
  const valores = atributos(equipe, montagem);
  const especial = tintaPorId(tinta);
  const pintura = pinturaDe(equipe, montagem, tinta, volante);
  const outro = vagas.findIndex((item, indice) => item && indice !== exposto);
  const outroCarro = outro === -1 ? null : vagas[outro];

  return (
    <>
      <title>{`${t.titulo} · DRS`}</title>
      <header className={styles.topo}>
        <p className={styles.sobretitulo}>{t.sobretitulo}</p>
        <h1 className={styles.titulo}>{carro.nome}</h1>
        <p className={styles.resumo}>
          {t.base(carro.base.ano, equipe.nome)}
          {especial && ` · ${t.pintura(especial.nome[idioma])}`}
        </p>
      </header>
      <div className={styles.perfil}>
        <section className={styles.vitrine} aria-label={t.titulo}>
          {modo === '3d' ? (
            <Montagem3D
              pintura={pintura}
              girando={girando}
              descricao={t.descricao(carro.nome, equipe.nome)}
              aoFicarParado={() => setGirando(false)}
            />
          ) : (
            <FotoDoCarro modelo={pintura.modelo} />
          )}
          <div className={styles.controles}>
            <Link to={`/garagem?${parametrosDoCarro(carro).toString()}`} className={botao.primario}>
              {t.editar}
            </Link>
          </div>
        </section>
        <div className={styles.painel}>
          <dl className={styles.atributos} aria-label={t.desempenho}>
            <div className={styles.nota}>
              <dt>{t.nota}</dt>
              <dd>{notaGeral(valores)}</dd>
            </div>
            {ATRIBUTOS.map(({ id, nome }) => (
              <div key={id} className={styles.atributo}>
                <dt>{idioma === 'en' ? ATRIBUTOS_EN[id] : nome}</dt>
                <dd>
                  <span className={styles.barra} aria-hidden="true">
                    <span style={{ width: `${valores[id]}%` }} />
                  </span>
                  <span className={styles.valor}>{valores[id]}</span>
                </dd>
              </div>
            ))}
          </dl>
          <p className={styles.descricao}>{t.resumo}</p>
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
        </div>
      </div>
    </>
  );
}
