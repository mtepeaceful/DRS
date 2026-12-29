import { useEffect, useRef, useState } from 'react';
import { useTextos } from '../../shared/i18n/idioma';
import type { Angulo, Fundo, Garagem } from '../garagem/cena';
import styles from './MontagemPage.module.css';

const TEXTOS = {
  pt: {
    titulo: 'Modo foto',
    angulo: 'Ângulo',
    angulos: {
      'tres-quartos': '3/4',
      lado: 'Lado',
      frente: 'Frente',
      traseira: 'Traseira',
      cima: 'De cima',
    },
    fundo: 'Fundo',
    fundos: { estudio: 'Estúdio', claro: 'Claro', transparente: 'Sem fundo' },
    baixar: 'Baixar foto',
    baixando: 'Preparando…',
    pronta: 'Foto baixada.',
    falhou: 'Não deu para tirar a foto. Espere o carro carregar e tente de novo.',
    sair: 'Sair do modo foto',
    dica: 'Arraste para girar e use a roda do mouse ou dois dedos para aproximar.',
  },
  en: {
    titulo: 'Photo mode',
    angulo: 'Angle',
    angulos: {
      'tres-quartos': '3/4',
      lado: 'Side',
      frente: 'Front',
      traseira: 'Rear',
      cima: 'Top',
    },
    fundo: 'Background',
    fundos: { estudio: 'Studio', claro: 'Light', transparente: 'None' },
    baixar: 'Download photo',
    baixando: 'Preparing…',
    pronta: 'Photo downloaded.',
    falhou: 'Could not take the photo. Wait for the car to load and try again.',
    sair: 'Leave photo mode',
    dica: 'Drag to rotate, and use the mouse wheel or two fingers to zoom.',
  },
};

/** Os ângulos da foto (o da vitrine é só da tela de pintura e adesivos). */
type AnguloDaFoto = Exclude<Angulo, 'vitrine' | 'banco' | 'capacete'>;

const ANGULOS: AnguloDaFoto[] = ['tres-quartos', 'lado', 'frente', 'traseira', 'cima'];
const FUNDOS: Fundo[] = ['estudio', 'claro', 'transparente'];

/** O que vai atrás do carro na foto baixada (o palco 3D é transparente). */
const PINTAR_FUNDO: Record<Fundo, ((contexto: CanvasRenderingContext2D) => void) | null> = {
  estudio: (contexto) => {
    const { width: largura, height: altura } = contexto.canvas;
    const luz = contexto.createRadialGradient(
      largura / 2,
      0,
      0,
      largura / 2,
      0,
      Math.max(largura, altura) * 0.8,
    );
    luz.addColorStop(0, '#26262b');
    luz.addColorStop(1, '#0a0a0b');
    contexto.fillStyle = luz;
    contexto.fillRect(0, 0, largura, altura);
  },
  claro: (contexto) => {
    const { width: largura, height: altura } = contexto.canvas;
    const luz = contexto.createLinearGradient(0, 0, 0, altura);
    luz.addColorStop(0, '#f4f4f1');
    luz.addColorStop(1, '#d9d9d4');
    contexto.fillStyle = luz;
    contexto.fillRect(0, 0, largura, altura);
  },
  transparente: null,
};

