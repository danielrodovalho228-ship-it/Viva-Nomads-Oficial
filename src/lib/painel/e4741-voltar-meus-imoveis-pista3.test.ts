/*
  Trava Pista 3 (#4741, E1425): a aba do dono chama-se "Meus imóveis". Todo link de voltar para /dashboard/imoveis
  (o da seta) diz "Meus imóveis", não "Anúncios". A mordida de 14/12 achou dois que o PR não trocou: as páginas do
  cartão e do padrão mínimo do imóvel.
  Roda: node --test src/lib/painel/e4741-voltar-meus-imoveis-pista3.test.ts
*/
import test from "node:test";
import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";

// ASSERÇÃO ALTERADA (E1488, coordenador 14/12: a 2.ª aba do dono chama-se "Anúncios"; o "voltar" diz o nome da aba).
test("todo 'voltar' com a seta para /dashboard/imoveis diz 'Anúncios' (o nome da aba)", () => {
  const arquivos = execSync("git ls-files 'src/app/(dashboard)/dashboard/imoveis'", { encoding: "utf8" })
    .split("\n")
    .filter((f) => f.endsWith(".tsx"));
  const errados: string[] = [];
  let vistos = 0;
  for (const f of arquivos) {
    const fonte = readFileSync(f, "utf8");
    for (const m of fonte.matchAll(/<Link href="\/dashboard\/imoveis"[^>]*>\s*<ArrowLeft[^>]*\/>\s*([^<]+?)\s*<\/Link>/g)) {
      vistos++;
      if (m[1] !== "Anúncios") errados.push(`${f}: ${m[1]}`);
    }
  }
  assert.ok(vistos >= 5, `esperava ao menos 5 links de voltar, achei ${vistos}`);
  assert.deepEqual(errados, []);
});
