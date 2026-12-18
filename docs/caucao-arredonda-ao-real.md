# A caução arredonda ao real inteiro (registo, 18/12/2026)

**A regra**, já decidida e já no código desde o E1061 (#4064):
- **Base.** A caução de cada bloco é metade do valor do bloco. A soma no contrato fica no máximo em 3 aluguéis (Daniel, ORDEM-DUET-302).
- **Arredondamento.** A caução arredonda ao **real inteiro, metade para cima**: `Math.round(valor do bloco × 0,5)`.
  - R$ 1.500,50 → R$ 1.501.
  - R$ 1.500,49 → R$ 1.500.
  - R$ 1.666,665 → R$ 1.667.
- **Valores por bloco.** O valor de cada bloco (aluguel × meses) e o desembolso continuam **ao cêntimo**. Só a caução arredonda.

**Onde vive:**
- **Código:** `caucaoDoBloco` em `src/lib/contrato-blocos.ts`, a fonte única. Proposta, candidatura, página do imóvel e contrato leem dela.
- **Trava:** `src/lib/caucao-arredonda-ao-real.test.ts`. Prende:
  - a metade para cima;
  - o inteiro;
  - o teto com aluguel em reais inteiros;
  - o valor do bloco ao cêntimo.
