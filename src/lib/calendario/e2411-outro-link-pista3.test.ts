import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

/* E2411 — mordida da Pista 3 (sobreviventes C10 e C18). */
const ler = (p: string) =>
  fonteSemComentarios(readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8"));

test("P3-1 — gerar outro devolve o link da versão NOVA, a que a função do banco acabou de subir", () => {
  const a = ler("src/lib/data/blocks-actions.ts");
  const g = a.slice(a.indexOf("export async function gerarOutroLinkCalendario"));
  assert.match(g, /const \{ data, error \} = await admin\.rpc\("calendario_novo_link", \{ p_property_id: propertyId \}\);\s*const versao = Number\(data\);/);
  assert.match(g, /const url = urlExportacaoCalendario\(SITE_URL, propertyId, segredoCalendario\(\), versao\);/);
  assert.equal((g.match(/urlExportacaoCalendario\(/g) ?? []).length, 1);
});

test("P3-2 — 'Gerar outro link' só gera depois da confirmação no cartão (o link antigo deixa de funcionar)", () => {
  const u = ler("src/components/property/exportar-calendario.tsx");
  assert.equal((u.match(/onClick=\{gerarOutro\}/g) ?? []).length, 1, "só o botão da confirmação chama gerarOutro");
  assert.match(u, /onClick=\{gerarOutro\} disabled=\{gerando\} data-testid="exportar-calendario-outro-confirmar"/);
  assert.match(u, /onClick=\{\(\) => \{ setAvisoNovo\(null\); setConfirmar\(true\); \}\}[^>]*data-testid="exportar-calendario-outro"/);
  assert.equal((u.match(/(?<!function )gerarOutro\(\)/g) ?? []).length, 0, "nada chama gerarOutro() diretamente");
});
