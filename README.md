# DRS

**Data Retrieval System**: busca os dados da Fórmula 1 (pilotos, equipes, corridas e a história desde 1950) e apresenta tudo num painel com interface inspirada na identidade visual das corridas.

**Acesse:** https://drs-umcj.onrender.com

![Página inicial do DRS com a contagem regressiva para o GP de Las Vegas, a classificação do campeonato e as últimas notícias](docs/home.png)

![Demonstração: o carro em 3D com as peças explicadas, o glossário com busca e a troca para inglês, e a evolução dos carros desde 1950](docs/demo.gif)

A sigla é um trocadilho com o DRS da F1, o Drag Reduction System, a asa traseira móvel que abre na reta. Por isso o logo é uma asa, e o flap abre sempre que a aplicação busca dados.

## Funcionalidades

- **Página inicial:** próxima corrida com contagem regressiva e programação no fuso de quem visita, campeonato de pilotos e de construtores, último pódio, onde assistir no Brasil e últimas notícias
- **Lembrete antes da corrida:** um botão adiciona o fim de semana ou as próximas corridas ao calendário do celular ou do computador (arquivo `.ics`), com aviso uma hora antes da largada e meia hora antes da classificação e da sprint
- **Fotos de uso livre:** as fichas de pilotos, equipes e circuitos mostram a foto principal do artigo da Wikipédia quando ela está no Wikimedia Commons, com autor e licença
- **Calendário e fim de semana:** todas as etapas com data, circuito e vencedor; em cada GP, a corrida (largada, posições ganhas, tempo, abandonos e volta mais rápida), a sprint e a classificação com Q1, Q2 e Q3
- **Como foi a corrida:** desde 2023, cada GP mostra os pneus volta a volta, as paradas mais rápidas da corrida e do ano, o que a direção de prova decidiu, clima, velocidade máxima e melhores setores. Pneus que não batem com as paradas ficam de fora
- **O que muda em 2027:** regras de motor, carro e corrida comparadas com 2026, com o texto da FIA como fonte
- **Campeonato completo:** classificação de todos os pilotos e construtores
- **História da F1:** os campeões de pilotos e de construtores de cada ano desde 1950, o ranking dos maiores campeões e a página de qualquer temporada encerrada, com classificação, equipes e o vencedor de cada corrida. A API guarda os campeões no banco na primeira vez e não consulta de novo
- **Recordes:** vitórias, poles, voltas mais rápidas, pódios, Grand Chelem e sequências de pilotos, equipes e motores, em toda a história ou por década
- **Fichas com dados históricos:** traçados antigos e telemetria da volta da pole nos circuitos, carros, motores e linhagem nas equipes, companheiros, parentes e prêmios de piloto do dia nos pilotos
- **Dicionário de equipes:** as 214 equipes que já correram na F1, com busca e o grid atual em destaque. Cada equipe tem ficha com fundação, fundador e sede (do Wikidata, quando existem), estreia, corridas, vitórias, pódios, poles, títulos de construtores e de pilotos, a temporada atual e um resumo da história com o crédito da Wikipédia
- **Dicionário de circuitos:** as 78 pistas que já receberam a F1, com inauguração, quantos GPs recebeu, quem mais venceu (pilotos e equipes), o vencedor de cada ano e a próxima corrida no calendário. Ligado ao resultado de cada GP e às temporadas antigas
- **Pilotos da história:** os 885 pilotos que já correram na F1, com busca, os campeões em destaque e a ficha de cada um (nascimento, temporadas, corridas, vitórias, pódios, poles, títulos, equipes e resumo da Wikipédia). O nome dos pilotos nas temporadas antigas, nas equipes e nos circuitos leva até a ficha
- **Glossário da F1:** 62 termos e regras explicados em português (DRS, undercut, safety car, parc fermé, teto de gastos...), com busca sem acento, filtro por categoria, link direto para cada termo e atalhos para as páginas do site. As siglas do resultado do GP e o botão do DRS na garagem levam até a explicação
- **Evolução dos carros:** as dez eras da F1, do motor dianteiro de 1950 à aerodinâmica ativa de 2026, com o que mudou em cada uma, os carros que marcaram época e links para as temporadas e para o glossário
- **O carro por dentro:** carro em 3D com nove peças numeradas (asa dianteira, pneus, assoalho, volante, halo, sidepods, unidade de potência, asa traseira e difusor). Ao escolher uma, a câmera foca nela e aparece o que ela faz, com links para o glossário
- **Caminho dos dados:** em `/carro?ver=dados`, um tour de 20 paradas do sensor no pneu até a tela, passando pelo circuito e pela central de TV, com filtro por tipo de dado e fonte em cada parada. Funciona em lista para quem não tem 3D
- **Comparar pilotos:** dois pilotos lado a lado, com quem terminou à frente nas corridas e no grid, os números da temporada e um gráfico dos pontos acumulados etapa a etapa
- **Grid de pilotos:** busca ao vivo por piloto ou equipe, filtro por equipe e paginação
- **Garagem 3D:** o carro de 2026 da equipe de cada piloto em 3D, com o número dele, mostrado com three.js. Oito equipes usam modelos do Sketchfab com licença CC BY 4.0 (créditos em `apps/web/public/modelos/*/CREDITOS.txt`, junto com os três carros do Senna), e Alpine, Racing Bulls e Williams usam a mesma malha com pintura feita pelo site. Dá para girar, aproximar e abrir o DRS. Quem prefere menos movimento vê o carro parado, sem WebGL aparece uma foto do carro de lado, e a biblioteca 3D só é baixada nessa página
- **Garagem com peças:** escolha a base do carro (2026 e uma das 11 equipes) e troque pintura, volante e peças em seis abas: aerodinâmica (asas, assoalho, laterais), mecânica (suspensões, freios, câmbio, pneus), potência (motor, bateria, módulo ECU) e acerto (altura, balanço de freio, diferencial). Cada equipe só usa as peças do nível de tecnologia dela, a atualização de motor fica para quem fabrica o próprio, e tudo cabe num teto de gastos. Os seis atributos (reta, curvas, tração, frenagem, energia e confiabilidade) e a nota geral mudam na hora, cada peça mostra o seu efeito, o carro 3D mostra as asas, o assoalho e os compostos, e o endereço vira um link que reproduz a montagem. As regras ficam em `packages/contracts` para a API poder conferir um carro. Peças, preços e níveis são fictícios
- **Pintura e adesivos:** em `/personalizar`, cores, brilhos (fosco, metálico, cromado, camaleão), pinturas prontas e até oito adesivos arrastados direto no carro 3D, com o dedo ou o mouse. O visual aparece no perfil, nas fotos e na corrida em 2D e 3D. Os itens raros saem dos baús, e o carro do Senna é o prêmio máximo
- **Conta:** crie a conta com apelido, email e senha (com o botão de olho para conferir o que digitou), entre, troque a senha, peça uma senha nova por email, saia dos outros aparelhos ou exclua a conta em `/conta`. Os emails da conta (confirmar o email e trocar a senha) saem pelo Brevo, e quem marca a newsletter entra na lista depois de confirmar o email
- **Meu carro:** guarde até dois carros com nome e exponha um deles em `/meu-carro`, com o carro 3D, a nota e os atributos. Com a conta, os carros ficam no servidor (e os do navegador sobem para a conta ao entrar); sem a conta, ficam no navegador. O plano das corridas está em [`docs/perfil-e-corridas.md`](docs/perfil-e-corridas.md)
- **Corrida em 3D:** cada circuito tem o próprio asfalto, céu, luz, ar e efeitos, com quatro níveis de gráfico. Como funciona, como acertar uma pista e como mexer na qualidade: [`docs/sistema-visual.md`](docs/sistema-visual.md)
- **Perfil e garagens:** quem confirmou o email ganha o perfil aberto em `/perfil/@apelido`, com o carro exposto e o botão de compartilhar, e o carro aparece em `/garagens`, com filtro por equipe e nota. Apelidos com palavrão ou com cara de oficial (admin, suporte, drs) são recusados
- **God mode:** as contas de `EMAILS_DO_GOD_MODE` (com email confirmado) ganham uma chave na garagem e na conta. Ligada, tudo fica liberado para testar: carros, peças, visuais, tokens, títulos, roleta e baús sem espera (com 10 baús de teste por toque em `/oficina`), sem teto nem nível, com os botões Carro máximo e Aleatório e os números crus. O que se ganha e gasta assim fica numa carteira de teste, e a de verdade volta como estava ao desligar; os pontos das corridas são os de verdade. Item novo já nasce liberado, porque a regra lê as listas do jogo (`packages/contracts/src/god-mode.ts`). Os carros guardados assim ganham o selo God mode e valem no perfil e nas corridas
- **Página do piloto:** a temporada corrida a corrida e os números da carreira (estreia, corridas, vitórias, pódios, poles e anos de título)
- **Grid sempre atualizado:** a API reimporta a temporada sozinha quando a última importação passa de 24 horas. Os campeões das temporadas passadas ficam guardados no banco, então só os anos que faltam são consultados
- Logo e cores de cada equipe, e bandeira do país de cada piloto
- **Português e inglês:** um botão no cabeçalho troca o idioma do site inteiro, inclusive datas e números. A escolha fica salva, e um link com `?lang=en` abre o site direto em inglês
- Validação compartilhada entre API e interface, com mensagens em português
- Pode ser instalado no celular como app e mostra uma prévia com imagem quando o link é compartilhado
- Cada página carrega só quando é aberta, e um aviso explica a espera quando o servidor gratuito está acordando

