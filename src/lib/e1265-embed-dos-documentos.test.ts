/*
  E1265 (ORDEM-DUET 1462), a 2.ª peça achada no laboratório: a 0374 deu a documentos_fiscais (e a documentos_falhas) uma
  2.ª ligação a contratos (encerramento_contrato_id). Desde então, o embed sem dica "contratos(...)" a partir destas
  tabelas é AMBÍGUO para o PostgREST (dois caminhos) e a leitura falha — foi o que parou a emissão de todo REC e CAU na
  verificação E546 ("não foi possível conferir se o documento já existe"; t1822 e t223 no lab-crítico de 14a50fa9c).
  A trava: nenhuma leitura destas tabelas embute contratos sem dizer por que coluna. A prova pela tela é a t1822/t223.
  Roda: node --test src/lib/e1265-embed-dos-documentos.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

function arquivos(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return arquivos(p);
    return /\.(ts|tsx)$/.test(n) && !/\.test\.ts$/.test(n) ? [p] : [];
  });
}

test("nenhuma leitura de documentos_fiscais ou documentos_falhas embute contratos sem a coluna", () => {
  const ambiguos: string[] = [];
  for (const f of arquivos("src")) {
    const t = readFileSync(f, "utf8");
    for (const m of t.matchAll(/\.from\("documentos_(?:fiscais|falhas)"\)\s*\.select\(\s*(["`])([\s\S]*?)\1/g)) {
      if (/(^|[\s,(])contratos\s*\(/.test(m[2])) ambiguos.push(`${f}: ${m[2]}`);
    }
  }
  assert.deepEqual(ambiguos, [], "use contratos!contrato_id(...)");
});

test("a verificação E546 da emissão diz a coluna", () => {
  assert.match(readFileSync("src/lib/fiscal/emitir.ts", "utf8"), /contratos!contrato_id\(property_id\)/);
});
