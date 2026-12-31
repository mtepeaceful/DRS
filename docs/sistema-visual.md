# Sistema visual por pista

Como o 3D da corrida monta o visual de cada circuito, como acertar uma pista e o que conferir antes de subir uma mudança. O código fica em `apps/web/src/features/corrida/primeira-pessoa/` (abaixo, `P/`).

**Regra:** o visual lê a corrida e nunca escreve nela. Traçado, relevo, física, pit stop e carros da oficina não mudam por causa de um ajuste de imagem.

## 1. Arquitetura

```
condição (circuito, hora, chuva, nível)
        │
        ▼
P/perfil/            números e cores de cada pista (sem three.js)
  superficie.ts      asfalto, poças, borracha, poeira, pintura
  atmosfera.ts       céu, sol, névoa, reflexos, tempestade
  efeitos.ts         acerto de cor, brilho, spray, poeira, gotas
        │  PERFIL_VISUAL (P/perfil-da-pista.ts)
        ▼
materiais.ts · ceu.ts · luz.ts · particulas.ts · efeitos.ts
        │  AMBIENTE.registrar / AMBIENTE.guardar (P/ambiente.ts)
        ▼
VISUAL (P/controle-visual.ts)  ◄── motor.ts, uma vez por quadro
```

- **Perfil:** fábrica < circuito < hora (`noite`, `entardecer`) < `chuva`. Cada circuito só escreve o que tem de diferente.
- **`VISUAL`:** a única porta entre o motor da corrida e o visual. O motor preenche `VISUAL.quadro` (carro em foco, velocidade, túnel) e pede cada etapa.
- **`AMBIENTE`:** cada peça do visual se registra com o que faz no quadro e o que solta na saída. Fases: `mundo` → `camera` → `desenho`.
- **O que é compartilhado:** um mapa de detalhe para todo o chão, um programa só para tudo o que usa `acabamento()`, um buffer só para spray, poeira, fumaça e brita, e cada arquivo baixado uma vez.
- **Troca de pista:** uma página = uma pista. A tela da corrida troca o iframe; na saída, `VISUAL.limpar()` solta geometrias, materiais, texturas e o contexto da placa. Entre pistas fica só o cache de arquivos do navegador.

Peça nova no visual, no próprio módulo:

```ts
AMBIENTE.registrar({
    nome: 'vapor',
    fase: 'mundo',
    animar: (v) => vapor.passo(v.dt), // não cria objeto: roda a cada quadro
    limpar: () => vapor.fechar(),
});
```

- Importe o módulo em `controle-visual.ts`. A ordem de registro é a ordem do quadro.
- O que está na `cena` é solto sozinho. Fora dela (render target, textura trocada, PMREM), passe por `AMBIENTE.guardar()`.
- Chegou de um download: confira `if (AMBIENTE.limpo) return;` antes de usar.

## 2. Acertar uma pista

Os campos estão explicados em `P/perfil/tipos.ts`. Exemplo: Spa com o asfalto mais gasto, mais névoa entre as árvores e mais spray na chuva.

```ts
// P/perfil/superficie.ts → SUPERFICIE_POR_CIRCUITO
spa: { refletancia: 0.086, pocas: { comeca: 0.52, cheia: 0.65 } },

// P/perfil/atmosfera.ts → ATMOSFERA_POR_CIRCUITO
spa: seco('nublado', {
  nevoa: { densidade: 0.0013, baixa: 0.8 },
  chuva: { nevoa: { densidadeNaChuva: 0.004 } },
}),

// P/perfil/efeitos.ts → EFEITOS_POR_CIRCUITO
spa: { spray: 1.35, chuva: { gotasNaLente: 1.2 } },
```