function nomeDoArquivo(texto: string) {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

const FONTE_DA_ASSINATURA = '"Archivo Variable", Archivo, system-ui, sans-serif';

/** A assinatura usa a Archivo de largura normal, que só esta tela baixa. */
async function carregarFonteDaAssinatura() {
  try {
    await document.fonts.load(`800 20px ${FONTE_DA_ASSINATURA}`);
  } catch {
    // Sem a fonte, a assinatura sai com a do aparelho.
  }
}

/** Monta a foto final: fundo, carro e a assinatura no canto. */
function montarFoto(carro: HTMLCanvasElement, fundo: Fundo, legenda: string) {
  const foto = document.createElement('canvas');
  foto.width = carro.width;
  foto.height = carro.height;
  const contexto = foto.getContext('2d');
  if (!contexto) {
    return carro;
  }
  PINTAR_FUNDO[fundo]?.(contexto);
  contexto.drawImage(carro, 0, 0);

  const tamanho = Math.round(foto.height * 0.026);
  contexto.font = `800 ${tamanho}px ${FONTE_DA_ASSINATURA}`;
  contexto.fillStyle = fundo === 'claro' ? 'rgb(10 10 11 / 0.7)' : 'rgb(242 242 238 / 0.75)';
  contexto.textBaseline = 'bottom';
  contexto.fillText(legenda, tamanho * 1.4, foto.height - tamanho * 1.2);
  return foto;
}

interface Props {
  garagem: Garagem | null;
  /** "DRS · Audi · Piso Paulista": vai no canto da foto e no nome do arquivo. */
  legenda: string;
  fundo: Fundo;
  aoMudarFundo: (fundo: Fundo) => void;
  aoSair: () => void;
}

/**
 * A barra do modo foto, por cima do palco em tela cheia: ângulos prontos,
 * fundo e o botão de baixar a foto em alta resolução.
 */
export function ModoFoto({ garagem, legenda, fundo, aoMudarFundo, aoSair }: Props) {
  const t = useTextos(TEXTOS);
  const [angulo, setAngulo] = useState<AnguloDaFoto>('tres-quartos');
  const [situacao, setSituacao] = useState<'parada' | 'baixando' | 'pronta' | 'falhou'>('parada');
  const primeiroBotao = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    garagem?.vista('tres-quartos');
    primeiroBotao.current?.focus();
    void carregarFonteDaAssinatura();
  }, [garagem]);

  useEffect(() => {
    garagem?.fundo(fundo);
  }, [garagem, fundo]);

  // Esc sai, e a página por trás não rola enquanto o palco cobre a tela.
  useEffect(() => {
    const aoTeclar = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') {
        aoSair();
      }
    };
    const rolagem = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    window.addEventListener('keydown', aoTeclar);
    return () => {
      document.documentElement.style.overflow = rolagem;
      window.removeEventListener('keydown', aoTeclar);
    };
  }, [aoSair]);

  async function baixar() {
    const carro = garagem?.fotografar();
    if (!carro) {
      setSituacao('falhou');
      return;
    }
    setSituacao('baixando');
    await carregarFonteDaAssinatura();
    montarFoto(carro, fundo, legenda).toBlob((arquivo) => {
      if (!arquivo) {
        setSituacao('falhou');
        return;
      }
      const endereco = URL.createObjectURL(arquivo);
      const link = document.createElement('a');
      link.href = endereco;
      link.download = `${nomeDoArquivo(`${legenda} ${angulo}`)}.png`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(endereco), 1000);
      setSituacao('pronta');
    }, 'image/png');
  }

  return (
    <div className={styles.barraDaFoto} role="dialog" aria-label={t.titulo}>
      <div className={styles.grupoDaFoto} role="group" aria-label={t.angulo}>
        {ANGULOS.map((item, indice) => (
          <button
            key={item}
            ref={indice === 0 ? primeiroBotao : undefined}
            type="button"
            className={styles.opcaoDaFoto}
            aria-pressed={angulo === item}
            onClick={() => {
              setAngulo(item);
              garagem?.vista(item);
            }}
          >
            {t.angulos[item]}
          </button>
        ))}
      </div>
      <div className={styles.grupoDaFoto} role="group" aria-label={t.fundo}>
        {FUNDOS.map((item) => (
          <button
            key={item}
            type="button"
            className={styles.opcaoDaFoto}
            aria-pressed={fundo === item}
            onClick={() => aoMudarFundo(item)}
          >
            {t.fundos[item]}
          </button>
        ))}
      </div>
      <div className={styles.grupoDaFoto}>
        <button
          type="button"
          className={styles.baixarFoto}
          disabled={situacao === 'baixando'}
          onClick={() => void baixar()}
        >
          {situacao === 'baixando' ? t.baixando : t.baixar}
        </button>
        <button type="button" className={styles.opcaoDaFoto} onClick={aoSair}>
          {t.sair}
        </button>
      </div>
      <p className={styles.dicaDaFoto} role="status">
        {situacao === 'pronta' ? t.pronta : situacao === 'falhou' ? t.falhou : t.dica}
      </p>
    </div>
  );
}
