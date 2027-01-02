import { carroPorId, type FimDaCorridaDTO, nomeDaCategoria, nomeDoCarro } from '@drs/contracts';
import { useState } from 'react';
import { useIdioma, useTextos } from '../../shared/i18n/idioma';
import botao from '../../shared/ui/botao.module.css';
import { enderecoDoLado } from '../garagem/arquivos';
import { modeloDoCarro } from '../garagem/modelos';
import { AberturaDoBau } from '../oficina/AberturaDoBau';
import { Bau } from '../oficina/Bau';
import { useGaragemDePecas } from '../oficina/useGaragemDePecas';
import styles from './Corrida.module.css';

const TEXTOS = {
  pt: {
    subiu: (liga: string) => `Você subiu para a ${liga}!`,
    ganhou: (carro: string) => `${carro} agora é seu.`,
    abrir: 'Abrir baú de ouro',
    aberto: 'Baú de ouro aberto. Está tudo na sua conta!',
  },
  en: {
    subiu: (liga: string) => `You moved up to ${liga}!`,
    ganhou: (carro: string) => `The ${carro} is yours now.`,
    abrir: 'Open gold crate',
    aberto: 'Gold crate opened. It is all in your account!',
  },
};

/** A festa da liga nova: o carro dela e o baú de ouro, na mesma tela do resultado. */
export function SubiuDeLiga({
  liga,
  carro: id,
  abertura,
}: NonNullable<FimDaCorridaDTO['subiuDeLiga']>) {
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();
  const [bau, setBau] = useState<'fechado' | 'abrindo' | 'aberto'>('fechado');
  const carro = id ? carroPorId(id) : null;
  const { modelo, noCarro, ganhoDaCarta, equipar } = useGaragemDePecas();

  return (
    <div className={styles.subiuDeLiga}>
      <strong>{t.subiu(nomeDaCategoria(liga, idioma))}</strong>
      {carro && (
        <>
          <img
            src={enderecoDoLado(modeloDoCarro({ equipe: carro.regra, veiculo: carro.veiculo }))}
            alt=""
            width={1200}
            height={360}
          />
          <p>{t.ganhou(nomeDoCarro(carro, idioma))}</p>
        </>
      )}
      {bau === 'aberto' ? (
        <p>{t.aberto}</p>
      ) : (
        <button type="button" className={botao.primario} onClick={() => setBau('abrindo')}>
          <span className={styles.bauDaLiga}>
            <Bau tipo="ouro" />
          </span>
          {t.abrir}
        </button>
      )}
      {bau === 'abrindo' && (
        <AberturaDoBau
          bau="ouro"
          abertura={abertura}
          modelo={modelo}
          noCarro={noCarro}
          ganho={ganhoDaCarta}
          // Se não der para salvar, o botão continua ali para tentar de novo.
          aoEquipar={(carta) => void equipar(carta).catch(() => undefined)}
          restantes={0}
          aoAbrirOutro={() => undefined}
          aoFechar={() => setBau('aberto')}
        />
      )}
    </div>
  );
}
