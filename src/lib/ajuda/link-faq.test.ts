import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FAQ } from "../atendimento/faq.ts";
import { HREF_NUNCA_PEDE_CODIGO } from "../seguranca/nunca-pede-codigo.ts";
import { testIdDoLinkFaq } from "./link-faq.ts";

/*
  Cura do lab-critico do #4714 (junção da cadeia de Segurança): a F3b deu à pergunta "recuperar-acesso" o link Fale com
  a Viva e a F3c juntou-lhe o "A Viva nunca pede o seu código". A Central de ajuda punha o MESMO data-testid
  (faq-link-<id>) em todos os links da pergunta, e o t2476 caiu em strict mode (2 elementos). Cada link tem agora o seu.
*/
const ler = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");

test("LF-1: o primeiro link guarda faq-link-<id> (os seletores de hoje valem); os seguintes ganham -2, -3", () => {
  assert.equal(testIdDoLinkFaq("recuperar-acesso", 0), "faq-link-recuperar-acesso");
  assert.equal(testIdDoLinkFaq("recuperar-acesso", 1), "faq-link-recuperar-acesso-2");
  assert.equal(testIdDoLinkFaq("senha", 2), "faq-link-senha-3");
});

test("LF-2: nenhum data-testid de link se repete em toda a FAQ", () => {
  const vistos = new Map<string, string>();
  for (const p of FAQ) {
    (p.links ?? []).forEach((l, i) => {
      const id = testIdDoLinkFaq(p.id, i);
      assert.ok(!vistos.has(id), `${id} repetido (${vistos.get(id)} e ${l.href})`);
      vistos.set(id, l.href);
    });
  }
});

test("LF-3: recuperar-acesso — Fale com a Viva no primeiro, A Viva nunca pede o seu código no segundo", () => {
  const p = FAQ.find((q) => q.id === "recuperar-acesso");
  assert.ok(p?.links);
  assert.equal(p.links[0].href, "/ajuda/fale-com-a-viva?novo=1");
  assert.equal(p.links[1].href, HREF_NUNCA_PEDE_CODIGO);
});

test("LF-4: a Central de ajuda usa testIdDoLinkFaq com o índice do link (não o id da pergunta sozinho)", () => {
  const c = ler("components/ajuda/central-ajuda.tsx");
  assert.match(c, /p\.links\?\.map\(\(l, i\) =>/);
  assert.match(c, /data-testid=\{testIdDoLinkFaq\(p\.id, i\)\}/);
  assert.doesNotMatch(c, /data-testid=\{`faq-link-\$\{p\.id\}`\}/);
});
