# Veículos: uma ficha para o 2D e o 3D

Cada veículo é uma entrada em `packages/contracts/src/veiculos.ts` (`VehicleSpec`). A garagem, a corrida 3D, a corrida 2D, as câmeras e os adesivos leem a mesma ficha. Não há código por categoria, com uma exceção: a silhueta 2D do kart (`silhuetas.ts`).

Medidas em metros, com a frente para `+x`, o alto para `+y`, o lado direito para `+z` e o chão em `y = 0`.

| Campo               | Quem usa                                                     |
| ------------------- | ------------------------------------------------------------ |
| `categoria`         | Carreira e silhueta 2D                                       |
| `pronto`            | `false` esconde o veículo do jogador (ainda sem modelo 3D)   |
| `dimensoes`         | Escala do modelo, tamanho e espaço do carro no 2D, sombra    |
| `rodas`             | Conferência do modelo, rodas do 2D                           |
| `camera`            | Vitrine e as câmeras da corrida (sem `halo`, sem esse botão) |
| `piloto`            | Cabeça do piloto que a corrida senta no banco vazio          |
| `ancorasDeDecalque` | Pontos prontos para adesivos; o lugar que falta é ignorado   |

## Colocar um modelo novo

1. **Materiais.** Use `MAT_BODY_PRIMARY`, `MAT_BODY_SECONDARY`, `MAT_TRIM` e `MAT_TIRE`. Se o arquivo separa, também `MAT_DECALS`, `MAT_NUMBER` e `MAT_RIM`. Com outros nomes, liste-os em `materiais` na receita.
2. **Rodas.** Quatro nós separados, um por roda, com o pneu e o aro dentro. O lugar do pivô não importa.
3. **Ficha.** Crie o id em `VEICULOS_IDS` e a ficha em `VEICULOS`.
4. **Arquivo.** Ponha o modelo em `public/modelos/<pasta>` e ligue a pasta à ficha em `MODELOS_ESPECIAIS` (`garagem/modelos.ts`). O modelo que passou por `preparar-modelos.mjs` não precisa de mais nada. Um arquivo cru leva também `importado` na receita (`garagem/veiculos-do-site.ts`): para onde fica a frente, o nome das quatro rodas e os materiais.
5. **Cores.** Em `PARTES` (`garagem/sua-pintura.ts`), diga quais cores da pintura são a principal, a secundária e a dos detalhes.
6. **Fotos do 2D.** De `apps/web`, com o nome da pasta: `node scripts/fotos-de-lado.mjs`, `fotos-de-cima.mjs` e `fotos-do-sol.mjs`.
7. **Conferir.** Mude `pronto` para `true` e rode `test/veiculos.test.ts`. Ele aponta em metros o que não bate entre o modelo e a ficha e diz qual adesivo cai fora da carroceria.

Na corrida, o campo `veiculo` do carro troca o F1 da equipe pelo veículo especial, no 2D e no 3D (`modeloDoCarro`). Para testar no 3D: `primeira-pessoa.html?carro=lotus98t`.

## De onde vieram os modelos especiais

- **Lotus 98T, McLaren MP4/5 e Williams FW16:** Sketchfab, CC BY 4.0 (créditos em cada pasta). `scripts/importar-lendarios.mjs` acerta a escala pelo carro real, separa rodas e volante e tira as marcas de cigarro.
- **Kart:** desenhado em código por `scripts/gerar-kart.mjs`.
- **Carros de coleção (MP4/4, 2019 a 2025 e o grid de 2013):** Sketchfab, com autor e licença no `CREDITOS.txt` de cada pasta. As fichas ficam em `veiculos-da-colecao.ts` e as cores do 2D em `CORES_DA_COLECAO` (`garagem/sua-pintura.ts`).

Um material com `mapaDeMetal: true` nos `extras` mantém as texturas de metal e aspereza do autor (a prata da Audi).

## O que o site garante sozinho

