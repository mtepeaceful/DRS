import { type GiroDTO, pilotoDe } from '@drs/contracts';
import { type CSSProperties, useRef, useState } from 'react';
import { useTextos } from '../../shared/i18n/idioma';
import { useUsuario } from '../conta/api';
import { useMensagemDaConta } from '../conta/mensagens';
import { useCarteira } from '../montagem/loja';
import { CartaoVip } from '../perfil/CartaoVip';
import { useMeuVisual } from '../perfil/useMeuVisual';
import { EscolherVisual, TituloDoPerfil } from '../perfil/VisualDoPerfil';
import { type AcaoDiaria, useAcaoDiaria } from './api';
import { AreasDoJogo } from './AreasDoJogo';
import { ConviteDosBaus } from './AtalhoDosBaus';
import { FUNDO_DA_GARAGEM } from './cartas';
import areas from './Areas.module.css';
import styles from './Oficina.module.css';
import { GiroDaRoleta, Pilotos } from './Pilotos';

const TEXTOS = {
  pt: { titulo: 'Meu piloto', subtitulo: 'Atributos, tokens, roleta, título e borda.' },
  en: { titulo: 'My driver', subtitulo: 'Skills, tokens, wheel, title and border.' },
};

/** O piloto da pessoa numa tela só dele: atributos, tokens e a roleta. */
export function MeuPilotoPage() {
  const t = useTextos(TEXTOS);
  const mensagem = useMensagemDaConta();
  const usuario = useUsuario();
  const carteira = useCarteira();
  const acaoDiaria = useAcaoDiaria();
  const meuVisual = useMeuVisual(Boolean(usuario.data));
  const [erro, setErro] = useState<unknown>(null);
  /** O giro da roleta na tela (null dentro dele: o servidor ainda sorteia). */
  const [roleta, setRoleta] = useState<{ id: number; giro: GiroDTO | null } | null>(null);
  const contador = useRef(0);

  async function agir(acao: AcaoDiaria) {
    contador.current += 1;
    const id = contador.current;
    setErro(null);
    if (acao.acao === 'girar') setRoleta({ id, giro: null });
    try {
      const { giro } = await acaoDiaria.mutateAsync(acao);
      if (giro) setRoleta({ id, giro });
    } catch (falha) {
      setRoleta(null);
      setErro(falha);
    }
  }

  return (
    <div
      className={`${styles.pagina} ${areas.pagina}`}
      style={{ '--fundo-da-garagem': `url(${FUNDO_DA_GARAGEM})` } as CSSProperties}
    >
      <title>{`${t.titulo} · DRS`}</title>
      <AreasDoJogo />
      <div className={areas.tela}>
        <header className={areas.cabecalho}>
          <h1>{t.titulo}</h1>
          <p>{t.subtitulo}</p>
        </header>
        {erro !== null && (
          <p className={styles.erro} role="alert">
            {mensagem(erro)}
          </p>
        )}
        {!usuario.data && !usuario.isPending && <ConviteDosBaus voltar="/meu-piloto" />}
        {meuVisual && <TituloDoPerfil visual={meuVisual.visual} />}
        {carteira && (
          <Pilotos
            carteira={carteira}
            ocupado={acaoDiaria.isPending || roleta !== null}
            aoAgir={(acao) => void agir(acao)}
          />
        )}
        {meuVisual && (
          <section>
            <CartaoVip {...meuVisual} creditos={carteira?.creditos ?? 0} />
            <EscolherVisual {...meuVisual} />
          </section>
        )}
      </div>
      {roleta && (
        <GiroDaRoleta
          key={roleta.id}
          giro={roleta.giro}
          trofeus={pilotoDe(carteira?.inventario).trofeus}
          aoGirar={() => void agir({ acao: 'girar' })}
          aoFechar={() => setRoleta(null)}
        />
      )}
    </div>
  );
}
