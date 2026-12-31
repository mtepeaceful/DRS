import { type AcertoDoCarro, type DecalquesDTO, fichaComInventario } from '@drs/contracts';
import { type FormEvent, useEffect, useId, useRef, useState } from 'react';
import { useTextos } from '../../shared/i18n/idioma';
import { useMensagemDaConta } from '../conta/mensagens';
import botao from '../../shared/ui/botao.module.css';
import confirmar from '../../shared/ui/Confirmar.module.css';
import type { Ajustes, EquipeDaGaragem, Montagem } from './catalogo';
import { useCarteira } from './loja';
import { carroDaMontagem, type useMeusCarros } from './meus-carros';
import styles from './MontagemPage.module.css';

const TEXTOS = {
  pt: {
    guardar: 'Guardar carro',
    atualizar: 'Guardar mudanças',
    titulo: 'Guardar este carro',
    nome: 'Nome do carro',
    nomeVazio: 'Dê um nome ao carro.',
    qualVaga: 'Em qual vaga?',
    escolhaVaga: 'Escolha uma vaga.',
    vaga: (numero: number) => `Vaga ${numero}`,
    livre: 'livre',
    ocupada: (nome: string, nota: number) => `${nome}, nota ${nota}`,
    aberto: 'é o carro que você abriu',
    expor: 'Mostrar no meu perfil',
    trocaDoMesmo: (nome: string, numero: number) =>
      `Você vai atualizar ${nome} na vaga ${numero}. A versão guardada antes é substituída e não volta.`,
    trocaDeOutro: (nome: string, nota: number, numero: number) =>
      `${nome} (nota ${nota}) sai da vaga ${numero} para dar lugar a este carro. Isso não tem volta.`,
    simLivre: (numero: number) => `Guardar na vaga ${numero}`,
    simMesmo: (numero: number) => `Atualizar a vaga ${numero}`,
    simOutro: (numero: number) => `Trocar e guardar na vaga ${numero}`,
    cancelar: 'Cancelar',
    guardado: (nome: string, numero: number, exposto: boolean) =>
      `${nome} guardado na vaga ${numero}${exposto ? ' e mostrado no seu perfil' : ''}.`,
    faltam: (lista: string) =>
      `Para guardar este carro, compre antes: ${lista}. Elas estão na lista de peças de cada aba, ou troque por peças que você já tem.`,
    faltaGanhar: (lista: string) =>
      `Só em baú: ${lista}. Abra baús para ganhar, ou troque em "Pintura e adesivos".`,
    baseTravada: (equipe: string, preco: string) =>
      `Para guardar este carro, libere antes a base da ${equipe} (${preco}). Só as 2 primeiras bases são grátis.`,
    irParaBase: 'Ir para a aba Base',
    guardando: 'Guardando…',
  },
  en: {
    guardar: 'Keep car',
    atualizar: 'Keep changes',
    titulo: 'Keep this car',
    nome: 'Car name',
    nomeVazio: 'Give the car a name.',
    qualVaga: 'Which slot?',
    escolhaVaga: 'Pick a slot.',
    vaga: (numero: number) => `Slot ${numero}`,
    livre: 'empty',
    ocupada: (nome: string, nota: number) => `${nome}, rating ${nota}`,
    aberto: 'the car you opened',
    expor: 'Show on my profile',
    trocaDoMesmo: (nome: string, numero: number) =>
      `You will update ${nome} in slot ${numero}. The version kept before is replaced for good.`,
    trocaDeOutro: (nome: string, nota: number, numero: number) =>
      `${nome} (rating ${nota}) leaves slot ${numero} to make room for this car. This can’t be undone.`,
    simLivre: (numero: number) => `Keep in slot ${numero}`,
    simMesmo: (numero: number) => `Update slot ${numero}`,
    simOutro: (numero: number) => `Replace and keep in slot ${numero}`,
    cancelar: 'Cancel',
    guardado: (nome: string, numero: number, exposto: boolean) =>
      `${nome} kept in slot ${numero}${exposto ? ' and shown on your profile' : ''}.`,
    faltam: (lista: string) =>
      `To keep this car, first buy: ${lista}. They are in the parts list of each tab, or swap them for parts you already own.`,
    faltaGanhar: (lista: string) =>
      `Crates only: ${lista}. Open crates to win it, or change it in "Paint and stickers".`,
    baseTravada: (equipe: string, preco: string) =>
      `To keep this car, first unlock the ${equipe} base (${preco}). Only the first 2 bases are free.`,
    irParaBase: 'Go to the Base tab',
    guardando: 'Keeping…',
  },
};