- `padronizar` (`veiculo3d.ts`) gira, escala e põe os pneus no chão. A escala é a mesma nos três lados: nada estica.
- `montarRoda` (`rodas.ts`) monta cada roda com um grupo de fora que esterça e um de dentro que rola no eixo do pneu.
- `porPiloto` (`garagem/piloto/no-carro.ts`) senta o piloto em qualquer carro. Ele só aparece onde alguém pilota ou veste algo: na corrida, no replay e na aba Capacete de Personalizar (o ângulo `capacete` de `cena.ts`). Na garagem, no perfil, na preparação e nas fotos o carro vai vazio, só com o volante (`porVolante`). O corpo é esculpido em `corpo.ts` (as formas vêm de `escultura.ts`) e o desenho do macacão é de `macacao.ts`. O centro da cabeça sai de `lugar.ts` nos carros de 2026 e da ficha (`piloto.cabeca`) nos outros; se o cockpit for mais estreito que os ombros, ponha o carro em `APERTADOS`.
- `montarVolante` (`garagem/piloto/volante.ts`) acha o volante de qualquer modelo (solta o que veio colado no cockpit e desenha um simples para quem não tem), mede a inclinação da coluna e o lugar das mãos. `criarBracos` (`garagem/piloto/bracos.ts`) prende os braços nele: a luva é modelada por `scripts/gerar-luva.mjs` (rode de novo depois de mexer nela), a manga sai de `manga.ts` e as cores da equipe de `pano-dos-bracos.ts`. Quem move na corrida é `primeira-pessoa/maos.ts`.
- `pintarVeiculo` (`pintura-do-veiculo.ts`) põe cores e acabamentos em qualquer modelo. Quem tem as cores na textura (carros de 2026 e históricos) troca cor por cor; os outros, uma cor por peça.
- `medidas2d` (`veiculo2d.ts`) tira da ficha o tamanho, as rodas e o espaço na pista. A foto de cima é tirada do próprio 3D pintado; sem ela, vale a silhueta com as mesmas cores.

## Capacetes

Os desenhos ficam em `garagem/piloto/capacetes.ts`: os dos pilotos, os dos carros de coleção e as skins dos baús. Quem aparece, nesta ordem: o capacete escolhido em Personalizar, o piloto da roleta em uso, o piloto do carro na corrida, quem corria com o carro de coleção e, por fim, o primeiro piloto da equipe.

Skin nova:

1. O desenho em `SKINS`, com o mesmo nome do cosmético `capacete:<nome>` de `packages/contracts/src/cosmeticos.ts`, e o nome nas duas línguas em `oficina/cosmeticos.ts`.
2. As fotos: de `apps/web`, `node scripts/fotos-dos-itens.mjs capacete`. Ela refaz também a folha vista de cima, que o mapa 2D usa.

Piloto novo na roleta precisa de um desenho em `DOS_PILOTOS`. `test/piloto.test.ts` confere os dois casos.

## Peças trocáveis (kit)

Um veículo pode ter peças que o jogador troca de graça e que só mudam o visual: nenhum número da
corrida muda. Hoje só o kart tem (bico, traseira, volante e rodas, com 3 opções cada).

- **Lista:** `KITS`, em `packages/contracts/src/kit.ts`. A primeira opção de cada peça é a de fábrica.
- **Texto salvo:** `bico-asa.rodas-raios`, só com o que saiu da fábrica. Sem nada trocado, o campo
  `kit` não existe. Peça ou opção que o veículo não tem é ignorada.
- **No modelo 3D:** todas as opções ficam no mesmo arquivo, cada uma num nó com os extras `peca`,
  `opcao` e `fabrica`. `montarKit` (`garagem/kit.ts`) tira da cena as que não foram escolhidas.
- **No 2D e no pit stop:** com kit, a foto é tirada do próprio modelo no navegador.
- **Na tela:** nomes e câmera de cada peça em `personalizar/textos-do-kit.ts`; as fotos das cartas
  saem de `node scripts/fotos-dos-itens.mjs kart-`.

Para dar peças a outro veículo: acrescente a lista em `KITS`, marque os nós do modelo com os extras,
escreva os textos e tire as fotos.
