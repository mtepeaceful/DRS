# Perfil, carros guardados e corridas

Como a garagem com peças se liga ao perfil do usuário e às corridas que ainda vão existir.

## O que já existe

- **Regras num lugar só:** `packages/contracts/src/garagem.ts` guarda as regras das peças (custo, nível de tecnologia, efeito nos atributos), o teto de gastos, a nota geral e o formato do carro montado. O site usa essas regras para montar o carro, e a API vai usar as mesmas para conferir um carro.
- **Textos separados das regras:** nomes, descrições e o visual 3D de cada peça ficam em `apps/web/src/features/montagem/catalogo.ts` (e `catalogo.en.ts`).
- **Seis atributos e uma nota geral:** reta, curvas, tração, frenagem, energia e confiabilidade, de 0 a 100. A nota geral é a média pelos pesos de `PESOS_DA_NOTA`.
- **Até dois carros por pessoa** (`LIMITE_DE_CARROS`), guardados hoje no navegador (`drs:meus-carros`), e um deles exposto em `/meu-carro`.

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

## Próximos passos

1. **Conta de usuário:** login (por exemplo, com e-mail ou Google) e uma tabela `carros` na API com o JSON acima, o dono e qual está exposto. Na primeira entrada, os carros do navegador sobem para a conta.
2. **Perfil público:** `/u/:apelido` com o carro exposto, a nota e o histórico de corridas.
3. **Corridas por pontos:** a API simula a corrida com os atributos de cada carro, o perfil da pista (reta, curvas, frenagem) e um pouco de sorte, e explica o resultado. As regras rodam só no servidor, a partir de `fichaDoCarro`, para ninguém mandar um carro acima do teto.
4. **Desafiar um amigo:** um link de desafio ou um botão no perfil do amigo, além das corridas contra outros usuários.
5. **Peças no 3D:** freios em brasa, laterais, suspensão, luzes da bateria e altura do carro aparecendo no modelo.
