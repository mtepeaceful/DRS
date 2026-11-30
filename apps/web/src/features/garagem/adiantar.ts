import { baixarLeve, conexaoBoa, enderecoDoLado, quandoParado } from './arquivos';
import { useEffect, useState } from 'react';
import { desenhoPorSoftware, quandoO3dPuderComecar, temWebgl } from './suporte';
import type { ModeloDoSite } from './modelos';

/**
 * Downloads adiantados dos carros 3D. Nada aqui importa o three.js: as páginas
 * chamam estas funções antes de o 3D começar, para o carro e o motor 3D
 * descerem ao mesmo tempo, ou antes de a pessoa escolher uma equipe.
 */

/** A versão leve do carro, sem esperar o three.js. Erros ficam para depois. */
export function adiantarCarro(modelo: ModeloDoSite) {
  void baixarLeve(modelo).catch(() => undefined);
}

/**
 * Para o palco que acabou de abrir. Com placa de vídeo, o 3D começa na hora e
 * o carro desce junto com o motor 3D. Sem ela, o 3D só começa quando a pessoa
 * mexe na página, e o download espera por isso para não atrasar a abertura.
 */
export function adiantarCarroDoPalco(modelo: ModeloDoSite) {
  if (!desenhoPorSoftware()) {
    adiantarCarro(modelo);
  }
}

/**
 * Quando o palco começa: lê a versão leve junto com o motor 3D (as duas
 * coisas ao mesmo tempo), para o carro estar pronto quando a cena abrir.
 */
export function lerCarro(modelo: ModeloDoSite) {
  void import('./modelo')
    .then(({ carregarModelo }) => carregarModelo(modelo, 'leve'))
    .catch(() => undefined);
}

const SINAIS_DE_USO = ['pointerdown', 'pointermove', 'keydown', 'scroll', 'touchstart'];

/**
 * Espera a pessoa começar a usar a página (mexer o mouse, rolar, tocar) e o
 * navegador ficar parado. Assim os downloads adiantados nunca disputam a
 * rede e o processador com a abertura da página.
 */
function quandoAPessoaUsar(tarefa: () => void, esperaMs = 0) {
  const aoUsar = () => {
    for (const sinal of SINAIS_DE_USO) {
      window.removeEventListener(sinal, aoUsar);
    }
    setTimeout(() => quandoParado(tarefa), esperaMs);
  };
  for (const sinal of SINAIS_DE_USO) {
    window.addEventListener(sinal, aoUsar, { passive: true });
  }
}

/**
 * Leve e completa, quando a pessoa aponta para uma equipe (mouse por cima,
 * dedo encostando ou foco do teclado). Até o clique, o carro já está aqui.
 */
export function adiantarEquipe(modelo: ModeloDoSite) {
  adiantarCarro(modelo);

  if (conexaoBoa()) {
    void import('./modelo')
      .then(({ carregarModelo }) => carregarModelo(modelo, 'completo'))
      .catch(() => undefined);
  }
}

/**
 * Para o mouse: só adianta se ele parar um instante em cima da equipe, e não
 * quando só passa por ela a caminho de outra. Devolve a função que cancela.
 */
export function adiantarSeParar(modelo: ModeloDoSite) {
  adiantarCarro(modelo);
  const espera = setTimeout(() => adiantarEquipe(modelo), 120);
  return () => clearTimeout(espera);
}

/**
 * As versões leves de vários carros, uma de cada vez, com o navegador parado.
 * Começa 3 s depois de a pessoa usar a página, para o carro que está no palco
 * descer primeiro.
 */
export function adiantarVarios(modelos: readonly ModeloDoSite[]) {
  if (import.meta.env.MODE === 'test' || !conexaoBoa()) {
    return;
  }

  const fila = [...new Set(modelos)];
  const proximo = () => {
    const modelo = fila.shift();
    if (modelo) {
      void baixarLeve(modelo)
        .catch(() => undefined)
        .then(() => quandoParado(proximo));
    }
  };
  quandoAPessoaUsar(proximo, 3000);
}

let adiantado = false;

/**
 * Em qualquer página, depois que a pessoa começou a usá-la, baixa o motor 3D
 * e os carros que abrem primeiro na garagem e no explicador. Quem chega no
 * 3D depois encontra tudo pronto.
 */
export function adiantarO3d(primeiros: readonly ModeloDoSite[]) {
  if (adiantado || import.meta.env.MODE === 'test' || !conexaoBoa()) {
    return;
  }
  adiantado = true;

  quandoAPessoaUsar(() => {
    if (!temWebgl()) {
      return;
    }
    void import('./cena').catch(() => undefined);
    adiantarVarios(primeiros);
  });
}

/**
 * A foto de lado do carro no fundo do palco, até o 3D desenhar o carro por
 * cima (uma imagem de ~45 KB). Com placa de vídeo aparece na hora; sem ela,
 * quando o 3D começa, para não pesar na abertura da página.
 */
export function useFotoNoPalco(modelo: ModeloDoSite) {
  const [mostrar, setMostrar] = useState(() => !desenhoPorSoftware());

  useEffect(() => {
    if (!mostrar) {
      void quandoO3dPuderComecar().then(() => setMostrar(true));
    }
  }, [mostrar]);

  return mostrar ? { backgroundImage: `url(${enderecoDoLado(modelo)})` } : undefined;
}
