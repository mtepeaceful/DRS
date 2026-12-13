# Perfil, carros guardados e corridas

Como a garagem com peças se liga ao perfil do usuário e às corridas que ainda vão existir.

## O que já existe

- **Regras num lugar só:** `packages/contracts/src/garagem.ts` guarda as regras das peças (custo, nível de tecnologia, efeito nos atributos), o teto de gastos, a nota geral e o formato do carro montado. O site usa essas regras para montar o carro, e a API vai usar as mesmas para conferir um carro.
- **Textos separados das regras:** nomes, descrições e o visual 3D de cada peça ficam em `apps/web/src/features/montagem/catalogo.ts` (e `catalogo.en.ts`).
- **Seis atributos e uma nota geral:** reta, curvas, tração, frenagem, energia e confiabilidade, de 0 a 100. A nota geral é a média pelos pesos de `PESOS_DA_NOTA`.
- **Até dois carros por pessoa** (`LIMITE_DE_CARROS`). Sem conta, ficam no navegador (`drs:meus-carros`); com conta, na tabela `garagens`, e o carro exposto aparece em `/perfil/@apelido`.

## O carro montado

```json
{
    "versao": 1,
    "nome": "Rossa veloz",
    "base": { "ano": 2026, "equipe": "ferrari" },
    "pecas": { "pneus": "macio", "freios": "pincas" },
    "pintura": null,
    "volante": "mclaren"
}
```

- `pecas` guarda só o que mudou da montagem padrão.
- `fichaDoCarro(carro)` confere o carro com as regras (equipe que existe, peças liberadas para ela, dentro do teto) e devolve a montagem, os atributos e a nota.
- `versao` muda quando o formato mudar, para converter os carros antigos.
- `base.ano` só aceita 2026 por enquanto. Cada ano novo pede um modelo 3D por carro.

## Economia da garagem

- Regras em `packages/contracts/src/economia.ts`. Toda conta começa com **1.500 créditos (CR)**.
- **Preço da peça:** `150 × custo + 100 × nível de tecnologia` (peças de custo zero são grátis). Vender devolve metade; não dá para vender peça em uso.
- **Evolução:** cada peça comprada sobe do nível 1 ao 5 (200, 400, 700 e 1.100 CR). Cada nível soma 2 pontos no atributo principal da peça e 0,5 mi no custo para o teto.
- **Bases:** as duas primeiras equipes são grátis (uma por vaga); as outras custam 1.000 CR.
- **God mode:** não paga nada e não passa pela conferência.
- Na API: `GET /conta/carteira`, `POST /conta/loja/{comprar,evoluir,vender}` e `POST /conta/loja/base`. Guardar um carro (`PUT /conta/garagem`) confere peças, base e teto.

## Corridas

