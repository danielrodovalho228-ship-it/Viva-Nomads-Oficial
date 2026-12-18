// §29, fatia 1: a lista nova entra na página real SÓ atrás da chave MENSAGENS_V29, só no celular, sem apagar nada.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const fonte = readFileSync("src/app/(dashboard)/dashboard/mensagens/messages-client.tsx", "utf8");
const flags = readFileSync("src/lib/flags.ts", "utf8");
const chaves = readFileSync("src/config/chaves-ambiente.ts", "utf8");

test("L29-LIG-1: a chave existe, desligada por padrão, e está na lista de chaves", () => {
  assert.match(flags, /export const MENSAGENS_V29 = process\.env\.NEXT_PUBLIC_MENSAGENS_V29 === "on";/);
  assert.match(chaves, /variavel: "NEXT_PUBLIC_MENSAGENS_V29"/);
});

test("L29-LIG-2: a lista e o vazio novos só aparecem com a chave e só no celular", () => {
  assert.match(fonte, /\{MENSAGENS_V29 && mobileView === "list" && \(\s*<div className="-mx-4 md:hidden"/);
  assert.match(fonte, /\{MENSAGENS_V29 && \(\s*<div className="-mx-4 md:hidden">\s*<ListaVaziaV29 \/>/);
});

test("L29-LIG-3: nada foi apagado — o de antes segue, escondido só no celular e só com a chave", () => {
  assert.match(fonte, /cn\(MENSAGENS_V29 && mobileView === "list" && "hidden md:block"\)/);
  assert.match(fonte, /cn\(MENSAGENS_V29 && "hidden md:block"\)/);
  assert.match(fonte, /<AvisoAntigolpe className="mb-3" \/>/);
  assert.match(fonte, /Como funciona a conversa/);
});

test("L29-LIG-4: a lista nova abre a conversa pelo mesmo caminho da antiga e mantém as Adiadas", () => {
  assert.match(fonte, /aoAbrir=\{openConversation\}/);
  assert.match(fonte, /data-testid="mensagens-v29-filtro-adiadas"/);
});

test("L29-LIG-5: as capturas da fatia 1 refazem-se no laboratório, na imagem oficial, sem saltar as imagens-base das outras", () => {
  const wf = readFileSync(".github/workflows/linhas-de-base.yml", "utf8");
  assert.match(wf, /so_capturas_mensagens_f1:/);
  // Asserção alterada (fatia 2, 18/12): outras capturas podem vir depois na condição.
  assert.match(wf, /&& !inputs\.so_capturas_mensagens_f1 (?:&& !inputs\.so_capturas_\w+ )*\}\}/);
  assert.match(wf, /if: \$\{\{ inputs\.so_capturas_mensagens_f1 \}\}/);
  assert.match(wf, /GERAR_CAPTURAS_MENSAGENS_F1: "1"/);
  assert.match(wf, /docs\/capturas\/mensagens-f1/);
  const t9730 = readFileSync("tests/e2e/specs/t9730-mensagens-f1-capturas.spec.ts", "utf8");
  assert.match(t9730, /GERAR_CAPTURAS_MENSAGENS_F1 !== "1"/);
});