| Quero                             | Campo                                                                                  |
| --------------------------------- | -------------------------------------------------------------------------------------- |
| Asfalto mais claro ou mais escuro | `superficie.refletancia` (novo ~0,06; gasto ~0,09)                                     |
| Mais ou menos poças               | `superficie.pocas.comeca` e `cheia` (menor = mais água)                                |
| Menos espelho na chuva            | `superficie.reflexoMolhado` (céu) e `brilhoMolhado` (refletores à noite)               |
| Sol de outro lado                 | `atmosfera.giroDoCeu`, em graus                                                        |
| Luz geral                         | `atmosfera.ajuste` (`sol`, `ceu`, `reflexos`, `exposicao`; 1 = igual)                  |
| Ar mais pesado                    | `atmosfera.nevoa` (`densidade`, `baixa`, `tom`)                                        |
| Mais ou menos partículas          | `efeitos.spray`, `pingos`, `poeira`, `poeiraNoRastro` (1 = de fábrica)                 |
| Brilho das luzes à noite          | `efeitos.brilho` (`forca`, `raio`, `limiar`; abaixo de 1 o branco comum também brilha) |

Para ver o resultado:

```
/primeira-pessoa.html?pista=spa&nivel=alto&camera=chase&volta=2&em=0.3
```

| Chave                           | O que faz                           |
| ------------------------------- | ----------------------------------- |
| `chuva=1`                       | Larga na chuva                      |
| `clima=muda&tempestadeEm=5`     | A tempestade chega 5 s depois       |
| `hora=noite`, `ceu=nublado`     | Força a hora ou o céu               |
| `volta=2&em=0.3`                | Começa na volta 2, a 30% dela       |
| `box=1`                         | Começa pouco antes da parada no box |
| `fotoDe=s,lado,altura,rumo,fov` | Câmera parada num ponto da pista    |

Brilho do asfalto na tela que serviu de alvo (0 a 255): dia 80 a 125, contraluz 45 ou mais, molhado 35 a 70, noite 45 a 85. Um reflexo de luz forte dentro do trecho medido passa disso sem ser defeito.

### Visual novo (`visual`, em `P/circuitos3d.ts`)

Uma pista com o campo `visual` troca a cenografia inteira: grama em três tons com campos em volta, muro de uma cor só nas curvas e na reta (guard-rail no resto), pneus em 3D, arquibancadas com cadeiras (`P/arquibancada-nova.ts`), prédio dos boxes (`P/predio-dos-boxes.ts`), galpões e bosques no lugar dos prédios. Sem o campo, nada muda. Hoje têm: `catalunya`, `monaco`, `spa` e `marina_bay`; física, pit stop e corrida são os mesmos nos dois casos. Fora da rua, o muro fica mais longe do asfalto (cabem a grama e os pneus): a área `tracado` da conferência acusa `muros`, e é esperado.

Pista no meio da cidade usa `visual.cidade`: os prédios ficam, com `estilo` (`mediterraneo` = casario com venezianas, sacadas e telhado de telha, subindo conforme se afasta; `torres` = vidro aceso por andar), `alturas`, `paredes` e `telhado`. Com `torres`, o muro é de concreto na volta toda. Pista de floresta ganha árvores até longe, no lugar da lavoura.

## 3. Conferência antes de subir

```sh
cd apps/web
npx vite build --outDir /tmp/dist-antes   # na main
npx vite build --outDir /tmp/dist-novo    # na sua branch
node scripts/conferir-preservacao.mjs --dist /tmp/dist-antes --gravar /tmp/antes.json
node scripts/conferir-preservacao.mjs --dist /tmp/dist-novo --contra /tmp/antes.json
```

Quem mexe no visual do pit stop usa a área `box`, que trava onde o carro está, quando para, quando sai e quando o minigame aparece. Equipe, rodas, câmera e altura no macaco ficam em `box-visual`, que só roda se pedida em `--areas`: ela serve para provar que uma mudança em outro lugar não mexeu na equipe do box.

O script compara números, não imagens, e sai com erro se algo mudou:

- [ ] **Oficina:** pinturas, peças trocadas e acabamento da tinta de cada carro.
- [ ] **Box e pit stop:** entrada, parada, mecânicos, troca de pneus e saída.
- [ ] **Mecânicas:** posição, rumo e velocidade dos carros em corridas e na classificação.
- [ ] **Traçado e pit** das 24 pistas.
- [ ] **Limpeza na troca:** malhas e texturas voltam a zero, inclusive saindo no meio do carregamento.

