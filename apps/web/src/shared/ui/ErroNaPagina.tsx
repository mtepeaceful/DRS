import { useEffect } from 'react';
import { useRouteError } from 'react-router';
import { useTextos } from '../i18n/idioma';
import { ehArquivoDeVersaoAntiga, recarregarParaVersaoNova } from '../lib/versaoNova';
import { Aviso } from './Aviso';
import botao from './botao.module.css';

const TEXTOS = {
  pt: {
    titulo: 'Algo deu errado',
    atualizando: 'Saiu uma versão nova do DRS',
    textoVersao: 'Recarregando a página para buscar a versão nova…',
    texto: 'Esta página teve um problema. Tente recarregar.',
    recarregar: 'Recarregar',
  },
  en: {
    titulo: 'Something went wrong',
    atualizando: 'A new version of DRS is out',
    textoVersao: 'Reloading the page to get the new version…',
    texto: 'This page ran into a problem. Try reloading.',
    recarregar: 'Reload',
  },
};

export function ErroNaPagina() {
  const erro = useRouteError();
  const t = useTextos(TEXTOS);
  const versaoAntiga = ehArquivoDeVersaoAntiga(erro);

  useEffect(() => {
    // Se já recarregou há pouco e não resolveu, fica o botão.
    if (versaoAntiga) recarregarParaVersaoNova();
  }, [versaoAntiga]);

  return (
    <>
      <title>{`${t.titulo} · DRS`}</title>
      <Aviso
        titulo={versaoAntiga ? t.atualizando : t.titulo}
        acao={
          <button type="button" className={botao.primario} onClick={() => window.location.reload()}>
            {t.recarregar}
          </button>
        }
      >
        {versaoAntiga ? t.textoVersao : t.texto}
      </Aviso>
    </>
  );
}
