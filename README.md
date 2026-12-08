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
- **Campeonato completo:** classificação de todos os pilotos e construtores
- **História da F1:** os campeões de pilotos e de construtores de cada ano desde 1950, o ranking dos maiores campeões e a página de qualquer temporada encerrada, com classificação, equipes e o vencedor de cada corrida. A API guarda os campeões no banco na primeira vez e não consulta de novo
- **Dicionário de equipes:** as 214 equipes que já correram na F1, com busca e o grid atual em destaque. Cada equipe tem ficha com fundação, fundador e sede (do Wikidata, quando existem), estreia, corridas, vitórias, pódios, poles, títulos de construtores e de pilotos, a temporada atual e um resumo da história com o crédito da Wikipédia
- **Dicionário de circuitos:** as 78 pistas que já receberam a F1, com inauguração, quantos GPs recebeu, quem mais venceu (pilotos e equipes), o vencedor de cada ano e a próxima corrida no calendário. Ligado ao resultado de cada GP e às temporadas antigas
- **Pilotos da história:** os 885 pilotos que já correram na F1, com busca, os campeões em destaque e a ficha de cada um (nascimento, temporadas, corridas, vitórias, pódios, poles, títulos, equipes e resumo da Wikipédia). O nome dos pilotos nas temporadas antigas, nas equipes e nos circuitos leva até a ficha
- **Glossário da F1:** 41 termos e regras explicados em português (DRS, undercut, safety car, parc fermé, teto de gastos...), com busca sem acento, filtro por categoria, link direto para cada termo e atalhos para as páginas do site. As siglas do resultado do GP e o botão do DRS na garagem levam até a explicação
- **Evolução dos carros:** as dez eras da F1, do motor dianteiro de 1950 à aerodinâmica ativa de 2026, com o que mudou em cada uma, os carros que marcaram época e links para as temporadas e para o glossário
- **O carro por dentro:** carro em 3D com nove peças numeradas (asa dianteira, pneus, assoalho, volante, halo, sidepods, unidade de potência, asa traseira e difusor). Ao escolher uma, a câmera foca nela e aparece o que ela faz, com links para o glossário
- **Comparar pilotos:** dois pilotos lado a lado, com quem terminou à frente nas corridas e no grid, os números da temporada e um gráfico dos pontos acumulados etapa a etapa
- **Grid de pilotos:** busca ao vivo por piloto ou equipe, filtro por equipe e paginação
- **Garagem 3D:** o carro de 2026 da equipe de cada piloto em 3D, com o número dele, mostrado com three.js. Oito equipes usam modelos do Sketchfab com licença CC BY 4.0 (créditos em `apps/web/public/modelos/*/CREDITOS.txt`), e Alpine, Racing Bulls e Williams usam a mesma malha com pintura feita pelo site. Dá para girar, aproximar e abrir o DRS. Quem prefere menos movimento vê o carro parado, sem WebGL aparece uma foto do carro de lado, e a biblioteca 3D só é baixada nessa página
- **Garagem com peças:** escolha a base do carro (2026 e uma das 11 equipes) e troque pintura, volante e peças em seis abas: aerodinâmica (asas, assoalho, laterais), mecânica (suspensões, freios, câmbio, pneus), potência (motor, bateria, módulo ECU) e acerto (altura, balanço de freio, diferencial). Cada equipe só usa as peças do nível de tecnologia dela, a atualização de motor fica para quem fabrica o próprio, e tudo cabe num teto de gastos. Os seis atributos (reta, curvas, tração, frenagem, energia e confiabilidade) e a nota geral mudam na hora, cada peça mostra o seu efeito, o carro 3D mostra as asas, o assoalho e os compostos, e o endereço vira um link que reproduz a montagem. As regras ficam em `packages/contracts` para a API poder conferir um carro. Peças, preços e níveis são fictícios
- **Meu carro:** guarde até dois carros com nome e exponha um deles em `/meu-carro`, com o carro 3D, a nota e os atributos. Por enquanto ficam no navegador; o plano para conta, perfil e corridas está em [`docs/perfil-e-corridas.md`](docs/perfil-e-corridas.md)
- **Página do piloto:** a temporada corrida a corrida e os números da carreira (estreia, corridas, vitórias, pódios, poles e anos de título)
- **Grid sempre atualizado:** a API reimporta a temporada sozinha quando a última importação passa de 24 horas, e o administrador ainda pode importar na hora com um clique. Os campeões das temporadas passadas ficam guardados no banco, então só os anos que faltam são consultados
- **Cadastro e edição** de pilotos e equipes, com prévia em tempo real e acesso restrito ao administrador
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
pnpm --filter @drs/api gerar-credenciais
pnpm db:up
pnpm --filter @drs/api db:migrate
pnpm dev
```

O comando `gerar-credenciais` pede a senha do administrador sem exibi-la e grava `ADMIN_SENHA_HASH` e `SEGREDO_DA_SESSAO` em `apps/api/.env`. Em terminais que não aceitam digitação oculta, use `--arquivo <caminho>`: a senha é lida de um arquivo, que é apagado em seguida.

Use a mesma senha em `.env` e em `apps/api/.env`. A interface fica em `http://localhost:5173` e a API em `http://localhost:3333`.

