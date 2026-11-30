import { useTextos } from '../i18n/idioma';
import styles from './SeloDeCampeao.module.css';

const TEXTOS = {
  pt: {
    piloto: (ano: number) => `Campeão ${ano}`,
    equipe: (ano: number) => `Campeã ${ano}`,
    descricaoDoPiloto: (ano: number) => `Campeão mundial de pilotos de ${ano}`,
    descricaoDaEquipe: (ano: number) => `Campeã mundial de construtores de ${ano}`,
  },
  en: {
    piloto: (ano: number) => `${ano} Champion`,
    equipe: (ano: number) => `${ano} Champions`,
    descricaoDoPiloto: (ano: number) => `${ano} Drivers’ World Champion`,
    descricaoDaEquipe: (ano: number) => `${ano} Constructors’ World Champions`,
  },
};

/** A estrela do selo, desenhada em linha fina para ficar discreta. */
export function EstrelaDeCampeao({ className }: { className?: string | undefined }) {
  return (
    <svg className={className} viewBox="0 0 12 12" aria-hidden="true" focusable="false">
      <path d="M6 .9l1.5 3.3 3.6.4-2.7 2.4.8 3.6L6 8.8l-3.2 1.8.8-3.6L.9 4.6l3.6-.4z" />
    </svg>
  );
}

/** Selo pequeno e dourado ao lado do nome de quem venceu o campeonato. */
export function SeloDeCampeao({ ano, tipo }: { ano: number; tipo: 'piloto' | 'equipe' }) {
  const t = useTextos(TEXTOS);
  const descricao = tipo === 'piloto' ? t.descricaoDoPiloto(ano) : t.descricaoDaEquipe(ano);

  return (
    <span className={styles.selo} title={descricao}>
      <EstrelaDeCampeao className={styles.estrela} />
      <span aria-hidden="true">{tipo === 'piloto' ? t.piloto(ano) : t.equipe(ano)}</span>
      <span className="apenas-leitor">{descricao}</span>
    </span>
  );
}

/** Linha dourada abaixo do nome, nas páginas de perfil de quem venceu o campeonato. */
export function LinhaDeCampeao({
  ano,
  tipo,
  className,
}: {
  ano: number;
  tipo: 'piloto' | 'equipe';
  className?: string | undefined;
}) {
  const t = useTextos(TEXTOS);

  return (
    <p className={[styles.linha, className].filter(Boolean).join(' ')}>
      <EstrelaDeCampeao className={styles.estrela} />
      {tipo === 'piloto' ? t.descricaoDoPiloto(ano) : t.descricaoDaEquipe(ano)}
    </p>
  );
}
