/*
  Pista 3, mordida do #4702 (check-in, tela 2), 13/12/2026. A abertura é pura e está coberta; faltava travar o que a
  página e o leitor da ficha lhe entregam:
   - a página usa a conferência, o prazo e a janela do MESMO tipo da rota (entrada; a tela 4 generaliza para a saída);
   - o leitor da ficha passa pela porta da estadia, lê os banheiros DO IMÓVEL do contrato e só conta banheiros > 0.
  Roda: node --test src/lib/estadia/e4702-abertura-dados-pista3.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const RAIZ = new URL("../../../", import.meta.url).pathname;
const ler = (p: string) => fonteSemComentarios(readFileSync(join(RAIZ, p), "utf8"));

test("P3-G1..G3: a página da abertura usa a conferência, o prazo e a janela do tipo da rota", () => {
  const f = ler("src/app/(dashboard)/dashboard/estadia/[contratoId]/conferencia/[tipo]/page.tsx");
  assert.match(f, /dados\.conferencias\.find\(\(c\) => c\.tipo === (?:"entrada"|tipo)\) \?\? null/);
  assert.match(f, /prazoEm: (?:tipo === "saida" \? dados\.prazoSaidaEm : )?dados\.prazoEntradaEm,/);
  assert.match(f, /janelaEncerrada: (?:tipo === "saida" \? dados\.janelaSaidaEncerrada : )?dados\.janelaEntradaEncerrada,/);
});

test("P3-F1..F3: a ficha passa pela porta da estadia, lê os banheiros do imóvel do contrato e só conta mais de zero", () => {
  const f = ler("src/lib/data/conferencia-ficha.ts");
  assert.match(f, /if \("erro" in ctx\) return null;/, "quem não é parte não lê nada");
  assert.match(f, /from\("properties"\)\.select\("bathrooms"\)\.eq\("id", ctx\.c\.property_id\)/, "o imóvel do contrato");
  assert.match(f, /Number\.isFinite\(banheiros\) && banheiros > 0 \? Math\.floor\(banheiros\) : null/, "zero ou negativo não é banheiro");
});
