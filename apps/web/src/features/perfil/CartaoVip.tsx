import { PRECO_DO_VIP, visualDoPerfil } from '@drs/contracts';
import { useIdioma, useTextos } from '../../shared/i18n/idioma';
import botao from '../../shared/ui/botao.module.css';
import { useConfirmar } from '../../shared/ui/Confirmar';
import { useMensagemDaConta } from '../conta/mensagens';
import { formatarCreditos } from '../montagem/loja';
import { useAcaoDiaria } from '../oficina/api';
import type { MeuVisual } from './useMeuVisual';
import styles from './VisualDoPerfil.module.css';

const TEXTOS = {
  pt: {
    inclui: 'Título, borda e brilho perolado na pintura. Não muda nada na pista.',
    comprar: (preco: string) => `Comprar por ${preco}`,
    falta: (quanto: string) => `Faltam ${quanto}`,
    equipar: 'Equipar VIP',
    tirar: 'Tirar VIP',
    pergunta: 'Comprar o VIP?',
    gasta: (preco: string) => `Você gasta ${preco}.`,
  },
  en: {
    inclui: 'Title, border and a pearl shine for your paint. Nothing changes on track.',
    comprar: (preco: string) => `Buy for ${preco}`,
    falta: (quanto: string) => `${quanto} to go`,
    equipar: 'Equip VIP',
    tirar: 'Remove VIP',
    pergunta: 'Buy VIP?',
    gasta: (preco: string) => `You spend ${preco}.`,
  },
};

/** O VIP: compra com créditos e, depois, põe e tira do perfil. */
export function CartaoVip({
  visual,
  inventario,
  nivel,
  tudo,
  creditos,
}: MeuVisual & { creditos: number }) {
  const t = useTextos(TEXTOS);
  const idioma = useIdioma();
  const mensagem = useMensagemDaConta();
  const acao = useAcaoDiaria();
  const [janela, confirmar] = useConfirmar();
  const locale = idioma === 'pt' ? 'pt-BR' : 'en-US';
  const preco = formatarCreditos(tudo ? 0 : PRECO_DO_VIP, locale);
  const tem = (inventario.vip ?? 0) > 0;
  const equipado = visual.titulo === 'vip' || visual.borda === 'vip';

  async function comprar() {
    const sim = await confirmar({
      titulo: t.pergunta,
      texto: <p>{t.gasta(preco)}</p>,
      confirmar: t.comprar(preco),
    });
    if (sim) acao.mutate({ acao: 'vip' });
  }

  function alternar() {
    // Ao tirar, voltam o título e a borda do nível.
    const novo = equipado
      ? visualDoPerfil({ ...inventario, visual: undefined }, nivel)
      : { titulo: 'vip' as const, borda: 'vip' as const };
    acao.mutate({ acao: 'visual', visual: novo });
  }

  return (
    <div className={styles.vip}>
      <p>
        <b>VIP</b>
        <small>{t.inclui}</small>
      </p>
      {tem ? (
        <button
          type="button"
          className={botao.secundario}
          disabled={acao.isPending}
          onClick={alternar}
        >
          {equipado ? t.tirar : t.equipar}
        </button>
      ) : (
        <button
          type="button"
          className={botao.primario}
          disabled={acao.isPending || (!tudo && creditos < PRECO_DO_VIP)}
          onClick={() => void comprar()}
        >
          {!tudo && creditos < PRECO_DO_VIP
            ? t.falta(formatarCreditos(PRECO_DO_VIP - creditos, locale))
            : t.comprar(preco)}
        </button>
      )}
      {acao.error && <p role="alert">{mensagem(acao.error)}</p>}
      {janela}
    </div>
  );
}
