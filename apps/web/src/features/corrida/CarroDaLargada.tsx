import { type CarroMontadoDTO, type Composto, fichaComInventario } from '@drs/contracts';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useTextos } from '../../shared/i18n/idioma';
import { FotoDoCarro } from '../garagem/FotoDoCarro';
import { preferePoucoMovimento, temWebgl } from '../garagem/suporte';
import { equipePorId } from '../montagem/catalogo';
import { montagemDoCarro, parametrosDoCarro } from '../montagem/meus-carros';
import { useCarteira } from '../montagem/loja';
import { Montagem3D } from '../montagem/Montagem3D';
import { pinturaDe } from '../montagem/pintura-do-carro';
import styles from './Corrida.module.css';

const TEXTOS = {
  pt: {
    nota: 'nota',
    acerto: 'Acerto',
    dosEngenheiros: 'dos engenheiros, para cada pista',
    meu: (asa: number, altura: number, suspensao: number) =>
      `asa ${asa} · altura ${altura} · suspensão ${suspensao}`,
    mudar: 'Mudar na garagem',
    travado: '🔒 travado na carreira',
    descricao: (nome: string, equipe: string) => `${nome}, carro montado sobre a ${equipe}.`,
  },
  en: {
    nota: 'rating',
    acerto: 'Setup',
    dosEngenheiros: 'by the engineers, for each track',
    meu: (asa: number, altura: number, suspensao: number) =>
      `wing ${asa} · height ${altura} · suspension ${suspensao}`,
    mudar: 'Change in the garage',
    travado: '🔒 locked for the career',
    descricao: (nome: string, equipe: string) => `${nome}, a car built on the ${equipe}.`,
  },
};

/** O carro escolhido para a largada, grande, em 3D com a pintura (ou a foto, sem 3D). */
export function CarroDaLargada({
  carro,
  vaga,
  travado = false,
  pneu,
}: {
  carro: CarroMontadoDTO;
  vaga: number;
  /** O carro da carreira: não muda na garagem. */
  travado?: boolean;
  /** O pneu da largada: a faixa no carro muda junto com a escolha. */
  pneu?: Composto;
}) {
  const t = useTextos(TEXTOS);
  const [com3d] = useState(temWebgl);
  const [girando, setGirando] = useState(() => !preferePoucoMovimento());
  const lido = useMemo(() => montagemDoCarro(carro), [carro]);
  const inventario = useCarteira()?.inventario ?? null;
  const ficha = fichaComInventario(carro, inventario);
  const equipe = equipePorId(carro.base.equipe);
  // Um carro da coleção não é da equipe que empresta as regras a ele.
  const daColecao = carro.carro !== undefined;
  const pintura =
    lido &&
    pinturaDe(
      lido.equipe,
      lido.montagem,
      lido.tinta,
      lido.volante,
      lido.decalques,
      carro.carro,
      carro.kit,
      null,
      pneu,
    );
  const acerto = carro.acerto;

  return (
    <div className={styles.carroDaLargada}>
      {pintura &&
        (com3d ? (
          <Montagem3D
            pintura={pintura}
            girando={girando}
            descricao={daColecao ? carro.nome : t.descricao(carro.nome, equipe?.nome ?? '')}
            aoFicarParado={() => setGirando(false)}
            className={styles.palcoDaLargada}
          />
        ) : (
          <div className={styles.fotoDaLargada}>
            <FotoDoCarro modelo={pintura.modelo} />
          </div>
        ))}
      <div className={styles.fichaDaLargada}>
        <span className={styles.faixaDaEquipe} style={{ background: equipe?.cor }} />
        <div>
          <p className={styles.nomeDoCarro}>{carro.nome}</p>
          <p className={styles.detalhe}>
            {!daColecao && `${equipe?.nome ?? ''} · `}
            {t.acerto}:{' '}
            {acerto ? t.meu(acerto.asa, acerto.altura, acerto.suspensao) : t.dosEngenheiros}
            {travado ? (
              <>
                {' · '}
                {t.travado}
              </>
            ) : (
              <>
                {' · '}
                <Link
                  to={daColecao ? '/colecao' : `/garagem?${parametrosDoCarro(carro).toString()}`}
                  state={{ vaga, aba: 'acerto' }}
                  className={styles.link}
                >
                  {t.mudar} →
                </Link>
              </>
            )}
          </p>
        </div>
        {ficha && (
          <p className={styles.notaDaLargada}>
            <strong>{ficha.nota}</strong>
            <span>{t.nota}</span>
          </p>
        )}
      </div>
    </div>
  );
}