### Modo demonstração

Para rodar sem Docker, defina `ARMAZENAMENTO=memoria` em `apps/api/.env`. A API passa a guardar os dados em memória, e eles somem ao reiniciar.

A escolha do armazenamento é feita por uma fábrica (`apps/api/src/infra/criar-repositorios.ts`): o resto da aplicação recebe os repositórios pelas interfaces e não sabe qual implementação está em uso.

## Segurança

- Leitura pública; cadastrar, editar e excluir exigem a sessão de administrador
- Senha guardada apenas como hash scrypt, comparada em tempo constante, com no mínimo 12 caracteres
- Sessão assinada com HMAC-SHA256, válida por 8 horas
- Login limitado a 5 tentativas por minuto por IP e limite geral de 300 requisições por minuto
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
- `pnpm test:e2e`: Playwright no Chrome, no desktop e no celular. Sobe a API em modo memória e o site já compilado, entra como administrador e cadastra, edita, busca e exclui um piloto de verdade

## Limitações conhecidas

O que ainda não funciona tão bem quanto deveria, e por onde seguir.

- **Servidor gratuito que dorme.** A API roda no plano gratuito do Render, que a desliga depois de 15 minutos parada. O workflow `API acordada` chama a API a cada 5 minutos para ela não dormir, mas o GitHub pode atrasar essas chamadas em horários cheios, e aí a primeira visita espera de 30 a 60 segundos. O cache em memória também se perde a cada reinício. _Próximo passo:_ guardar no banco os dados que mudam pouco ou passar para um plano que não dorme.
- **Jolpica instável.** As listas completas de equipes e de pilotos da história são paginadas e ficam só no cache em memória. Quando a Jolpica falha, `/equipes` mostra apenas o grid atual e as páginas da história ficam sem dados. _Próximo passo:_ guardar essas listas no banco, como já acontece com os campeões e as fotos dos pilotos.
- **Dependência de fontes externas.** OpenF1, Jolpica, Wikipédia, Wikidata e o RSS de notícias são de terceiros. Se uma delas mudar o formato, a validação recusa a resposta e a página fica sem aquele dado, e hoje não há registro de erros em produção para avisar. _Próximo passo:_ registrar os erros da API e do site num serviço de monitoramento.
- **Inglês incompleto.** As telas de administração (entrar, cadastrar e editar pilotos e equipes) ainda estão só em português. _Próximo passo:_ traduzir essas telas com o mesmo `useTextos` do resto do site.
- **Fotos de pilotos mal enquadradas.** A foto é a principal do artigo da Wikipédia, e algumas cortam o rosto no cartão. _Próximo passo:_ guardar no banco um enquadramento por piloto, ou escolher a foto à mão quando a automática não serve.
- **Carros 3D grandes e três pinturas próprias.** Os carros vêm de modelos do Sketchfab com licença CC BY 4.0. Com a malha comprimida em meshopt, cada um baixa uns 3 a 4,5 MB de malha e texturas na primeira vez, e depois fica guardado no navegador. Antes dele aparece uma versão leve de ~300 KB, com menos detalhes e texturas menores, que ocupa o palco por um ou dois segundos. Alpine, Racing Bulls e Williams não têm modelo gratuito com licença, então usam a malha do FW48 com pintura feita pelo site, que não reproduz todos os detalhes do carro real. _Próximo passo:_ trocar as três pinturas próprias se surgirem modelos licenciados.
- **Desempenho no celular.** As notas do Lighthouse no celular ficam por volta de 90, medidas localmente, e o maior conteúdo aparece em uns 3 segundos porque o site é todo renderizado no navegador. Sem placa de vídeo, o 3D só começa no primeiro toque e sem sombras. _Próximo passo:_ conferir no PageSpeed do site no ar e pré-renderizar as páginas que não dependem de dados ao vivo.
- **Content Security Policy rígida.** O site não aceita `eval` nem incorporações de outros sites. As exceções são WebAssembly (`'wasm-unsafe-eval'`), que o decodificador meshopt dos carros 3D usa, e endereços `blob:`, por onde o carregador lê as texturas embutidas na versão leve de cada carro. Cada novo domínio de imagens também precisa entrar na política. _Próximo passo:_ manter a regra e liberar só o necessário, caso a caso.

## Versão 1

A primeira versão, em Laravel, está preservada na tag [`v1.0.0`](https://github.com/mtepeaceful/DRS/tree/v1.0.0).

## Aviso

Projeto pessoal, sem fins lucrativos e sem afiliação com a Fórmula 1, a FIA ou as equipes. Nomes, marcas e logos pertencem aos seus respectivos donos e são usados apenas para identificação. Dados da temporada fornecidos pela [OpenF1](https://openf1.org) e pela [Jolpica](https://github.com/jolpica/jolpica-f1).
