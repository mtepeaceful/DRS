import { useState } from 'react';
import { enderecoDoLado } from './arquivos';
import type { ModeloDoSite } from './modelos';
import {
  abrirLeveDepoisDaQueda,
  caiuAntes,
  escolherQualidade,
  type EscolhaDeQualidade,
} from './nivel-do-3d';

/**
 * O que protege o navegador do palco 3D: se ele caiu com o 3D aberto na
 * visita anterior, ou se a placa de vídeo desistiu agora, o palco mostra a
 * foto do carro e um botão para abrir o 3D leve. `versao` muda sempre que o
 * 3D precisa ser montado de novo (qualidade trocada).
 */
export function useProtecaoDo3d() {
  const [motivo, setMotivo] = useState<'caiu' | 'perdeu' | null>(() =>
    caiuAntes() ? 'caiu' : null,
  );
  const [versao, setVersao] = useState(0);

  return {
    soFoto: motivo !== null,
    motivo,
    versao,
    aoPerderAPlaca: () => setMotivo('perdeu'),
    verEm3dLeve: () => {
      abrirLeveDepoisDaQueda();
      setMotivo(null);
      setVersao((v) => v + 1);
    },
    trocarQualidade: (escolha: EscolhaDeQualidade) => {
      escolherQualidade(escolha);
      setMotivo(null);
      setVersao((v) => v + 1);
    },
  };
}

export type ProtecaoDo3d = ReturnType<typeof useProtecaoDo3d>;

/** Fundo do palco quando só a foto aparece. */
export function fotoFixa(modelo: ModeloDoSite) {
  return { backgroundImage: `url(${enderecoDoLado(modelo)})` };
}
