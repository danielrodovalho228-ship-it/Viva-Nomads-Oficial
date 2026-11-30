/*
  E1272 (ORDEM-DUET 1471): "Recibos e notas" (/dashboard/recibos) não abria para o dono ("Não conseguimos abrir esta
  tela…"). A causa é a família do 2.º defeito do E1265: src/lib/data/recibos.ts lia documentos_fiscais com a constante
  COLUNAS, que embutia "contratos(property_id, properties(...))" sem a coluna — desde a 0374 há duas ligações a contratos e
  o PostgREST recusa o embed ambíguo. A varredura do #4284 só lia literais dentro de .select("…"); esta lê também a
  constante passada ao select.
  Roda: node --test src/lib/e1272-recibos-embed.test.ts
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
const ambiguo = (s: string) => /(^|[\s,("'`+])contratos\s*\(/.test(s);

test("nenhuma leitura de documentos_fiscais ou documentos_falhas embute contratos sem a coluna — nem por uma constante", () => {
  const achados: string[] = [];
  for (const f of arquivos("src")) {
    const t = readFileSync(f, "utf8");
    for (const m of t.matchAll(/\.from\("documentos_(?:fiscais|falhas)"\)\s*\.select\(\s*([A-Za-z_$][\w$]*)/g)) {
      const def = new RegExp(`const\\s+${m[1]}\\s*(?::[^=]+)?=\\s*([\\s\\S]*?);`).exec(t);
      assert.ok(def, `${f}: a constante ${m[1]} do select existe no arquivo`);
      if (ambiguo(def![1])) achados.push(`${f}: ${m[1]}`);
    }
  }
  assert.deepEqual(achados, [], "use contratos!contrato_id(...)");
});

test("a leitura dos recibos diz a coluna", () => {
  assert.match(readFileSync("src/lib/data/recibos.ts", "utf8"), /contratos!contrato_id\(property_id, properties\(id, title\)\)/);
});