- **Corrida ao vivo** (`packages/contracts/src/corrida-ao-vivo.ts`, motor da versão 4): o seu carro larga com os **22 pilotos oficiais**, 2 por equipe (e, valendo ou contra amigo, mais o carro do outro usuário). A corrida anda uma volta por vez; a cada volta você decide:
    - **Box:** parar e pôr macio, médio, duro, intermediário ou de chuva. A perda é o pit lane real da pista (`PERDA_NO_BOX`, 18,5 a 28,5 s, contando 65% porque a corrida é curta) mais a parada: 2,0 a 3,2 s pela nota dos mecânicos, com 2% a 5% de chance de pneu preso (+3 a +10 s). Se os dois carros da mesma equipe param na mesma volta, o segundo espera o primeiro (double stack); as equipes evitam isso, menos na troca por chuva.
    - **Motor:** econômico, normal ou ataque (mais rápido, gasta mais bateria e arrisca mais quebra).
    - **Boost de ultrapassagem:** uma carga, que recarrega em 4 voltas depois de usada (a barra enche na tela; corridas guardadas nas versões 3 a 5 tinham 3 cargas sem recarga), vale uma volta e só a até 1 s do carro da frente; gasta bateria. Vale na hora: liga na volta em que o seu carro está na tela (o servidor refaz essa volta e as seguintes com a decisão nova). Se não pegar (longe, sem carga ou pista neutralizada), a tela avisa.
    - **Box com confirmação:** escolher o pneu pergunta "Parar no box no fim da volta N?"; dá para cancelar até a parada. Motor muda a partir da próxima volta. Na última volta não há box.
    - **Câmera:** zoom de 1,7× que segue o seu carro (siglas dos outros pilotos de perto); "Ver a pista inteira" solta a câmera.
    - **Carro:** reta, curva, tração e frenagem fazem o ritmo (pesos da pista; na chuva, tração e curva pesam mais). Energia é o tamanho da bateria; confiabilidade, a chance de quebra. Acerto certo para a pista (altura e asa) vale até 0,5 s por volta. O pneu da garagem é só a cor da faixa: o composto é escolhido na largada e no box.
    - **Piloto** (`grid-oficial.ts`): ritmo (±3 pontos no carro), ataque (a diferença que precisa para passar e para segurar), largada (1ª volta), pneus (desgaste) e consistência (pesa na chuva; os incidentes usam). Carro de usuário corre com um piloto médio (50).
    - **Clima:** escolhido na largada: seco, chuva leve, chuva forte ou o da pista (sorteado pela chance real, pode começar no meio). Slick na chuva perde 6,5 a 13,6 s por volta; pneu de chuva no seco é lento e derrete.
    - **Incidentes e bandeiras** (motor da versão 4): erro (rodada, 3 a 8 s), toque com asa danificada (bandeira preta e laranja, −0,6 s por volta até o box) e batida. A chance por volta (`multiplicadorDeRisco`) sobe com consistência baixa, chuva, pneu errado ou gasto acima de 75%, briga colada e tráfego, modo ataque, boost, 1ª volta e relargada; cai muito com a pista neutralizada. Ultrapassagem que fica por pouco pode virar toque. A volta do incidente tem amarela no trecho (ultrapassar fica mais difícil, quem vem atrás tira o pé). Batida ou quebra podem chamar o VSC (1 volta, 2 na longa: todos devagar, distâncias mantidas, box a 65%), o safety car (2 voltas, 3 na longa: pelotão junto, box pela metade, double stack liberado, relargada lançada) ou, rara, a vermelha (troca de pneu e conserto grátis, relargada parada). No máximo 2 neutralizações por corrida (3 na longa); nas 2 últimas voltas o safety car vira VSC e o VSC só amarela. Retardatário prestes a levar volta recebe bandeira azul. Em 1.000 corridas: safety car em ~35%, VSC em ~31%, vermelha em ~2% (~10% na chuva forte). A tela mostra a bandeira ao lado da volta (com a explicação do glossário), o traçado âmbar ou vermelho, o safety car na pista, os avisos no seu cockpit e o risco de erro (baixo, médio ou alto) da sua próxima volta.
    - Os carros oficiais (e o do outro usuário) decidem sozinhos. Mesma semente e mesmas decisões dão a mesma corrida. No fim, a tela mostra também os construtores da corrida (pontos 25-18-15… dos dois carros somados).
