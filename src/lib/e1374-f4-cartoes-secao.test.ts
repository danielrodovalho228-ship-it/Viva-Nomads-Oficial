/*
  E1374, fornada 4 (ordem do Daniel, 10/12, depois de ver a /para-proprietarios): nos cartões de secção, o ícone de linha
  solitário dá lugar ao desenho da família da Viva (E1370).
    • /para-proprietarios (entra pelo nome): os 4 cartões de valor — o pin → "cidade", o documento → "contrato",
      o banco → "dinheiro" (desenho novo: a nota e as moedas a caminho da conta), o alfinete do endereço → "seguranca";
    • telas semelhantes: os 3 quadradinhos de /empresas ("Imóveis mobiliados" → "chaves", "Contrato formal" → "contrato",
      "Tudo pela plataforma" → "conversa") e o cartão da Caução em /como-funciona → "seguranca";
    • fora: setas, vistos de lista, ícones dentro de frases (/seguranca) e os passos de /como-funciona, que já têm foto.
  Os desenhos (chão, paleta, sem sombra) são cobrados pela trava da E1370, que lê NOMES_ILUSTRACAO.
  Roda: node --test src/lib/e1374-f4-cartoes-secao.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { register } from "node:module";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { fonteSemComentarios } from "./fonte-sem-comentarios.ts";
import { NOMES_ILUSTRACAO } from "./ilustracoes/nomes.ts";

register("../components/institucional/h17-render-harness/loader.mjs", import.meta.url);
const { CartoesValorProprietarios } = await import("../components/institucional/cartoes-valor-proprietarios.tsx");

const SRC = new URL("../", import.meta.url).pathname;
const ler = (p: string) => fonteSemComentarios(readFileSync(join(SRC, p), "utf8"));
const IMPORT = 'import { IlustracaoViva } from "@/components/ilustracoes/ilustracao-viva";';

test("F4-1: a família ganha 'dinheiro'", () => {
  assert.ok((NOMES_ILUSTRACAO as readonly string[]).includes("dinheiro"));
});

test("F4-2: /para-proprietarios — cada cartão de valor abre com o seu desenho, sem o ícone de linha", () => {
  const html = renderToStaticMarkup(h(CartoesValorProprietarios));
  const cartoes = html.split("<li ").slice(1);
  assert.equal(cartoes.length, 4);
  const esperados = ["cidade", "contrato", "dinheiro", "seguranca"];
  cartoes.forEach((c, i) => {
    const svgs = [...c.matchAll(/<svg\b[^>]*>/g)].map((m) => m[0]);
    const desenho = svgs.filter((s) => s.includes("data-ilustracao="));
    assert.equal(desenho.length, 1, `cartão ${i + 1}: um desenho`);
    assert.match(desenho[0], new RegExp(`class="h-15 w-20 shrink-0"[^>]*data-ilustracao="${esperados[i]}"`), `cartão ${i + 1}: ${esperados[i]}`);
    // O desenho vem antes do título; nada de bolinha verde nem de outro ícone.
    assert.ok(c.indexOf("data-ilustracao=") < c.indexOf("<h2"), `cartão ${i + 1}: o desenho abre o cartão`);
    assert.doesNotMatch(c, /bg-sage-100/, `cartão ${i + 1}: sem a bolinha do ícone`);
  });
  const fonte = ler("components/institucional/cartoes-valor-proprietarios.tsx");
  assert.ok(fonte.includes(IMPORT));
  assert.match(fonte, /import \{ ArrowRight \} from "lucide-react";/, "do lucide só fica a seta do link dos pedidos");
  assert.doesNotMatch(fonte, /\b(MapPin|MapPinned|FileText|Landmark|LucideIcon)\b/);
});

test("F4-3: /empresas — os três quadradinhos com desenho, sem ícone de linha", () => {
  const s = ler("app/(public)/empresas/page.tsx");
  assert.ok(s.includes(IMPORT));
  for (const [nome, t] of [["chaves", "Imóveis mobiliados"], ["contrato", "Contrato formal"], ["conversa", "Tudo pela plataforma"]])
    assert.ok(s.includes(`{ nome: "${nome}", t: "${t}" }`), `${t} → ${nome}`);
  assert.match(s, /<IlustracaoViva nome=\{nome\} className="mx-auto h-12 w-16" \/>/);
  assert.doesNotMatch(s, /\{ Icon: /);
  assert.doesNotMatch(s.split("\n")[s.split("\n").findIndex((l) => l.includes('from "lucide-react"'))], /\b(Home|ShieldCheck|MessageSquare)\b/);
});

test("F4-4: /como-funciona — o cartão da Caução abre com 'seguranca'; os passos (com foto) ficam como estão", () => {
  const s = ler("app/(public)/como-funciona/page.tsx");
  assert.ok(s.includes(IMPORT));
  const tag = '<IlustracaoViva nome="seguranca" className="h-15 w-20" />';
  assert.equal(s.split(tag).length - 1, 1);
  const i = s.indexOf(tag);
  const j = s.indexOf("Caução (depósito devolvível)", i);
  assert.ok(j > i && j - i < 200, "o desenho vem logo antes do título da Caução");
  assert.doesNotMatch(s, /<ShieldCheck className="h-5 w-5" \/>/);
  assert.equal((s.match(/<IlustracaoViva\b/g) ?? []).length, 1, "só a Caução: os passos já têm foto");
});

test("F4-5: numa fileira, cada cartão com um desenho diferente", () => {
  const html = renderToStaticMarkup(h(CartoesValorProprietarios));
  const nomes = [...html.matchAll(/data-ilustracao="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(nomes).size, nomes.length);
});
