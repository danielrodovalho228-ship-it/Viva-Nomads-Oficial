import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const ler = (rel: string) => readFileSync(join(process.cwd(), "src", rel), "utf8");

test("/auth: texto alternativo segue a marca (imóvel mobiliado, nunca apartamento)", () => {
  const s = ler("app/auth/page.tsx");
  assert.doesNotMatch(s, /apartamentos? mobiliados?/i);
  // E1311: o texto alternativo da foto da porta mora em FOTO_DA_PORTA (lib/auth/porta-visual.ts), que a página lê.
  const foto = ler("lib/auth/porta-visual.ts");
  assert.doesNotMatch(foto, /apartamentos? mobiliados?/i);
  assert.match(foto, /em um imóvel mobiliado e tranquilo/);
  assert.match(s, /alt=\{FOTO_DA_PORTA\.alt\}/);
});

// ORDEM-DUET-1791 (4) / ORDEM-1786 P2: a caução é FIXA (REGRA_CAUCAO); "combinada" saiu do passo 3 (asserção alterada, declarada).
test("home passo 3: a caução diz a regra (REGRA_CAUCAO), nunca 'combinada', sem 'Garantia escolhida' solta (#48)", () => {
  const s = ler("app/(public)/page.tsx");
  assert.doesNotMatch(s, /Garantia escolhida/);
  assert.doesNotMatch(s, /Caução combinada/);
  // Asserção alterada (decisão do Daniel de 11/12/2026, varredura pública de 12/12): antes "paga direto ao proprietário".
  assert.match(s, /Caução de \$\{REGRA_CAUCAO\}, paga dentro da Viva, que a guarda durante a estadia e a devolve no fim/);
  assert.doesNotMatch(s, /paga direto ao proprietário/);
});

test("textos alternativos das páginas públicas e do onboarding: 'imóvel mobiliado', nunca 'apartamento' (ordem 809fcade)", () => {
  for (const arq of [
    "app/(public)/como-funciona/page.tsx",
    "app/(public)/empresas/page.tsx",
    "app/(public)/precos/page.tsx",
    "app/(public)/para-proprietarios/page.tsx",
    "components/onboarding/checklist-ativacao.tsx",
    "lib/onboarding/ativacao.ts",
  ]) {
    assert.doesNotMatch(ler(arq), /apartamentos? mobiliados?/i, arq);
  }
  assert.match(ler("app/(public)/empresas/page.tsx"), /a um imóvel mobiliado com a mala/);
});