- **Tela da corrida:** a corrida abre numa tela separada, em tela cheia, por cima da página de configurações (`ao-vivo/TelaDaCorrida.tsx`, um diálogo com a rolagem da página travada): classificação → luzes → corrida. Barra no topo (sair, volta, bandeira, chuva, posição, velocidade, pausar, pular para o fim), rádio à esquerda, mapa no meio, torre de posições à direita e os controles embaixo (pneu, bateria, motor 1 2 3, box P com confirmação, boost B). Atalhos: B boost, P box, 1-3 motor, Z câmera, Espaço ou Esc pausa (aviso na primeira corrida, guardado em `drs:atalhos-vistos`). No celular os blocos empilham. Recarregar a página no meio ainda não volta para a corrida (a sala volta, porque o servidor reenvia a fase aberta).
- **Classificação** (`packages/contracts/src/classificacao.ts`): Q1 (passam 17), Q2 (passam 10) e Q3 (decide a pole), cada sessão com uns 7 s de animação narrada pelo rádio e o grid saindo dali. Antes de cada sessão em que você está, 8 s para decidir (senão a equipe decide): hora de sair (cedo, ou tarde: pista 0,2 s mais rápida, mas 15% de chance de vermelha tirar a volta), volta segura ou no limite (−0,25 s, 1 em 5 anulada pelo limite de pista) e, no Q1 e Q2, pneu novo ou poupar (+0,3 s agora, −0,15 s no Q3). Obrigatória em valendo, desafio e sala (o servidor recusa as voltas com `FALTA_A_CLASSIFICACAO`); o treino tem "Largar sem classificação" (larga no grid antigo). Rotas: `POST /conta/corridas/:id/classificacao` roda a próxima sessão (depois do Q3 devolve a nova largada). Na sala, o servidor manda `decidir`, cada um responde `classificacao`, e todos recebem `sessao`.
- **Luzes da largada:** 5 luzes, uma por segundo, e apagam de 0,2 a 3 s depois (sorteado no servidor, a resposta de `POST /conta/corridas/:id/luzes` só chega quando apagam; na sala, as mensagens `luzes` e `apagar`). Aperte Espaço ou LARGAR: antes de apagar é largada queimada (+5 s no tempo final, aviso da FIA na 1ª volta e punição na última); até 0,2 s ganha até 0,3 s na 1ª volta; até 0,35 s é normal; mais devagar perde até 0,5 s; sem apertar (ou com "Largada automática") conta como média. O servidor só aceita a reação medida pela tela até 0,5 s abaixo e 0,05 s acima do que ele viu passar (`POST /conta/corridas/:id/luzes/reacao`; na sala, `reacao` e `reacoes`). Os oficiais reagem pela sorte (canal 12).
- **Rádio** (`ao-vivo/radio.ts`): no lugar do log, no topo ao lado dos controles: a última mensagem em destaque e as 3 anteriores. A FIA avisa bandeiras, safety car, VSC, punições, abandonos e a volta mais rápida (no fim); a equipe avisa box, pneu gasto, bateria baixa, boost liberado (a até 1 s do carro da frente), dano, chuva e as suas posições. Todos os momentos continuam na lista do fim da corrida.
- **Grid oficial** (`GET /corridas/grid`, página `/corrida/grid`): a API calcula as notas dos resultados da temporada na Jolpica (`FonteGridJolpica`, recalcula a cada 12 h sem fazer a largada esperar):
    - nota do carro pelos pontos do construtor (61 ao último, 77 ao primeiro); perfil de reta/curva/tração/frenagem pela classificação da equipe em cada pista cruzada com os pesos da pista; confiabilidade pelos abandonos; mecânicos pelo tempo no pit lane comparado à mediana de cada corrida;
    - pilotos comparados ao companheiro de equipe (mesmo carro): classificação e chegada (ritmo), posições ganhas (ataque e largada) e abandonos (consistência); poucas corridas puxam a nota para 50. A Jolpica não separa batida de quebra, e não há dado de desgaste de pneu (fica 50).
    - Sem dados (Jolpica fora), vale a reserva `gridDeReserva()`: grid de 2026 com carro pelo nível de tecnologia e todos os pilotos e mecânicos em 50.
