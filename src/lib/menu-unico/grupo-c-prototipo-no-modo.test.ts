/*
  Lab de 16/12, grupo C (ordem do Gerente, ~21:00 CST: "se uma decisão posterior do Daniel mudou a tela, primeiro
  atualiza-se o protótipo e só depois o teste aponta para ele"). A t2404 comparava a casca real do proprietário (que tem
  sempre um modo) com o protótipo sem modo (a lista inteira): a 390 faltava "Minha moradia" na real. A decisão posterior é
  a do E1487 variante A (Daniel, 15/12): com o modo dado, os grupos do modo mais os comuns, e o seletor por baixo do
  cartão. O protótipo ganha ?modo= com a MESMA função do menu e a MESMA peça do seletor da casca real.
*/
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { menuUnico } from "./menu-unico.ts";
import { PESSOAS } from "../prototipos/menu-unico/fixtures.ts";

const ler = (f: string) => readFileSync(new URL(`../../../${f}`, import.meta.url), "utf8");
const PAGINA = "src/app/laboratorio/prototipos/menu-unico/[pessoa]/page.tsx";
const CASCA = "src/components/menu-unico/casca-menu-unico.tsx";

test("grupo C — o protótipo abre no modo pedido (?modo=) com a função do menu da casca real", () => {
  const pagina = ler(PAGINA);
  assert.match(pagina, /const MODOS: readonly ModoDoMenu\[\] = \["morador", "proprietario", "parceiro"\];/);
  assert.match(pagina, /const modo = MODOS\.find\(\(m\) => m === sp\.modo\);/);
  assert.match(pagina, /menuUnico\(modo \? \{ \.\.\.p\.conta, modo \} : p\.conta\)/);
});

test("grupo C — no modo proprietário, o protótipo do proprietário mostra os grupos do modo e o seletor", () => {
  const rotulos = (m: ReturnType<typeof menuUnico>) => m.itens.map((i) => i.rotulo);
  const semModo = menuUnico(PESSOAS.proprietario.conta!);
  const noModo = menuUnico({ ...PESSOAS.proprietario.conta!, modo: "proprietario" });
  assert.ok(rotulos(semModo).includes("Minha moradia"), "sem ?modo=: a lista inteira (as capturas E1427)");
  assert.ok(!rotulos(noModo).includes("Minha moradia"), "no modo proprietário: sem o grupo do morador");
  assert.ok(rotulos(noModo).includes("Meus imóveis"));
  assert.equal(semModo.seletor, undefined);
  assert.ok(noModo.seletor, "com o modo, o seletor");
});

test("grupo C — a casca do protótipo desenha o seletor REAL quando o menu o traz", () => {
  const casca = ler(CASCA);
  assert.match(casca, /import \{ SeletorDeModoDoMenu \} from "@\/components\/menu-unico\/seletor-de-modo";/);
  assert.match(casca, /seletor=\{menu\?\.seletor && <SeletorDeModoDoMenu seletor=\{menu\.seletor\}/);
});

test("grupo C (t1699, E1046) — o logo da faixa no celular tem a âncora de 44 px (min-h-11)", () => {
  // SEQ-1 pôs o logo na faixa a 390 nas telas da Conta e do menu; a âncora media 32 px (a regra E1046 pede 44).
  const pecas = readFileSync(new URL("../../components/menu-unico/pecas.tsx", import.meta.url), "utf8");
  // Asserção alterada (§45/§46 (b), 18/12): o logo fica na faixa em todas as telas (sem o ramo logoNoCelular); a âncora
  // continua com min-h-11. Mesma força: o texto exato do logo da faixa.
  assert.match(pecas, /<Logo href="\/" prefetch=\{false\} testId="mu-logo" className=\{cn\("min-h-11 mr-auto pl-1", pessoa && "lg:mr-0"\)\} \/>/);
});

test("grupo C (Pista 3) — tocar outro papel no seletor do protótipo reabre o protótipo nesse modo, com o menu aberto; o convite fecha o menu", () => {
  const casca = ler(CASCA);
  const corpo = casca.match(/const trocarModo = \(papel: string\) => \{([\s\S]*?)\n  \};/);
  assert.ok(corpo, "a casca do protótipo tem a sua troca de modo");
  assert.match(corpo[1], /u\.searchParams\.set\("modo", papel\);/, "o papel tocado vai para ?modo=");
  assert.match(corpo[1], /u\.searchParams\.set\("menu", "aberto"\);/, "o menu reabre aberto (?menu=aberto)");
  assert.match(corpo[1], /window\.location\.assign\(u\.toString\(\)\);/);
  assert.match(casca, /<SeletorDeModoDoMenu seletor=\{menu\.seletor\} trocar=\{trocarModo\} aoAnunciar=\{\(\) => setAberto\(false\)\} \/>/, "o convite fecha o menu, como na casca real");
});
