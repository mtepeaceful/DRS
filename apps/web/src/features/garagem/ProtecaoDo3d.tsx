import { useTextos } from '../../shared/i18n/idioma';
import { escolhaDeQualidade, type EscolhaDeQualidade } from './nivel-do-3d';
import type { ProtecaoDo3d } from './protecao-do-3d';
import styles from './ProtecaoDo3d.module.css';

const TEXTOS = {
  pt: {
    qualidade: 'Qualidade do 3D',
    opcoes: {
      automatica: 'Automática',
      leve: 'Leve',
      medio: 'Média',
      maximo: 'Máxima',
    },
    caiu: 'O 3D pesou demais neste aparelho da última vez. Mostrando a foto do carro.',
    perdeu: 'A placa de vídeo não aguentou o 3D. Mostrando a foto do carro.',
    verLeve: 'Ver em 3D leve',
  },
  en: {
    qualidade: '3D quality',
    opcoes: {
      automatica: 'Automatic',
      leve: 'Light',
      medio: 'Medium',
      maximo: 'Maximum',
    },
    caiu: 'The 3D was too heavy for this device last time. Showing a photo of the car.',
    perdeu: 'The graphics card could not handle the 3D. Showing a photo of the car.',
    verLeve: 'View in light 3D',
  },
};

const ESCOLHAS: EscolhaDeQualidade[] = ['automatica', 'leve', 'medio', 'maximo'];

/** O aviso por cima da foto, com o botão do 3D leve. */
export function AvisoDaFoto({ protecao }: { protecao: ProtecaoDo3d }) {
  const t = useTextos(TEXTOS);

  return (
    <div className={styles.aviso} role="status">
      <p>{protecao.motivo === 'perdeu' ? t.perdeu : t.caiu}</p>
      <button type="button" className={styles.botao} onClick={protecao.verEm3dLeve}>
        {t.verLeve}
      </button>
    </div>
  );
}

/** A escolha da qualidade, no canto do palco. */
export function EscolhaDaQualidade({ protecao }: { protecao: ProtecaoDo3d }) {
  const t = useTextos(TEXTOS);

  return (
    <label
      className={styles.escolha}
      // O palco gira o carro ao arrastar: a escolha não pode virar arrasto.
      onPointerDown={(evento) => evento.stopPropagation()}
    >
      <span className={styles.rotulo}>{t.qualidade}</span>
      <select
        value={escolhaDeQualidade()}
        onChange={(evento) => protecao.trocarQualidade(evento.target.value as EscolhaDeQualidade)}
      >
        {ESCOLHAS.map((escolha) => (
          <option key={escolha} value={escolha}>
            {t.opcoes[escolha]}
          </option>
        ))}
      </select>
    </label>
  );
}
