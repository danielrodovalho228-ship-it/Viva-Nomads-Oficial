import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = fileURLToPath(new URL("../../", import.meta.url));
function tsx(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? tsx(p) : n.endsWith(".tsx") ? [p] : [];
  });
}

test("varredura 01/11: o Logo (que já é link) nunca vai dentro de outro <Link>/<a> — <a> dentro de <a> quebra a hidratação", () => {
  const achados = tsx(raiz).filter((f) => /<(Link|a)\b[^>]*>\s*(\{\/\*[\s\S]*?\*\/\}\s*)?<Logo(?![^>]*href=\{null\})/.test(readFileSync(f, "utf8")));
  assert.deepEqual(achados, []);
});

test("varredura 01/11 + E443: o topo do painel usa o próprio Logo como saída (página inicial), com nome que contém o texto visível", () => {
  const topo = readFileSync(join(raiz, "components/layout/topo-dono.tsx"), "utf8");
  // E1025 (ORDEM-DUET-094, 18/11/2026): o elemento ganhou `prefetch={false}` (o painel não pré-carrega a página inicial).
  // A regra daqui não mudou: o logo é o próprio link e leva a HREF_LOGO_PAINEL. Antes: /<Logo href=\{HREF_LOGO_PAINEL\} className="shrink-0" \/>/.
  assert.match(topo, /<Logo href=\{HREF_LOGO_PAINEL\} prefetch=\{false\} className="shrink-0" \/>/);
  const logo = readFileSync(join(raiz, "components/ui/logo.tsx"), "utf8");
  // Asserção alterada (LG-1, 18/12: o logótipo é só o nome «Viva Nomads», com espaço): o nome acessível acompanha o texto
  // visível; antes, «VivaNomads — página inicial». A mesma força: o valor exato do rótulo padrão.
  assert.match(logo, /rotulo = "Viva Nomads — página inicial"/);
  assert.match(logo, /aria-label=\{rotulo\} data-logo/);
});
