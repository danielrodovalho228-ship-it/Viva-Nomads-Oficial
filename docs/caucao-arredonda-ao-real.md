# A caução arredonda ao real inteiro e nunca passa o teto (registo, 18/12/2026)

**A regra fechada** (coordenador, §54, que confirma o §39):

> caução = menor entre (metade do aluguel da estadia, arredondada a reais inteiros, metade para cima) e (o teto de 3 meses, arredondado para baixo a reais inteiros).

- **Base.** A caução de cada bloco é metade do valor do bloco. A soma no contrato fica no máximo em 3 aluguéis (Daniel, ORDEM-DUET-302).
- **A metade arredonda ao real, metade para cima.**
  - R$ 1.500,50 → R$ 1.501.
  - R$ 1.500,49 → R$ 1.500.
  - R$ 1.666,665 → R$ 1.667 (E1061, #4064).
- **O teto arredonda para baixo ao real.** Com aluguel em cêntimos, o teto exato tem cêntimos e a caução nunca o passa. A diferença é sempre a favor do morador e sempre menor que R$ 1.
  - R$ 12.999,99 → R$ 12.999 (aluguel de R$ 4.333,33).
  - 180 dias a R$ 1.999,99: R$ 5.999,97 → R$ 5.999.
  - **Um teto inteiro exato não perde R$ 1.** O floor corre sobre os cêntimos do teto. Exemplo: 3 × R$ 2.500,10 − R$ 1.500,30 dá R$ 6.000,00, que a vírgula flutuante entrega como 5.999,999…; fica em R$ 6.000.
- **Valores por bloco.** O valor de cada bloco (aluguel × meses) e o desembolso continuam ao cêntimo. Só a caução arredonda.
- **O texto público não muda:** `REGRA_CAUCAO`, "50% do aluguel da estadia, no máximo 3 vezes o valor mensal".

**Onde vive:**
- **O teto:** `tetoDaCaucaoEmReais` em `src/lib/estadia-em-dias.ts`, a fonte única. Leem dela as duas contas:
  - a conta em dias (`caucaoDoBlocoDias`, a do contrato);
  - a conta em meses (`caucaoDoBloco` em `src/lib/contrato-blocos.ts`).
- **A regra em texto:** o comentário ao lado da `REGRA_CAUCAO`, em `src/lib/caucao-regra.ts`.
- **A trava:** `src/lib/caucao-arredonda-ao-real.test.ts`.
