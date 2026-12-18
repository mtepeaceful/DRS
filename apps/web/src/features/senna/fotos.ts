/**
 * Fotos do Wikimedia Commons com licença livre (CC0, CC BY, CC BY-SA). Cada
 * uma leva autor e licença na legenda, como as licenças pedem. Nada de logo
 * oficial: os carros dele entram como fotos, não em 3D.
 */
export interface FotoDoCommons {
  id: string;
  /** Nome do arquivo no Commons. */
  arquivo: string;
  /** A pasta do arquivo no servidor (a/ab), tirada do endereço original. */
  pasta: string;
  autor: string;
  licenca: 'CC0' | 'CC BY 2.0' | 'CC BY 4.0' | 'CC BY-SA 2.0' | 'CC BY-SA 4.0';
  /** Foto pequena (até 960 px): vai o arquivo original, sem miniatura. */
  pequena?: boolean;
}

const LICENCAS: Record<FotoDoCommons['licenca'], string> = {
  CC0: 'https://creativecommons.org/publicdomain/zero/1.0/',
  'CC BY 2.0': 'https://creativecommons.org/licenses/by/2.0/',
  'CC BY 4.0': 'https://creativecommons.org/licenses/by/4.0/',
  'CC BY-SA 2.0': 'https://creativecommons.org/licenses/by-sa/2.0/',
  'CC BY-SA 4.0': 'https://creativecommons.org/licenses/by-sa/4.0/',
};

const nomeNoEndereco = (arquivo: string) => encodeURIComponent(arquivo.replaceAll(' ', '_'));

/** 960 px é um dos tamanhos de miniatura que o Commons já guarda pronto. */
export function enderecoDaFoto(foto: FotoDoCommons) {
  const nome = nomeNoEndereco(foto.arquivo);
  return foto.pequena
    ? `https://upload.wikimedia.org/wikipedia/commons/${foto.pasta}/${nome}`
    : `https://upload.wikimedia.org/wikipedia/commons/thumb/${foto.pasta}/${nome}/960px-${nome}`;
}

export function paginaDaFoto(foto: FotoDoCommons) {
  return `https://commons.wikimedia.org/wiki/File:${nomeNoEndereco(foto.arquivo)}`;
}

export function enderecoDaLicenca(foto: FotoDoCommons) {
  return LICENCAS[foto.licenca];
}

export const RETRATO: FotoDoCommons = {
  id: 'retrato',
  arquivo: 'Ayrton Senna (close 3x4 cropped).jpg',
  pasta: '9/91',
  pequena: true,
  autor: 'Instituto Ayrton Senna',
  licenca: 'CC BY 2.0',
};

export const FOTOS_DA_CARREIRA = {
  kart: {
    id: 'kart',
    arquivo: 'Ayrton Senna Karting.jpg',
    pasta: '3/37',
    pequena: true,
    autor: 'Instituto Ayrton Senna',
    licenca: 'CC BY 2.0',
  },
  formulaFord: {
    id: 'formula-ford',
    arquivo: 'Ayrton Senna Beginning - Formula Ford 1981, Van Diemen.jpg',
    pasta: 'd/db',
    pequena: true,
    autor: 'Instituto Ayrton Senna',
    licenca: 'CC BY 2.0',
  },
  monaco: {
    id: 'monaco-1992',
    arquivo: 'Senna 1992 Monaco cropped 2.jpg',
    pasta: '3/3b',
    pequena: true,
    autor: 'Minerva97',
    licenca: 'CC BY-SA 4.0',
  },
  podio: {
    id: 'podio-1989',
    arquivo: 'Ayrton Senna 1989 Belgian GP podium (cropped).jpg',
    pasta: 'f/f2',
    pequena: true,
    autor: 'madagascarica',
    licenca: 'CC BY 2.0',
  },
} satisfies Record<string, FotoDoCommons>;

export interface CarroDoSenna {
  foto: FotoDoCommons;
  carro: string;
  equipe: string;
  anos: string;
}

export const CARROS_DO_SENNA: CarroDoSenna[] = [
  {
    carro: 'Toleman TG184',
    equipe: 'Toleman',
    anos: '1984',
    foto: {
      id: 'tg184',
      arquivo: 'Toleman-Hart TG184 (1984) (55670246117).jpg',
      pasta: 'a/a1',
      autor: 'Charles',
      licenca: 'CC0',
    },
  },
  {
    carro: 'Lotus 97T',
    equipe: 'Lotus',
    anos: '1985',
    foto: {
      id: '97t',
      arquivo: 'Lotus 97T 1985.jpg',
      pasta: 'e/e6',
      autor: 'Calreyn88',
      licenca: 'CC BY-SA 4.0',
    },
  },
  {
    carro: 'McLaren MP4/4',
    equipe: 'McLaren',
    anos: '1988',
    foto: {
      id: 'mp4-4',
      arquivo: '1988 McLaren MP4-4 1.jpg',
      pasta: 'b/b2',
      autor: 'Calreyn88',
      licenca: 'CC0',
    },
  },
  {
    carro: 'McLaren MP4/5B',
    equipe: 'McLaren',
    anos: '1990',
    foto: {
      id: 'mp4-5b',
      arquivo: 'McLaren MP4-5B-07.jpg',
      pasta: 'e/ec',
      autor: 'Calreyn88',
      licenca: 'CC BY-SA 4.0',
    },
  },
  {
    carro: 'McLaren MP4/7A',
    equipe: 'McLaren',
    anos: '1992',
    foto: {
      id: 'mp4-7a',
      arquivo: '1992 McLaren MP4 7A HCC22.jpg',
      pasta: '3/39',
      autor: 'MrWalkr',
      licenca: 'CC BY-SA 4.0',
    },
  },
  {
    carro: 'McLaren MP4/8',
    equipe: 'McLaren',
    anos: '1993',
    foto: {
      id: 'mp4-8',
      arquivo:
        'McLaren MP4-8 at Copse during practice for the 1993 British Grand Prix (33645897306).jpg',
      pasta: '4/47',
      autor: 'Martin Lee',
      licenca: 'CC BY-SA 2.0',
    },
  },
  {
    carro: 'Williams FW16',
    equipe: 'Williams',
    anos: '1994',
    foto: {
      id: 'fw16',
      arquivo: 'Williams FW16 1994.jpg',
      pasta: '6/64',
      autor: 'Calreyn88',
      licenca: 'CC BY 4.0',
    },
  },
];