interface Props {
  equipe: EquipeDaGaragem;
  montagem: Montagem;
  tinta: string | null;
  volante: string | null;
  ajustes: Ajustes;
  /** O acerto para a corrida (null: os engenheiros acertam em cada pista). */
  acerto?: AcertoDoCarro | null;
  decalques?: DecalquesDTO | null;
  capacete?: string | null;
  nomeDaPintura?: string | null;
  /** Pintura, brilho e adesivos que a pessoa ainda não ganhou (o servidor recusa guardar). */
  faltaGanhar?: readonly string[];
  godMode: boolean;
  /** As vagas da pessoa (de useMeusCarros, na página). */
  meus: ReturnType<typeof useMeusCarros>;
  /** A vaga de onde o carro foi aberto ("Abrir"), para atualizar o mesmo carro. */
  vagaAberta: number | null;
  /** O carro montado já está igual ao guardado numa vaga. */
  guardadoNa: number | null;
  aoGuardar: (mensagem: string) => void;
  /** As peças da montagem que a pessoa ainda não comprou (o servidor recusa guardar). */
  faltam?: readonly string[];
  /** A base da equipe ainda não é da pessoa: o preço para liberar (a conta recusa guardar). */
  baseTravada?: string | null;
  /** Leva para a aba Base, onde fica o botão de liberar. */
  aoIrParaBase?: () => void;
}

/**
 * O botão de guardar e a janela que pergunta nome, vaga e se vai para o
 * perfil. Vaga ocupada pede confirmação no próprio botão ("Trocar e guardar").
 */
