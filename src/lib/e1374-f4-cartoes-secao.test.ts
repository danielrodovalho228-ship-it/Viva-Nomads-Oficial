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

/*
  Cura da Pista 3 (mordida do #4492): as travas F4-3 e F4-4 achavam a etiqueta do desenho em qualquer ponto do arquivo, e
  sobreviviam o desenho morto ({false && …}), escondido (num invólucro "hidden"), sem os quadradinhos, ou com um ícone de
  linha ao lado (Wallet, ShieldCheck). F4-6 e F4-7 cobram o bloco inteiro de cada tela, sem comentários e com os espaços
  normalizados; F4-8 cobra o próprio desenho "dinheiro" (a nota, as três moedas e a seta), que a trava da E1370 só vê pelo
  chão, pela paleta e pela falta de sombra.
*/
const norm = (s: string) => s.replace(/\s+/g, " ").trim();

test("F4-6: /empresas — o bloco dos quadradinhos é exatamente desenho + texto, logo depois da lista", () => {
  const s = ler("app/(public)/empresas/page.tsx");
  const abre = '<div className="mt-6 grid grid-cols-3 gap-3 text-center">';
  const ini = s.indexOf(abre);
  assert.ok(ini > 0 && s.indexOf(abre, ini + 1) === -1, "um só bloco de quadradinhos");
  assert.ok(s.slice(0, ini).trimEnd().endsWith("</ul>"), "o bloco vem logo depois da lista, sem condição à volta");
  const fim = s.indexOf("))}", ini);
  assert.equal(
    norm(s.slice(ini, fim + 3)),
    norm(`${abre} {([ { nome: "chaves", t: "Imóveis mobiliados" }, { nome: "contrato", t: "Contrato formal" },
      { nome: "conversa", t: "Tudo pela plataforma" }, ] as const).map(({ nome, t }) => (
      <div key={t} className="rounded-xl bg-surface-2 p-3"> <IlustracaoViva nome={nome} className="mx-auto h-12 w-16" />
      <p className="mt-2 text-xs font-medium text-ink">{t}</p> </div> ))}`),
  );
});

test("F4-7: /como-funciona — o cartão da Caução abre com o desenho e logo o título, sem condição nem ícone", () => {
  const s = ler("app/(public)/como-funciona/page.tsx");
  const abre = '<div className="mt-8 grid gap-6">';
  const ini = s.indexOf(abre);
  assert.ok(ini > 0);
  const fim = s.indexOf("</h3>", ini);
  assert.equal(
    norm(s.slice(ini, fim + 5)),
    norm(`${abre} <div className="rounded-xl border border-sage-200 bg-white p-6">
      <IlustracaoViva nome="seguranca" className="h-15 w-20" />
      <h3 className="mt-4 font-title text-lg font-semibold text-ink">Caução (depósito devolvível)</h3>`),
  );
});

test("F4-8: o desenho 'dinheiro' tem a nota, as três moedas e a seta de receber", () => {
  const f = ler("components/ilustracoes/ilustracao-viva.tsx");
  const i = f.indexOf("\n  dinheiro: (");
  const d = f.slice(i, f.indexOf("\n  ),", i));
  assert.ok(i > 0);
  assert.equal((d.match(/<rect x=\{14\} y=\{30\} width=\{62\} height=\{38\} rx=\{5\} className=\{TEAL\} \/>/g) ?? []).length, 1, "a nota");
  assert.equal((d.match(/<ellipse cx=\{92\} cy=\{\d+\} rx=\{14\} ry=\{5\} className=\{`\$\{LARANJA\} \$\{TRACO_TINTA\}`\}/g) ?? []).length, 3, "as três moedas");
  assert.match(d, /<circle cx=\{96\} cy=\{24\} r=\{12\} className=\{VERDE\} \/>\s*<path d="M96 17 v13 M90 25 l6 6 l6 -6"[^>]*className="stroke-white"/, "a seta de receber");
});
