import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { confirmarCoerencia, conferirCoerencia, impressaoDoConjunto, COERENCIA_MIN_FOTOS } from "./coerencia-fluxo.ts";
import type { CoerenciaGravada } from "./coerencia.ts";

/*
  E1436 — mordida da Pista 3: as regras que os testes do PR não fixavam (sobreviventes Q9, Q10, Q14, Q15, Q19, Q22).
*/
const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");
const caminhos = (n: number) => Array.from({ length: n }, (_, i) => `dono/f${i}.jpg`);

test("P3-1 — a confirmação que o banco não registou NÃO diz ok (senão a tela mostra confirmado e a publicação recusa)", async () => {
  const cs = caminhos(5);
  const g: CoerenciaGravada = { veredito: { misturado: true, suspeitas: [2] }, confirmadoEm: null };
  const r = await confirmarCoerencia({ caminhos: cs, lerVeredito: async (i) => (i === impressaoDoConjunto(cs) ? g : null), registrar: async () => false });
  assert.deepEqual(r, { ok: false, erro: "Não foi possível registrar a sua confirmação. Tente novamente." });
});

test("P3-2 — duas fotos já são um conjunto: o mínimo é 2 e duas fotos vão ao modelo", async () => {
  assert.equal(COERENCIA_MIN_FOTOS, 2);
  let modelo = 0;
  const r = await conferirCoerencia({
    ligada: true,
    caminhos: caminhos(2),
    lerVeredito: async () => null,
    limite: async () => true,
    miniatura: async () => "x",
    modelo: async () => (modelo++, { mesmo_imovel: false, suspeitas: [2], motivo: "x" }),
    gravar: async () => undefined,
  });
  assert.equal(modelo, 1);
  assert.deepEqual(r, { estado: "feita", veredito: { misturado: true, suspeitas: [2] }, confirmadoEm: null });
});

const POLITICA = /create policy "fotos_coerencia: dono le" on public\.fotos_coerencia for select to authenticated\s+using \(exists \(select 1 from public\.properties p where p\.id = property_id and p\.owner_id = auth\.uid\(\)\) or public\.is_admin\(\)\);/;

test("P3-3 — a 0391 e o aplicar-0391: só o dono (ou admin) lê o veredito; nada de política aberta", () => {
  for (const f of ["supabase/migrations/0391_coerencia_das_fotos_e1436.sql", "supabase/producao/aplicar-0391.sql"]) {
    const s = ler(f);
    assert.match(s, POLITICA, f);
    assert.equal((s.match(/create policy/g) ?? []).length, 1, `${f}: uma política só`);
    assert.doesNotMatch(s, /using \(true\)/, f);
    assert.match(s, /revoke all on public\.fotos_coerencia from public, anon, authenticated;/, f);
    assert.match(s, /grant select on public\.fotos_coerencia to authenticated;/, f);
    assert.doesNotMatch(s, /grant (insert|update|delete|all)[^;]*to authenticated/, f);
  }
});

test("P3-4 — as gravações não apagam o que já está registado: o veredito não sobrescreve, a confirmação fica a primeira", () => {
  const a = ler("src/lib/data/coerencia-actions.ts");
  assert.match(a, /\.upsert\(\{ property_id: propertyId, impressao, misturado: v\.misturado, suspeitas: v\.suspeitas, modelo: MODELO_DETECCAO \}, \{ onConflict: "property_id,impressao", ignoreDuplicates: true \}\)/);
  assert.match(a, /\.update\(\{ confirmado_em: new Date\(\)\.toISOString\(\), confirmado_por: c\.uid \}\)\s*\.eq\("property_id", propertyId\)\s*\.eq\("impressao", impressao\)\s*\.is\("confirmado_em", null\);/);
});
