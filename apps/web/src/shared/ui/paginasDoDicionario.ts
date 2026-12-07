import { useTextos } from '../i18n/idioma';

/** As páginas do dicionário da F1, no menu lateral, no botão Dicionário e no menu do celular. */
export const TEXTOS = {
  pt: {
    titulo: 'Dicionário da F1',
    botao: 'Dicionário',
    paginas: [
      { para: '/glossario', nome: 'Glossário' },
      { para: '/circuitos', nome: 'Circuitos' },
      { para: '/historia/pilotos', nome: 'Pilotos da história' },
      { para: '/historia/carros', nome: 'Evolução dos carros' },
      { para: '/carro', nome: 'O carro por dentro' },
      { para: '/volante', nome: 'O volante por dentro' },
      { para: '/historia/drs', nome: 'A história do DRS' },
      { para: '/garagem', nome: 'Garagem com peças' },
      { para: '/classificacao', nome: 'Campeonato' },
      { para: '/comparar', nome: 'Comparar pilotos' },
    ],
  },
  en: {
    titulo: 'F1 dictionary',
    botao: 'Dictionary',
    paginas: [
      { para: '/glossario', nome: 'Glossary' },
      { para: '/circuitos', nome: 'Circuits' },
      { para: '/historia/pilotos', nome: 'Drivers in history' },
      { para: '/historia/carros', nome: 'How the cars evolved' },
      { para: '/carro', nome: 'Inside the car' },
      { para: '/volante', nome: 'Inside the steering wheel' },
      { para: '/historia/drs', nome: 'The story of DRS' },
      { para: '/garagem', nome: 'Garage with parts' },
      { para: '/classificacao', nome: 'Championship' },
      { para: '/comparar', nome: 'Compare drivers' },
    ],
  },
};

export function usePaginasDoDicionario() {
  return useTextos(TEXTOS).paginas;
}
