import { fichaDoCarro, LIMITE_DE_CARROS } from '@drs/contracts';
import { useId, useState } from 'react';
import { Link } from 'react-router';
import { useTextos } from '../../shared/i18n/idioma';
import botao from '../../shared/ui/botao.module.css';
import { type EquipeDaGaragem, type Montagem, equipePorId } from './catalogo';
import { carroDaMontagem, parametrosDoCarro, useMeusCarros } from './meus-carros';
import styles from './MontagemPage.module.css';

const TEXTOS = {
  pt: {
    titulo: 'Minha garagem',
    resumo: `Guarde até ${LIMITE_DE_CARROS} carros e escolha um para expor no seu perfil. Eles ficam salvos neste navegador.`,
    nome: 'Nome do carro',
    vaga: (numero: number) => `Vaga ${numero}`,
    livre: 'Livre',
    nota: (nota: number) => `nota ${nota}`,
    exposto: 'Exposto',
    guardar: 'Guardar aqui',
    trocar: 'Trocar por este',
    abrir: 'Abrir',
    expor: 'Expor',
    tirar: 'Tirar',
    guardado: (nome: string, numero: number) => `${nome} guardado na vaga ${numero}.`,
    verPerfil: 'Ver meu carro exposto',
  },
  en: {
    titulo: 'My garage',
    resumo: `Keep up to ${LIMITE_DE_CARROS} cars and pick one to show on your profile. They are saved in this browser.`,
    nome: 'Car name',
    vaga: (numero: number) => `Slot ${numero}`,
    livre: 'Empty',
    nota: (nota: number) => `rating ${nota}`,
    exposto: 'On show',
    guardar: 'Keep here',
    trocar: 'Replace with this one',
    abrir: 'Open',
    expor: 'Show',
    tirar: 'Remove',
    guardado: (nome: string, numero: number) => `${nome} kept in slot ${numero}.`,
    verPerfil: 'See my car on show',
  },
};

interface Props {
  equipe: EquipeDaGaragem;
  montagem: Montagem;
  tinta: string | null;
  volante: string | null;
}

/** As vagas da pessoa: guardar o carro montado, abrir um guardado e escolher o exposto. */
export function MinhaGaragem({ equipe, montagem, tinta, volante }: Props) {
  const t = useTextos(TEXTOS);
  const idDoNome = useId();
  const [nome, setNome] = useState('');
  const [aviso, setAviso] = useState('');
  const { vagas, exposto, guardar, expor, tirar } = useMeusCarros();

  return (
    <section className={styles.minhaGaragem} aria-labelledby={`${idDoNome}-titulo`}>
      <h2 id={`${idDoNome}-titulo`} className={styles.legenda}>
        {t.titulo}
      </h2>
      <p className={styles.descricao}>{t.resumo}</p>
      <label htmlFor={idDoNome} className={styles.rotulo}>
        {t.nome}
      </label>
      <input
        id={idDoNome}
        className={styles.campoDoNome}
        value={nome}
        maxLength={30}
        placeholder={equipe.nome}
        onChange={(evento) => setNome(evento.target.value)}
      />
      <ul className={styles.vagas}>
        {vagas.map((carro, indice) => {
          const ficha = carro ? fichaDoCarro(carro) : null;
          const dona = carro ? equipePorId(carro.base.equipe) : null;
          return (
            <li key={indice} className={styles.vaga}>
              <span className={styles.nomeDaVaga}>
                <span className={styles.numeroDaVaga}>{t.vaga(indice + 1)}</span>
                {carro ? (
                  <>
                    <span
                      className={styles.amostra}
                      aria-hidden="true"
                      style={{ background: dona?.cor }}
                    />
                    {carro.nome}
                    {ficha && <span className={styles.preco}> · {t.nota(ficha.nota)}</span>}
                    {exposto === indice && <span className={styles.selo}>{t.exposto}</span>}
                  </>
                ) : (
                  <span className={styles.preco}>{t.livre}</span>
                )}
              </span>
              <span className={styles.acoesDaVaga}>
                <button
                  type="button"
                  className={botao.secundario}
                  aria-label={`${carro ? t.trocar : t.guardar} · ${t.vaga(indice + 1)}`}
                  onClick={() => {
                    const novo = carroDaMontagem(nome, equipe, montagem, tinta, volante);
                    guardar(indice, novo);
                    setAviso(t.guardado(novo.nome, indice + 1));
                  }}
                >
                  {carro ? t.trocar : t.guardar}
                </button>
                {carro && (
                  <>
                    <Link
                      to={`/garagem?${parametrosDoCarro(carro).toString()}`}
                      className={botao.secundario}
                      aria-label={`${t.abrir} ${carro.nome}`}
                    >
                      {t.abrir}
                    </Link>
                    {exposto !== indice && (
                      <button
                        type="button"
                        className={botao.secundario}
                        aria-label={`${t.expor} ${carro.nome}`}
                        onClick={() => expor(indice)}
                      >
                        {t.expor}
                      </button>
                    )}
                    <button
                      type="button"
                      className={botao.secundario}
                      aria-label={`${t.tirar} ${carro.nome}`}
                      onClick={() => tirar(indice)}
                    >
                      {t.tirar}
                    </button>
                  </>
                )}
              </span>
            </li>
          );
        })}
      </ul>
      <p className={styles.dica} role="status">
        {aviso}
      </p>
      {exposto !== null && (
        <Link to="/meu-carro" className={styles.saibaMais}>
          {t.verPerfil} →
        </Link>
      )}
    </section>
  );
}
