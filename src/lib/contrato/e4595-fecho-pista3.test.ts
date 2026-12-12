/*
  Pista 3, mordida do #4595 (o 1.º pagamento do painel usa a cópia do aceite). Mata os mutantes que o F1–F6 deixavam vivos:
    P1  a linha da cópia: "" é ausente (não 0), centavos arredondados, negativo mínimo e acima de um milhão são inválidos;
    P2  a leitura é desta candidatura: a cópia de OUTRA candidatura nunca entra no painel;
    P3  uma linha sem aluguel válido = sem cópia (null), não uma cópia vazia;
    P4  sem a coluna da limpeza E sem o aluguel na 2.ª leitura: lança (não cai para o anúncio do dia);
    P5  a ligação no contexto do fechamento: só sem proposta (qualquer proposta), a candidatura certa, e a falha NÃO é engolida.
  Roda: node --test src/lib/contrato/e4595-fecho-pista3.test.ts
*/
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { pathToFileURL } from "node:url";
import { criarBanco } from "../testes/banco-falso.ts";
import { copiaDoFecho } from "./fecho-do-aceite.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

register(pathToFileURL("src/lib/contrato/e1283-harness/loader.mjs"));
const S = await import("./fecho-do-aceite-servidor.ts");
const { ValoresDoAceiteIlegiveis } = await import("./valores-do-aceite-servidor.ts");

const LEAD = "22222222-0000-4000-8000-000000000002";
const OUTRO = "33333333-0000-4000-8000-000000000003";

test("P3-1 a linha da cópia: vazio é ausente, centavos arredondados, negativo e acima de um milhão são inválidos", () => {
  assert.deepEqual(copiaDoFecho({ aluguel_mensal: 2400, limpeza_preparo: "" }), { aluguelMensal: 2400, limpezaPreparo: null }, "'' não vira limpeza 0");
  assert.deepEqual(copiaDoFecho({ aluguel_mensal: "2400.456", limpeza_preparo: "300.454" }), { aluguelMensal: 2400.46, limpezaPreparo: 300.45 });
  assert.deepEqual(copiaDoFecho({ aluguel_mensal: 2400, limpeza_preparo: -0.5 }), { aluguelMensal: 2400, limpezaPreparo: null });
  assert.deepEqual(copiaDoFecho({ aluguel_mensal: 2400, limpeza_preparo: 1_000_001 }), { aluguelMensal: 2400, limpezaPreparo: null });
  assert.deepEqual(copiaDoFecho({ aluguel_mensal: 1_000_000, limpeza_preparo: 1_000_000 }), { aluguelMensal: 1_000_000, limpezaPreparo: 1_000_000 }, "o teto vale");
  assert.equal(copiaDoFecho({ aluguel_mensal: 1_000_001, limpeza_preparo: 300 }), null);
});

test("P3-2 a cópia lida é a desta candidatura: a de outra nunca entra", async () => {
  const so = criarBanco({ valores_do_aceite: [{ lead_id: OUTRO, aluguel_mensal: 9999, limpeza_preparo: 999 }] });
  assert.equal(await S.copiaParaOFecho(so.admin, LEAD), null);
  const duas = criarBanco({
    valores_do_aceite: [
      { lead_id: OUTRO, aluguel_mensal: 9999, limpeza_preparo: 999 },
      { lead_id: LEAD, aluguel_mensal: 2400, limpeza_preparo: 300 },
    ],
  });
  assert.deepEqual(await S.copiaParaOFecho(duas.admin, LEAD), { aluguelMensal: 2400, limpezaPreparo: 300 });
});

test("P3-3 uma linha sem aluguel válido é sem cópia (null), não uma cópia vazia", async () => {
  const db = criarBanco({ valores_do_aceite: [{ lead_id: LEAD, aluguel_mensal: 0, limpeza_preparo: 300 }] });
  assert.equal(await S.copiaParaOFecho(db.admin, LEAD), null);
});

test("P3-4 sem a coluna da limpeza e a 2.ª leitura também sem coluna: lança, nunca cai para o anúncio do dia", async () => {
  for (const code of ["42703", "PGRST204"]) {
    const admin = {
      from: () => {
        const q = { select: () => q, eq: () => q, maybeSingle: async () => ({ data: null, error: { code, message: "sem coluna" } }) };
        return q;
      },
    };
    await assert.rejects(() => S.copiaParaOFecho(admin, LEAD), ValoresDoAceiteIlegiveis, code);
  }
});

test("P3-5 a ligação: só sem proposta, a candidatura certa, e a falha da leitura não é engolida", () => {
  const fonte = fonteSemComentarios(readFileSync("src/lib/data/leads-actions.ts", "utf8"));
  const i = fonte.indexOf("export async function getFechamentoContext(");
  assert.ok(i >= 0);
  const ctx = fonte.slice(i, fonte.indexOf("\n}\n", i));
  const linhas = ctx.split("\n").filter((l) => l.includes("copiaParaOFecho("));
  assert.equal(linhas.length, 1, "uma só leitura da cópia");
  assert.equal(
    linhas[0].trim(),
    "const copiaDoAceite = !proposta && adminPre ? await copiaParaOFecho(adminPre, lead.id as string) : null;",
  );
  assert.ok(
    ctx.split("\n").some((l) => l.trim() === "const imovelDoPainel = copiaDoAceite ? imovelDoFecho(property, copiaDoAceite) : property;"),
    "o imóvel do painel usa a cópia lida (#4605)",
  );
  assert.doesNotMatch(ctx, /copiaParaOFecho\([^;]*\.catch\(/, "a falha lança (error.tsx)");
});
