import { type RefObject, useEffect, useState } from 'react';
import { useTextos } from '../../../shared/i18n/idioma';
import st from './TelaDaCorrida.module.css';

/**
 * As câmeras do 3D na faixa embaixo da pista. Os botões de verdade continuam
 * dentro do iframe (é lá que a câmera troca); aqui é o espelho deles, e o toque
 * aqui aperta o botão de lá. Na tela cheia a faixa de dentro volta a aparecer.
 */

const TEXTOS = {
  pt: { camera: 'Câmera', anterior: 'Carro anterior', proximo: 'Próximo carro' },
  en: { camera: 'Camera', anterior: 'Previous car', proximo: 'Next car' },
};

interface Botao {
  seletor: string;
  texto: string;
  rotulo: string | null;
  apertado: boolean;
}

interface Estado {
  botoes: Botao[];
  graficos: { valor: string; opcoes: { valor: string; nome: string }[] } | null;
  oculta: boolean;
}

const VAZIO: Estado = { botoes: [], graficos: null, oculta: false };

function ler(documento: Document): Estado {
  const barra = documento.getElementById('cams');
  if (!barra) return VAZIO;
  const botoes: Botao[] = [];
  barra.querySelectorAll('button').forEach((botao, indice) => {
    if (botao.id === 'foco-antes' || botao.id === 'foco-depois') return;
    botoes.push({
      seletor: `#cams button:nth-of-type(${indice + 1})`,
      texto: botao.textContent ?? '',
      rotulo: botao.getAttribute('aria-label'),
      apertado: botao.getAttribute('aria-pressed') === 'true',
    });
  });
  const graficos = documento.querySelector<HTMLSelectElement>('#graficos');
  return {
    botoes,
    graficos: graficos && {
      valor: graficos.value,
      opcoes: [...graficos.options].map((op) => ({ valor: op.value, nome: op.text })),
    },
    oculta: barra.dataset.oculta === 'sim',
  };
}

/** A faixa de dentro do 3D aparece só quando os controles não estão aqui fora. */
function esconderOsDeDentro(iframe: HTMLIFrameElement | null, esconder: boolean) {
  const corpo = iframe?.contentDocument?.body;
  if (!corpo) return;
  if (esconder) corpo.dataset.controlesFora = 'sim';
  else delete corpo.dataset.controlesFora;
}

export function CamerasDaTela({
  quadro,
  pronto,
  fora,
  carro,
}: {
  quadro: RefObject<HTMLIFrameElement | null>;
  pronto: boolean;
  /** Os controles estão aqui fora (a faixa de dentro do 3D some). */
  fora: boolean;
  carro: string;
}) {
  const t = useTextos(TEXTOS);
  const [estado, setEstado] = useState<Estado>(VAZIO);

  useEffect(() => {
    if (!pronto) return;
    const atualizar = () => {
      const documento = quadro.current?.contentDocument;
      if (!documento?.body) return;
      esconderOsDeDentro(quadro.current, fora);
      const novo = ler(documento);
      setEstado((antes) => (JSON.stringify(antes) === JSON.stringify(novo) ? antes : novo));
    };
    atualizar();
    // O 3D pode trocar de câmera sozinho (tecla, replay) ou recarregar (gráficos).
    const relogio = window.setInterval(atualizar, 300);
    const iframe = quadro.current;
    return () => {
      window.clearInterval(relogio);
      esconderOsDeDentro(iframe, false);
    };
  }, [quadro, pronto, fora]);

  const apertar = (seletor: string) =>
    quadro.current?.contentDocument?.querySelector<HTMLButtonElement>(seletor)?.click();
  const escolherGraficos = (valor: string) => {
    const select = quadro.current?.contentDocument?.querySelector<HTMLSelectElement>('#graficos');
    if (!select) return;
    select.value = valor;
    select.dispatchEvent(new Event('change'));
  };
  // Com a barra oculta, sobra só o botão que a traz de volta (o último).
  const botoes = estado.oculta ? estado.botoes.slice(-1) : estado.botoes;

  return (
    <>
      <span className={st.rotulo}>{t.camera}</span>
      {botoes.map((botao) => (
        <button
          key={botao.seletor}
          type="button"
          className={st.botaoDaFerramenta}
          aria-label={botao.rotulo ?? undefined}
          aria-pressed={botao.apertado}
          onClick={() => apertar(botao.seletor)}
        >
          {botao.texto}
        </button>
      ))}
      {!estado.oculta && estado.botoes.length > 0 && (
        <>
          <span className={st.seletorDeCarro}>
            <button
              type="button"
              className={st.botaoDaFerramenta}
              aria-label={t.anterior}
              onClick={() => apertar('#foco-antes')}
            >
              ◀
            </button>
            <strong>{carro}</strong>
            <button
              type="button"
              className={st.botaoDaFerramenta}
              aria-label={t.proximo}
              onClick={() => apertar('#foco-depois')}
            >
              ▶
            </button>
          </span>
          {estado.graficos && (
            <select
              className={st.botaoDaFerramenta}
              aria-label={estado.graficos.opcoes[0]?.nome}
              value={estado.graficos.valor}
              onChange={(evento) => escolherGraficos(evento.target.value)}
            >
              {estado.graficos.opcoes.map((op) => (
                <option key={op.valor} value={op.valor}>
                  {op.nome}
                </option>
              ))}
            </select>
          )}
        </>
      )}
    </>
  );
}