Uma diferença ali é defeito da mudança: não grave uma referência nova para fazer passar.

A olho:

- [ ] A pista mexida no seco e na chuva, nos níveis leve, médio e alto.
- [ ] A tempestade chegando (`clima=muda`), sem salto de luz.
- [ ] Contra o sol e, à noite, embaixo de um refletor.
- [ ] Console sem erro.

## 4. Desempenho

Medido com o desenho por software (sem placa de vídeo). Servem para comparar antes e depois, não para prever FPS: **o FPS em placa de vídeo real ainda não foi medido.**

| Medida                                                   | Antes      | Depois |
| -------------------------------------------------------- | ---------- | ------ |
| Memória criada por quadro, Las Vegas à noite             | 758 KB     | 206 KB |
| Memória criada por quadro, largada de Spa na chuva       | 731 KB     | 175 KB |
| Tempo de código por quadro (mediana), Las Vegas          | 1,8 ms     | 1,0 ms |
| Tempo de código por quadro (mediana), Spa                | 0,9 ms     | 0,3 ms |
| Programas de shader compilados até o 1º quadro           | 114        | 71     |
| Troca do reflexo enquanto a tempestade chega, por quadro | 27 a 35 ms | 3,7 ms |
| Malhas e texturas que sobram na troca de pista           | 0          | 0      |

Escolhas técnicas:

- **Laço sem lixo:** vetores, listas e textos reaproveitados; o painel só escreve no HTML quando o valor muda.
- **Partículas num desenho só,** animadas na placa de vídeo. O processador só escreve o nascimento de cada uma.
- **Materiais compilados antes de a corrida aparecer,** com um quadro escondido de aquecimento. A primeira volta não engasga compilando.
- **Reflexo da tempestade em fatias:** um nível do cubo por quadro, e só troca quando está completo.
- **Luzes de verdade só nos postes mais perto** (4 a 8). O resto é brilho pintado, então o número de luzes não muda e nada recompila.
- **Brilho (bloom) só à noite,** com limiar acima do branco e teto na entrada.
- **Arquivos do 3D em cache** por 1 dia, com renovação em segundo plano por 30 (`render.yaml`).

### Ajustar a qualidade

O nível é escolhido na tela da corrida; `?nivel=` força um. Tudo o que cada nível liga está na tabela de `P/qualidade.ts`:

|                                        | Leve       | Médio      | Alto       | Ultra       |
| -------------------------------------- | ---------- | ---------- | ---------- | ----------- |
| Altura do quadro                       | 720p       | 1080p      | 1440p      | 4K          |
| Meta de FPS (tela de toque: sempre 30) | 30         | 60         | 60         | 60          |
| Sombra (mapa, raio)                    | 1024, 22 m | 2048, 45 m | 4096, 90 m | 4096, 140 m |
| Céu e texturas de foto                 | não        | não        | sim        | sim         |
| Refletores de verdade à noite          | 0          | 4          | 6          | 8           |
| Fileiras de árvores                    | 0          | 2          | 4          | 6           |

- **Automático** (`P/escala-automatica.ts`): se os quadros atrasam, cai a resolução (até a escala 0,5), depois a sombra, depois os efeitos de lente. Com 15 s na meta, tenta subir de novo; se não couber, espera o dobro.
- **Testar uma peça:** qualquer campo da tabela vale na URL, como `?alcanceDaSombra=45`, `?msaa=0`, `?luzesDeNoite=2` ou `?tufos=0`. `?escala=1` fixa a escala inicial de pixel e `?pos=0` desliga o pós-processamento.
- **Onde cortar primeiro** numa placa fraca: `escalaMaxima`, `msaa`, `alcanceDaSombra`, `fileirasDeArvores`.

Falta medir numa placa de vídeo real: a largada na chuva com 22 carros (spray sobreposto) e as gotas na lente.