## Tecnologias

- **API:** Node.js, TypeScript, Fastify, Drizzle ORM, PostgreSQL
- **Interface:** React, Vite, React Router, TanStack Query, React Hook Form
- **Compartilhado:** schemas Zod usados pelos dois lados
- **Qualidade:** Vitest, ESLint, Prettier, GitHub Actions
- **Hospedagem:** Render (API e site) e Neon (PostgreSQL)

## Arquitetura

Monorepo com pnpm workspaces:

```
apps/
  api/                Fastify
    src/domain/       entidades e erros de negócio, sem dependência de framework
    src/application/  casos de uso e portas (repositórios e fontes de dados externas)
    src/infra/        PostgreSQL com Drizzle, clientes das APIs da F1, RSS e rotas HTTP
  web/                React
    src/features/     telas organizadas por funcionalidade
    src/shared/       componentes, cliente HTTP e utilitários
packages/
  contracts/          schemas Zod compartilhados entre API e interface
```

A regra de dependência entre as camadas da API é verificada pelo ESLint: o domínio não importa a aplicação nem a infraestrutura, e a aplicação não importa a infraestrutura.

Os dados externos (OpenF1, Jolpica e o RSS de notícias) entram pela infraestrutura, são validados com Zod antes de chegar aos casos de uso e ficam em cache por alguns minutos. Se uma fonte falhar, a API mantém o último dado bom.

