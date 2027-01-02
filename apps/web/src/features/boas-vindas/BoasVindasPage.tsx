import type { AberturaDTO } from '@drs/contracts';
import { oficinaDe } from '@drs/contracts';
import { useRef, useState } from 'react';
import { Link, Navigate } from 'react-router';
import { useTextos } from '../../shared/i18n/idioma';
import botao from '../../shared/ui/botao.module.css';
import { useUsuario } from '../conta/api';
import { useMensagemDaConta } from '../conta/mensagens';
import { useCarteira } from '../montagem/loja';
import { AberturaDoBau } from '../oficina/AberturaDoBau';
import { useAcaoDiaria } from '../oficina/api';
import { useGaragemDePecas } from '../oficina/useGaragemDePecas';
import { Bau } from '../oficina/Bau';
import styles from './BoasVindasPage.module.css';

const TEXTOS = {
  pt: {
    titulo: (n: number) => (n === 1 ? 'Você ganhou 1 baú!' : `Você ganhou ${n} baús!`),
    boasVindas: 'Boas-vindas ao DRS',
    abra: 'Abra agora e veja o que saiu.',
    abrir: 'Abrir baú',
    pronto: 'Tudo aberto!',
    agora: 'Corra e ganhe outro baú.',
    correr: 'Correr agora',
    depois: 'Correr primeiro',
    email: 'Mandamos um email para confirmar a sua conta. Dá para jogar antes disso.',
  },
  en: {
    titulo: (n: number) => (n === 1 ? 'You won 1 crate!' : `You won ${n} crates!`),
    boasVindas: 'Welcome to DRS',
    abra: 'Open them now and see what you got.',
    abrir: 'Open crate',
    pronto: 'All open!',
    agora: 'Race to win another crate.',
    correr: 'Race now',
    depois: 'Race first',
    email: 'We sent an email to confirm your account. You can play before that.',
  },
};

/** Depois de criar a conta: os baús de presente, abertos aqui mesmo, e direto para a pista. */
export function BoasVindasPage() {
  const t = useTextos(TEXTOS);
  const mensagem = useMensagemDaConta();
  const usuario = useUsuario();
  const carteira = useCarteira();
  const acao = useAcaoDiaria();
  const { modelo, noCarro, ganhoDaCarta, equipar } = useGaragemDePecas();
  const contador = useRef(0);
  const [aberto, setAberto] = useState<{ id: number; abertura: AberturaDTO | null } | null>(null);
  const [erro, setErro] = useState<unknown>(null);

  if (usuario.isSuccess && !usuario.data) return <Navigate to="/criar-conta" replace />;

  const guardados = oficinaDe(carteira?.inventario).baus.length;

  async function abrir() {
    contador.current += 1;
    const id = contador.current;
    setErro(null);
    setAberto({ id, abertura: null });
    try {
      const { abertura } = await acao.mutateAsync({ acao: 'bau', pedido: { tipo: 'guardado' } });
      setAberto(abertura ? { id, abertura } : null);
    } catch (falha) {
      setAberto(null);
      setErro(falha);
    }
  }

  return (
    <section className={styles.tela} aria-labelledby="boas-vindas">
      <title>{`${t.boasVindas} · DRS`}</title>
      <p className={styles.sobretitulo}>{t.boasVindas}</p>
      {!carteira ? (
        <h1 id="boas-vindas" className={styles.titulo} aria-busy="true">
          {t.boasVindas}
        </h1>
      ) : guardados > 0 ? (
        <>
          <h1 id="boas-vindas" className={styles.titulo}>
            {t.titulo(guardados)}
          </h1>
          <div className={styles.baus}>
            {Array.from({ length: Math.min(3, guardados) }, (_, indice) => (
              <Bau key={indice} tipo="guardado" />
            ))}
          </div>
          <p>{t.abra}</p>
          <button
            type="button"
            className={`${botao.dourado} ${styles.grande}`}
            disabled={acao.isPending || aberto !== null}
            onClick={() => void abrir()}
          >
            {t.abrir}
          </button>
          <Link to="/corrida" className={styles.discreto}>
            {t.depois}
          </Link>
        </>
      ) : (
        <>
          <h1 id="boas-vindas" className={styles.titulo}>
            {t.pronto}
          </h1>
          <p>{t.agora}</p>
          <Link to="/corrida" className={`${botao.primario} ${styles.grande}`}>
            {t.correr}
          </Link>
        </>
      )}
      {erro !== null && (
        <p className={styles.erro} role="alert">
          {mensagem(erro)}
        </p>
      )}
      {usuario.data && !usuario.data.emailVerified && <p className={styles.nota}>{t.email}</p>}

      {aberto && (
        <AberturaDoBau
          key={aberto.id}
          bau="guardado"
          abertura={aberto.abertura}
          modelo={modelo}
          noCarro={noCarro}
          ganho={ganhoDaCarta}
          aoEquipar={(carta) => void equipar(carta).catch(setErro)}
          restantes={guardados}
          aoAbrirOutro={() => void abrir()}
          aoFechar={() => setAberto(null)}
        />
      )}
    </section>
  );
}
