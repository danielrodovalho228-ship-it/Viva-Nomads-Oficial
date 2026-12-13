/*
  Passo 1 do cadastro, um primário por tela (Dúvida 10 do #4699, decisão do Gerente de 13/12): segue a hierarquia do
  mockup aprovado — o principal é o "Continuar" do rodapé (verde-marca, escuro); nos grupos do Passo 1 ("Importar de
  outro site" e "Pedir ajuda para publicar"), a acção de cada grupo é SECUNDÁRIA. Antes, "Organizar" e "Enviar pedido"
  eram dourados (gold = primário): com o grupo aberto (?ajuda=1, vindo de /para-proprietarios), dois primários à vista.
  Roda: node --test src/components/property/passo1-um-primario.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const ler = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");
/** A variante do <Button> com este data-testid. */
const variante = (src: string, testid: string) =>
  src.match(new RegExp(`<Button((?:(?!<Button)[\\s\\S])*?)data-testid="${testid}"`))?.[1].match(/variant="([a-z]+)"/)?.[1];

test("'Organizar' (Importar de outro site) é secundário", () => {
  assert.equal(variante(ler("./importar-anuncio.tsx"), "importar-organizar"), "secondary");
});

test("'Enviar pedido' (Pedir ajuda para publicar) é secundário", () => {
  assert.equal(variante(ler("./ajuda-publicar.tsx"), "ajuda-publicar-enviar"), "secondary");
});

// Pista 3 (mordida do #4737): com a revisão do importar aberta, "Aplicar ao meu anúncio" é a acção do grupo — secundária;
// o principal da tela segue o "Continuar" do rodapé. Antes, sem variant, era o primário por omissão (dois à vista).
test("'Aplicar ao meu anúncio' (revisão do importar) é secundário", () => {
  assert.equal(variante(ler("./importar-anuncio.tsx"), "importar-aplicar"), "secondary");
});
