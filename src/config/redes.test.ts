/*
  Prompt 35A, item 4 — Instagram oficial: constante ÚNICA (src/config/redes.ts) usada no rodapé do site, na Central
  de Ajuda (/ajuda, bloco "Fale com a Viva") e no rodapé dos e-mails.
  Roda: node --test src/config/redes.test.ts
*/
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { REDES_OFICIAIS, REDES_EMAIL } from "./redes.ts";
import { RODAPE_OPCIONAL, linhaSocialHtml } from "../lib/notifications/modelo-email.ts";

const RAIZ = new URL("../../", import.meta.url).pathname;
const ler = (p: string) => readFileSync(join(RAIZ, p), "utf8");

test("a constante tem só a conta oficial do Instagram", () => {
  assert.deepEqual(REDES_OFICIAIS, [{ nome: "Instagram", url: "https://www.instagram.com/vivanomads/" }]);
});

test("rodapé do site e /ajuda usam o componente que lê REDES_OFICIAIS", () => {
  const comp = ler("src/components/layout/redes-oficiais.tsx");
  assert.match(comp, /import \{ REDES_OFICIAIS \} from "@\/config\/redes"/);
  assert.match(comp, /REDES_OFICIAIS\.map\(/);
  assert.match(comp, /rel="noopener"/);
  assert.match(comp, /aria-label=\{`\$\{r\.nome\}/);

  const rodape = ler("src/components/layout/footer.tsx");
  assert.match(rodape, /import \{ RedesOficiais \} from "@\/components\/layout\/redes-oficiais"/);
  assert.match(rodape, /<RedesOficiais\b/);

  const ajuda = ler("src/app/(public)/ajuda/page.tsx");
  assert.match(ajuda, /import \{ RedesOficiais \} from "@\/components\/layout\/redes-oficiais"/);
  const bloco = ajuda.slice(ajuda.indexOf("Fale com a Viva</h2>"), ajuda.indexOf("<CentralAjuda"));
  assert.match(bloco, /<RedesOficiais\b/, "o link fica no bloco \"Fale com a Viva\"");
});

test("rodapé dos e-mails liga RODAPE_OPCIONAL.redes com as redes de src/config/redes.ts (Instagram e YouTube)", () => {
  assert.equal(RODAPE_OPCIONAL.redes.ativo, true);
  // ASSERÇÃO ALTERADA (E1416, decisão do Daniel de 15/12/2026: o YouTube ao lado do Instagram no rodapé dos e-mails).
  // Antes: assert.deepEqual(RODAPE_OPCIONAL.redes.links, [...REDES_OFICIAIS]);
  assert.deepEqual(RODAPE_OPCIONAL.redes.links, [...REDES_EMAIL]);
  assert.deepEqual(REDES_EMAIL.slice(0, REDES_OFICIAIS.length), [...REDES_OFICIAIS]);
  // Asserção alterada (E1416, 13/12): o link mora na linha social do rodapé. Antes: rodapeOpcionalHtml() casava
  // /href="https:\/\/www\.instagram\.com\/vivanomads\/" rel="noopener"/.
  assert.match(linhaSocialHtml("https://vivanomads.com.br"), /href="https:\/\/www\.instagram\.com\/vivanomads\/" aria-label="Instagram da Viva Nomads" rel="noopener"/);
});

test("a URL do Instagram oficial não aparece escrita à mão fora da constante", () => {
  const achados: string[] = [];
  const varrer = (dir: string) => {
    for (const nome of readdirSync(dir)) {
      const p = join(dir, nome);
      if (statSync(p).isDirectory()) varrer(p);
      else if (/\.(tsx?)$/.test(nome) && !/\.test\.ts$/.test(nome) && /instagram\.com\/vivanomads/i.test(readFileSync(p, "utf8"))) achados.push(p.slice(RAIZ.length));
    }
  };
  varrer(join(RAIZ, "src"));
  assert.deepEqual(achados, ["src/config/redes.ts"]);
});
