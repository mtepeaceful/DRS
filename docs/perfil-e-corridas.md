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

- **Simulador** (`packages/contracts/src/corrida.ts`): volta a volta, com semente. Ritmo = atributos × pesos da pista, acerto (asas e altura), pneus, modo do motor, bateria, chuva e um pouco de sorte; a confiabilidade decide as quebras. A mesma semente sempre dá a mesma corrida, então só a semente e os carros são guardados e o replay refaz a corrida.
- **24 pistas** com voltas, pesos e chance de chuva. Traçados de [bacinger/f1-circuits](https://github.com/bacinger/f1-circuits) (MIT, licença em `apps/web/src/features/corrida/TRACADOS-LICENCA.md`).
- **Treino** (`POST /conta/corridas/treino`): contra o carro oficial de uma equipe. Vitória 30 CR, derrota 10. Sem conta, roda só no navegador e não vale créditos.
- **Valendo pontos** (`POST /conta/corridas/valendo`): contra o carro exposto de alguém com pontos e nota parecidos. Vitória +30 pontos e 120 CR; derrota −20 pontos e 40 CR. Divisões: Kart, F4 (300), F3 (600), F2 (1.000) e F1 (1.500). Ranking em `/ranking`.
- **Desafio de amigo:** pelo perfil (`POST /conta/desafios/perfil`) ou por link (`POST /conta/desafios` cria, `GET /desafios/:codigo` abre e `POST /conta/desafios/:codigo/aceitar` corre). O link guarda o carro de quem desafiou como estava na hora e vale 7 dias. Não mexe no ranking: mostra o placar da dupla e paga 20 CR para cada um nos 3 primeiros desafios do dia da dupla.
- **Limites:** prêmio cheio nas 10 primeiras corridas do dia (depois, 10%) e no máximo 60 corridas por dia, no horário de Brasília.
- Corridas valendo e desafios ficam na tabela `corridas`, com replay em `/corrida/:id` e histórico no perfil.

## Próximos passos

1. **Peças no 3D:** freios em brasa, laterais, suspensão, luzes da bateria e altura do carro aparecendo no modelo.
2. **Anos antigos:** um modelo 3D por era para liberar `base.ano` além de 2026.