export function GuardarCarro(props: Props) {
  const { equipe, meus, vagaAberta, guardadoNa, aoGuardar } = props;
  const t = useTextos(TEXTOS);
  const id = useId();
  const dialogo = useRef<HTMLDialogElement>(null);
  const botaoDeAbrir = useRef<HTMLButtonElement>(null);
  const [aberto, setAberto] = useState(false);
  const [nome, setNome] = useState('');
  const [vaga, setVaga] = useState<number | null>(null);
  const [expor, setExpor] = useState(true);
  const [erro, setErro] = useState<'nome' | 'vaga' | null>(null);
  const [recusa, setRecusa] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const mensagem = useMensagemDaConta();
  const faltam = props.faltam ?? [];
  const faltaGanhar = props.faltaGanhar ?? [];
  const baseTravada = props.baseTravada ?? null;
  const bloqueado = faltam.length > 0 || faltaGanhar.length > 0 || baseTravada !== null;
  const { vagas, exposto } = meus;
  // A mesma nota da garagem e da corrida: com as evoluções das peças.
  const inventario = useCarteira()?.inventario ?? null;

  function abrir() {
    const daVaga = vagaAberta !== null ? vagas[vagaAberta] : null;
    const livre = vagas.indexOf(null);
    const escolhida = daVaga ? vagaAberta : livre === -1 ? null : livre;
    setNome(daVaga?.nome ?? equipe.nome);
    setVaga(escolhida);
    setExpor(exposto === null || exposto === escolhida);
    setErro(null);
    setRecusa(null);
    setAberto(true);
  }

  function fechar() {
    setAberto(false);
    requestAnimationFrame(() => botaoDeAbrir.current?.focus());
  }

  useEffect(() => {
    const elemento = dialogo.current;
    if (!elemento) return;
    if (aberto && !elemento.open) {
      if (typeof elemento.showModal === 'function') elemento.showModal();
      else elemento.setAttribute('open', '');
      elemento.querySelector<HTMLInputElement>('input')?.select();
    } else if (!aberto && elemento.open) {
      elemento.close();
    }
  }, [aberto]);

  const ocupante = vaga === null ? null : vagas[vaga];
  const nota = ocupante ? (fichaComInventario(ocupante, inventario)?.nota ?? 0) : 0;
  const mesmo = vaga !== null && vaga === vagaAberta && ocupante !== null;

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    if (enviando || bloqueado) return;
    if (!nome.trim()) {
      setErro('nome');
      document.getElementById(`${id}-nome`)?.focus();
      return;
    }
    if (vaga === null) {
      setErro('vaga');
      dialogo.current?.querySelector<HTMLInputElement>('input[type="radio"]')?.focus();
      return;
    }
    const novo = carroDaMontagem(
      nome,
      equipe,
      props.montagem,
      props.tinta,
      props.volante,
      props.godMode,
      props.ajustes,
      props.acerto ?? null,
      props.decalques ?? null,
      props.capacete ?? null,
      props.nomeDaPintura ?? null,
    );
    const vaiExpor = expor || exposto === null;
    setRecusa(null);
    setEnviando(true);
    try {
      // Só avisa que guardou depois que a conta aceitou; se recusar, a janela
      // fica aberta com o motivo (antes o carro aparecia na vaga e sumia).
      await meus.guardar(vaga, novo, vaiExpor);
      aoGuardar(t.guardado(novo.nome, vaga + 1, vaiExpor));
      fechar();
    } catch (falha) {
      setRecusa(mensagem(falha));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <>
      <button
        ref={botaoDeAbrir}
        type="button"
        className={botao.primario}
        aria-haspopup="dialog"
        // Antes de os carros chegarem, a vaga sugerida sairia errada.
        disabled={meus.carregando}
        onClick={abrir}
      >
        {guardadoNa === null && vagaAberta !== null ? t.atualizar : t.guardar}
      </button>
      <dialog
        ref={dialogo}
        className={confirmar.janela}
        aria-labelledby={`${id}-titulo`}
        onCancel={(evento) => {
          evento.preventDefault();
          fechar();
        }}
        onClick={(evento) => {
          if (evento.target === evento.currentTarget) fechar();
        }}
      >
        {aberto && (
          <form className={confirmar.conteudo} onSubmit={enviar} noValidate>
            <h2 id={`${id}-titulo`} className={confirmar.titulo}>
              {t.titulo}
            </h2>
            <label htmlFor={`${id}-nome`} className={styles.rotulo}>
              {t.nome}
            </label>
            <input
              id={`${id}-nome`}
              className={styles.campoDoNome}
              value={nome}
              maxLength={30}
              required
              autoComplete="off"
              aria-invalid={erro === 'nome'}
              aria-describedby={erro === 'nome' ? `${id}-erro-nome` : undefined}
              onChange={(evento) => setNome(evento.target.value)}
            />
            <small className={styles.contagem} aria-hidden="true">
              {nome.length}/30
            </small>
            {erro === 'nome' && (
              <p id={`${id}-erro-nome`} className={styles.motivo} role="alert">
                {t.nomeVazio}
              </p>
            )}
            <fieldset
              className={styles.escolhaDaVaga}
              aria-describedby={erro === 'vaga' ? `${id}-erro-vaga` : undefined}
            >
              <legend className={styles.rotulo}>{t.qualVaga}</legend>
              {vagas.map((carro, indice) => {
                // Das livres, basta a primeira: a lista fica do tamanho da garagem.
                if (!carro && indice !== vagas.indexOf(null)) return null;
                const ficha = carro ? fichaComInventario(carro, inventario) : null;
                return (
                  <label
                    key={indice}
                    className={vaga === indice ? styles.opcaoDaVagaAtiva : styles.opcaoDaVaga}
                  >
                    <input
                      type="radio"
                      name={`${id}-vaga`}
                      checked={vaga === indice}
                      onChange={() => {
                        setVaga(indice);
                        setErro(null);
                        if (exposto === null || exposto === indice) setExpor(true);
                      }}
                    />
                    <span>
                      <strong>{t.vaga(indice + 1)}</strong>
                      {' · '}
                      {carro ? t.ocupada(carro.nome, ficha?.nota ?? 0) : t.livre}
                      {carro && indice === vagaAberta && ` (${t.aberto})`}
                    </span>
                  </label>
                );
              })}
            </fieldset>
            {erro === 'vaga' && (
              <p id={`${id}-erro-vaga`} className={styles.motivo} role="alert">
                {t.escolhaVaga}
              </p>
            )}
            <label className={styles.marcar}>
              <input
                type="checkbox"
                checked={expor || exposto === null}
                disabled={exposto === null}
                onChange={(evento) => setExpor(evento.target.checked)}
              />
              {t.expor}
            </label>
            <p className={styles.avisoDaTroca} aria-live="polite">
              {ocupante &&
                vaga !== null &&
                (mesmo
                  ? t.trocaDoMesmo(ocupante.nome, vaga + 1)
                  : t.trocaDeOutro(ocupante.nome, nota, vaga + 1))}
            </p>
            {(bloqueado || recusa) && (
              <p className={styles.motivo} role="alert">
                {baseTravada !== null
                  ? t.baseTravada(equipe.nome, baseTravada)
                  : faltam.length > 0
                    ? t.faltam(faltam.join(', '))
                    : faltaGanhar.length > 0
                      ? t.faltaGanhar(faltaGanhar.join(', '))
                      : recusa}
              </p>
            )}
            {baseTravada !== null && props.aoIrParaBase && (
              <button
                type="button"
                className={botao.secundario}
                onClick={() => {
                  fechar();
                  props.aoIrParaBase?.();
                }}
              >
                {t.irParaBase}
              </button>
            )}
            <div className={confirmar.botoes}>
              <button type="button" className={botao.secundario} onClick={fechar}>
                {t.cancelar}
              </button>
              <button
                type="submit"
                className={ocupante && !mesmo ? confirmar.perigo : botao.primario}
                disabled={enviando || bloqueado}
              >
                {enviando
                  ? t.guardando
                  : vaga === null
                    ? t.guardar
                    : !ocupante
                      ? t.simLivre(vaga + 1)
                      : mesmo
                        ? t.simMesmo(vaga + 1)
                        : t.simOutro(vaga + 1)}
              </button>
            </div>
          </form>
        )}
      </dialog>
    </>
  );
}
