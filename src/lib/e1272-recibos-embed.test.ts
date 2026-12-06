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

/** O texto da constante do select: no próprio arquivo, ou no módulo de onde ela é importada; com membro (X.y), o do membro. */
function textoDaConstante(arquivo: string, t: string, nome: string, membro: string | undefined): string | null {
  let fonte = t;
  const imp = new RegExp(`import\\s*\\{[^}]*\\b${nome}\\b[^}]*\\}\\s*from\\s*"([^"]+)"`).exec(t);
  if (!new RegExp(`const\\s+${nome}\\b`).test(t) && imp) {
    const alvo = imp[1].startsWith("@/") ? join("src", imp[1].slice(2)) : join(arquivo, "..", imp[1]);
    const cand = [alvo, `${alvo}.ts`, `${alvo}.tsx`, join(alvo, "index.ts")].find((c) => { try { return statSync(c).isFile(); } catch { return false; } });
    if (!cand) return null;
    fonte = readFileSync(cand, "utf8");
  }
  const def = new RegExp(`const\\s+${nome}\\s*(?::[^=]+)?=\\s*([\\s\\S]*?);`).exec(fonte);
  if (!def) return null;
  if (!membro) return def[1];
  return new RegExp(`\\b${membro}\\s*:\\s*([\\s\\S]*?)(?:,\\s*\\n|\\n\\s*\\})`).exec(def[1])?.[1] ?? null;
}

test("nenhuma leitura de documentos_fiscais ou documentos_falhas embute contratos sem a coluna — nem por uma constante", () => {
  const achados: string[] = [];
  let lidas = 0;
  for (const f of arquivos("src")) {
    const t = readFileSync(f, "utf8");
    for (const m of t.matchAll(/\.from\("documentos_(?:fiscais|falhas)"\)\s*\.select\(\s*([A-Za-z_$][\w$]*)(?:\.(\w+))?/g)) {
      const texto = textoDaConstante(f, t, m[1], m[2]);
      assert.ok(texto !== null, `${f}: a constante ${m[0]} do select tem de se poder ler (senão a trava fica cega)`);
      lidas += 1;
      if (ambiguo(texto!)) achados.push(`${f}: ${m[1]}${m[2] ? "." + m[2] : ""}`);
    }
  }
  assert.ok(lidas >= 2, "lê as constantes dos recibos e do pacote de provas");
  assert.deepEqual(achados, [], "use contratos!contrato_id(...)");
});

test("a leitura dos recibos diz a coluna", () => {
  assert.match(readFileSync("src/lib/data/recibos.ts", "utf8"), /contratos!contrato_id\(property_id, properties\(id, title\)\)/);
});
