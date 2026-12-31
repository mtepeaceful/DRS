import {
  BONUS_DE_CREDITOS_POR_NIVEL_VIP,
  NIVEL_MAXIMO_DO_VIP,
  PRECOS_DO_VIP,
  visualDoPerfil,
  visualDoVip,
} from '@drs/contracts';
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
    nivel: (n: number) => `Nível ${n}`,
    bonus: (p: number) => `+${p}% créditos`,
    premios: [
      'Título e borda VIP',
      'Brilho Pérola',
      'Borda animada',
      'Macacão VIP',
      'Brilho Diamante',
      'Título e borda lendários',
    ],
    inclui: 'Cada nível dá mais créditos e um visual. Não muda nada na pista.',
    comprar: (n: number, preco: string) => `Nível ${n} por ${preco}`,
    falta: (quanto: string) => `Faltam ${quanto}`,
    equipar: 'Equipar VIP',
    tirar: 'Tirar VIP',
    pergunta: (n: number) => `Comprar o VIP nível ${n}?`,
    gasta: (preco: string) => `Você gasta ${preco}.`,
  },
  en: {
    nivel: (n: number) => `Level ${n}`,
    bonus: (p: number) => `+${p}% credits`,
    premios: [
      'VIP title and border',
      'Pearl shine',
      'Animated border',
      'VIP suit',
      'Diamond shine',
      'Legendary title and border',
    ],
    inclui: 'Each level gives more credits and a new look. Nothing changes on track.',
    comprar: (n: number, preco: string) => `Level ${n} for ${preco}`,
    falta: (quanto: string) => `${quanto} to go`,
    equipar: 'Equip VIP',
    tirar: 'Remove VIP',
    pergunta: (n: number) => `Buy VIP level ${n}?`,
    gasta: (preco: string) => `You spend ${preco}.`,
  },
};

/** O VIP em níveis: compra o próximo com créditos e põe ou tira o visual. */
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
  const vip = inventario.vip ?? 0;
  const proximo = PRECOS_DO_VIP[vip];
  const custo = tudo ? 0 : (proximo ?? 0);
  const preco = formatarCreditos(custo, locale);
  const equipado = visual.titulo.startsWith('vip') || visual.borda.startsWith('vip');

  async function comprar() {
    const sim = await confirmar({
      titulo: t.pergunta(vip + 1),
      texto: <p>{t.gasta(preco)}</p>,
      confirmar: t.comprar(vip + 1, preco),
    });
    if (sim) acao.mutate({ acao: 'vip' });
  }

  function alternar() {
    // Ao tirar, voltam o título e a borda do nível do piloto.
    const novo = equipado
      ? visualDoPerfil({ ...inventario, visual: undefined }, nivel)
      : visualDoVip(vip);
    acao.mutate({ acao: 'visual', visual: novo });
  }

  return (
    <div className={styles.vip}>
      <p>
        <b>VIP {vip > 0 && `· ${t.nivel(vip)}`}</b>
        <small>{t.inclui}</small>
      </p>
      <ol className={styles.niveis}>
        {t.premios.slice(0, NIVEL_MAXIMO_DO_VIP).map((premio, i) => (
          <li key={premio} data-tem={i < vip || undefined}>
            <b>
              {i < vip && '✓ '}
              {t.nivel(i + 1)}
            </b>
            <small>
              {premio} · {t.bonus(Math.round((i + 1) * BONUS_DE_CREDITOS_POR_NIVEL_VIP * 100))}
            </small>
            <small>{formatarCreditos(PRECOS_DO_VIP[i] ?? 0, locale)}</small>
          </li>
        ))}
      </ol>
      {proximo !== undefined && (
        <button
          type="button"
          className={botao.primario}
          disabled={acao.isPending || creditos < custo}
          onClick={() => void comprar()}
        >
          {creditos < custo
            ? t.falta(formatarCreditos(custo - creditos, locale))
            : t.comprar(vip + 1, preco)}
        </button>
      )}
      {vip > 0 && (
        <button
          type="button"
          className={botao.secundario}
          disabled={acao.isPending}
          onClick={alternar}
        >
          {equipado ? t.tirar : t.equipar}
        </button>
      )}
      {acao.error && <p role="alert">{mensagem(acao.error)}</p>}
      {janela}
    </div>
  );
}