Os recordes e os dados históricos das fichas saem do [F1DB](https://github.com/f1db/f1db), resumidos em `apps/api/src/infra/acervo/dados`. Para atualizar depois de uma temporada, baixe o SQLite da versão nova e as listas `drivers`, `constructors` e `circuits` da Jolpica, e rode em `apps/api`:

```bash
node scripts/importar-f1db.mjs caminho/f1db.db pasta/das-listas-da-jolpica
```

Pneus, paradas e mensagens da direção de prova são importados da OpenF1 uma vez por corrida e guardados no banco.

## Decisões

- **Arquitetura em camadas só na API.** O domínio e os casos de uso não conhecem Fastify nem Drizzle, o que permite trocar o PostgreSQL pelo armazenamento em memória sem mexer no resto. No front, a organização por funcionalidade é suficiente.
- **Contratos em um pacote só.** Os schemas Zod de `packages/contracts` validam a entrada na API e tipam as respostas no front. Mudar um campo quebra a compilação dos dois lados ao mesmo tempo.
- **Cache no servidor e no banco.** As APIs públicas da F1 têm limite de uso. A temporada atual fica em cache por minutos, e os campeões dos anos encerrados vão para o banco uma vez, porque não mudam mais.
- **3D sob demanda.** O three.js só é baixado nas páginas que mostram o carro, quem prefere menos movimento vê o carro parado, aparelhos sem placa de vídeo desenham sem sombras e quem não tem WebGL recebe uma foto do carro de lado.
- **Idiomas sem biblioteca.** Cada tela declara os próprios textos em português e em inglês, e o TypeScript exige as mesmas chaves nos dois. Datas e números usam o `Intl` do navegador no idioma escolhido.
- **Imagens com licença clara.** As fotos vêm do Wikimedia Commons com autor e licença, e os textos da Wikipédia levam o crédito CC BY-SA.

## Como rodar

Pré-requisitos: Node.js 24, pnpm (via `corepack enable`) e Docker.

```bash
git clone https://github.com/mtepeaceful/DRS.git
cd DRS
pnpm install
cp .env.example .env
cp apps/api/.env.example apps/api/.env
pnpm db:up
pnpm --filter @drs/api db:migrate
pnpm dev
```

Use a mesma senha em `.env` e em `apps/api/.env`. A interface fica em `http://localhost:5173` e a API em `http://localhost:3333`.

### Modo demonstração

Para rodar sem Docker, defina `ARMAZENAMENTO=memoria` em `apps/api/.env`. A API passa a guardar os dados em memória, e eles somem ao reiniciar.

A escolha do armazenamento é feita por uma fábrica (`apps/api/src/infra/criar-repositorios.ts`): o resto da aplicação recebe os repositórios pelas interfaces e não sabe qual implementação está em uso.

### Scripts dos carros 3D

Rodam à mão, em `apps/web`, quando um carro muda. Os que tiram fotos usam o Chromium do Playwright.

| Comando                                  | O que faz                                                                                                                    |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `pnpm preparar-modelos`                  | Gera as versões completa e leve, a foto de lado e o volante de cada carro de `public/modelos`, e junta os arquivos repetidos |
| `pnpm juntar-repetidos`                  | Deixa uma cópia só das texturas e volantes iguais entre equipes                                                              |
| `pnpm gerar:texturas-4k <carro> [pasta]` | Texturas 4K de pintura e logos a partir dos arquivos originais (alisa os logos com `scripts/suavizar-logos.mjs`)             |
| `pnpm gerar:fotos-de-cima`               | Fotos de cima dos carros para o Pit Pop                                                                                      |
| `pnpm gerar:fotos-do-sol`                | Fotos de cima com o sol em 3 horários e 8 ângulos, para o brilho na corrida                                                  |

## Segurança

- Dados do grid só de leitura: vêm da importação automática, sem área de administrador
- Conta com email e senha (biblioteca Better Auth): a senha fica só como hash scrypt, a sessão vai num cookie `HttpOnly` e `SameSite=Lax` guardado no PostgreSQL, e o site fala com a conta pelo próprio domínio (`/api/conta`, repassado pelo Render), então o cookie nunca é de terceiros
- Entrar limitado a 5 tentativas por minuto; a mesma resposta para senha errada e email sem conta, e para pedir senha nova com ou sem conta
- Pedidos da conta vindos de outro site são recusados (checagem de origem)
- Limite geral de 300 requisições por minuto por IP
- Corpo das requisições limitado a 16 KB e validado pelos schemas compartilhados
- CORS restrito ao domínio do site, headers de segurança na API (Helmet) e Content Security Policy no site
- Consultas parametrizadas pelo Drizzle, com escape dos curingas da busca

## Testes

```bash
pnpm test
pnpm test:integracao
pnpm test:e2e
```

- `pnpm test`: testes de unidade e de rotas da API e testes das telas do front com Testing Library, com a API simulada pelo MSW
- `pnpm test:integracao`: repositórios contra o banco `drs_test`, criado automaticamente pelo Docker Compose
- `pnpm test:e2e`: Playwright no Chrome, no desktop e no celular. Sobe a API em modo memória e o site já compilado e navega como um visitante

## Limitações conhecidas

O que ainda não funciona tão bem quanto deveria, e por onde seguir.

- **Servidor gratuito que dorme.** A API roda no plano gratuito do Render, que a desliga depois de 15 minutos parada. O workflow `API acordada` chama a API a cada 5 minutos para ela não dormir, mas o GitHub pode atrasar essas chamadas em horários cheios, e aí a primeira visita espera de 30 a 60 segundos. O cache em memória também se perde a cada reinício. _Próximo passo:_ guardar no banco os dados que mudam pouco ou passar para um plano que não dorme.
- **Jolpica instável.** O resultado das corridas e o campeonato atual vêm dela. As listas de pilotos, equipes e circuitos têm uma cópia no repositório (F1DB), usada quando ela falha.
- **Dependência de fontes externas.** OpenF1, Jolpica, Wikipédia, Wikidata e o RSS de notícias são de terceiros. Se uma delas mudar o formato, a validação recusa a resposta e a página fica sem aquele dado, e hoje não há registro de erros em produção para avisar. _Próximo passo:_ registrar os erros da API e do site num serviço de monitoramento.
- **Fotos de pilotos mal enquadradas.** A foto é a principal do artigo da Wikipédia, e algumas cortam o rosto no cartão. _Próximo passo:_ guardar no banco um enquadramento por piloto, ou escolher a foto à mão quando a automática não serve.
- **Carros 3D grandes e três pinturas próprias.** Os carros vêm de modelos do Sketchfab com licença CC BY 4.0. Com a malha comprimida em meshopt, cada um baixa uns 3 a 4,5 MB de malha e texturas na primeira vez, e depois fica guardado no navegador. Antes dele aparece uma versão leve de ~300 KB, com menos detalhes e texturas menores, que ocupa o palco por um ou dois segundos. Alpine, Racing Bulls e Williams não têm modelo gratuito com licença, então usam a malha do FW48 com pintura feita pelo site, que não reproduz todos os detalhes do carro real. _Próximo passo:_ trocar as três pinturas próprias se surgirem modelos licenciados.
- **Desempenho no celular.** As notas do Lighthouse no celular ficam por volta de 90, medidas localmente, e o maior conteúdo aparece em uns 3 segundos porque o site é todo renderizado no navegador. Sem placa de vídeo, o 3D só começa no primeiro toque e sem sombras. _Próximo passo:_ conferir no PageSpeed do site no ar e pré-renderizar as páginas que não dependem de dados ao vivo.
- **Content Security Policy rígida.** O site não aceita `eval` nem incorporações de outros sites. As exceções são WebAssembly (`'wasm-unsafe-eval'`), que o decodificador meshopt dos carros 3D usa, e endereços `blob:`, por onde o carregador lê as texturas embutidas na versão leve de cada carro. Cada novo domínio de imagens também precisa entrar na política. _Próximo passo:_ manter a regra e liberar só o necessário, caso a caso.

## Versão 1

A primeira versão, em Laravel, está preservada na tag [`v1.0.0`](https://github.com/mtepeaceful/DRS/tree/v1.0.0).

## Aviso

Projeto pessoal, sem fins lucrativos e sem afiliação com a Fórmula 1, a FIA ou as equipes. Nomes, marcas e logos pertencem aos seus respectivos donos e são usados apenas para identificação. Dados da temporada fornecidos pela [OpenF1](https://openf1.org) e pela [Jolpica](https://github.com/jolpica/jolpica-f1). Dados históricos do [F1DB](https://github.com/f1db/f1db), sob a licença [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), resumidos e adaptados. Os dados da OpenF1 estão sob a licença CC BY-NC-SA 4.0, só para uso não comercial.