- **Duração:** normal (12 voltas) ou longa (24). Na tela, cada volta leva uns 10 s (2× e 4× para acelerar).
- **Contra trapaça:** com conta, a corrida roda no servidor (`POST /conta/corridas` larga, `POST /conta/corridas/:id/volta` manda a decisão e recebe a volta, `POST /conta/corridas/:id/decisao` muda a decisão de uma das 2 últimas voltas já entregues e devolve as voltas refeitas, `POST /conta/corridas/:id/fim` termina no piloto automático e dá o resultado; a última volta não traz o resultado, ele sai no `/fim` quando a tela chega ao fim, para o boost ainda valer na última volta). As corridas novas ficam guardadas na versão 6 (sozinho) e 7 (sala), com o boost que recarrega, e a coluna `largada` (migração 0017) guarda o grid da classificação e as reações às luzes, para o replay refazer igual. Na sala ao vivo, a mudança vai pela mensagem `decisao`, todos recebem `refeitas`, e o resultado chega na mensagem `fim` 18 s depois da última volta. A semente não sai do servidor. Cada usuário tem uma corrida por vez; largar outra ou ficar 10 min parado termina a anterior no piloto automático. Se o servidor reiniciar no meio, a corrida some sem custo. Sem conta, o treino roda no navegador e não vale créditos.
- **24 pistas** com pesos e chance de chuva. Traçados de [bacinger/f1-circuits](https://github.com/bacinger/f1-circuits) (MIT, licença em `apps/web/src/features/corrida/TRACADOS-LICENCA.md`).
- **Treino:** contra os oficiais. Créditos pela posição, de 40 (1º) a 10 (último).
- **Valendo pontos:** entra no grid o carro exposto de alguém com pontos e nota parecidos. Chegar na frente dele vale +30 pontos; atrás, −20. Créditos pela posição, de 120 (1º) a 30 (último). Divisões: Kart, F4 (300), F3 (600), F2 (1.000) e F1 (1.500). Ranking em `/ranking`.
- **Desafio de amigo:** pelo apelido (modo `amigo`) ou por link (`POST /conta/desafios` cria, `GET /desafios/:codigo` abre, e quem aceita larga com o modo `link`). O link guarda o carro de quem desafiou como estava na hora e vale 7 dias. Não mexe no ranking: mostra o placar da dupla e paga 20 CR para cada um nos 3 primeiros desafios do dia da dupla.
- **Sala ao vivo** (`/sala/:codigo`, até 6 pessoas): quem cria escolhe pista, clima e duração (`POST /conta/salas`); quem abre o link entra no lobby e vê apelido, divisão, vitórias, placar e o carro de cada um, escolhe o próprio carro e marca "pronto". A corrida é uma só no servidor (salas na memória da API, `application/corrida/salas.ts`): cada volta anda quando todos os conectados pedem (ou depois de 8 s), e todos recebem a mesma volta. As mensagens vão por WebSocket direto na API (`/salas/:codigo/ao-vivo`), com um bilhete de uso único pedido pela conta (`POST /conta/salas/:codigo/bilhete`), porque o cookie não vai para o domínio da API. Quem cai volta para a mesma corrida; sem ninguém conectado, ela termina no automático. Fecha como desafio: crédito pela posição, uma linha guardada por dupla (versão 5, com as decisões de todos, para placar e replay). Um deploy ou reinício da API derruba as salas abertas.
- **Limites:** prêmio cheio nas 10 primeiras corridas do dia (depois, 10%) e no máximo 60 corridas por dia, no horário de Brasília.
- Corridas valendo e desafios ficam na tabela `corridas` (`versao` 4 guarda a semente, o grid com os pilotos, o clima e as suas decisões; a `versao` 3 é o mesmo motor com `incidentes: false`; a `versao` 2, de 1 carro por equipe, refaz com o motor congelado em `corrida-ao-vivo-v2.ts`; a `versao` 1 é a corrida antiga de dois carros), com replay em `/corrida/:id` e histórico no perfil.

## Próximos passos

1. **Peças no 3D:** freios em brasa, laterais, suspensão, luzes da bateria e altura do carro aparecendo no modelo.
2. **Anos antigos:** um modelo 3D por era para liberar `base.ano` além de 2026.
