/* Roda: node --test src/lib/anuncio/e418-e383.test.ts — E418 + E383 (02/11): Meus imóveis sem a caixa de alertas de largura
   total (um link por anúncio), sem cartões repetidos de "Rascunho duplicado" e sem texto no lugar da foto. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gruposRascunhosDuplicados, idsRascunhosDuplicados } from "./rascunhos-duplicados.ts";

const ler = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

test("E418 → E508: Meus imóveis sem caixa de alertas — e, desde o E508, sem pendência de tipo de entrada em anúncio publicado", () => {
  const pagina = ler("../../app/(dashboard)/dashboard/imoveis/page.tsx");
  assert.doesNotMatch(pagina, /data-testid="aviso-tipo-entrada"/);
  assert.doesNotMatch(ler("../../app/(dashboard)/dashboard/imoveis/imoveis-client.tsx"), /data-testid="card-tipo-entrada"/);
});

test("E383: grupos de rascunhos repetidos — o 1º é o que aparece", () => {
  const lista = [
    { id: "n", status: "draft", title: "Studio", city: "Uberlândia", neighborhood: "Centro", bedrooms: 1 },
    { id: "x", status: "draft", title: "Outro", city: "Uberlândia", neighborhood: "Centro", bedrooms: 1 },
    { id: "a", status: "draft", title: "studio ", city: "Uberlandia", neighborhood: "centro", bedrooms: 1 },
    { id: "z", status: "draft", title: "Studio", city: "Uberlândia", neighborhood: "Centro", bedrooms: 1 },
  ];
  assert.deepEqual(gruposRascunhosDuplicados(lista), [["n", "a", "z"]]);
  assert.deepEqual([...idsRascunhosDuplicados(lista)].sort(), ["a", "n", "z"]);
  const c = ler("../../app/(dashboard)/dashboard/imoveis/imoveis-client.tsx");
  // E511: a lista passa pela barra (abas, busca, ordem, página) — que parte de `visiveis` (as cópias seguem escondidas).
  assert.match(c, /filtrarEOrdenar\(visiveis, \{ aba, busca, ordem \}\)/);
  assert.match(c, /\{pagina\.visiveis\.map\(\(p\) => \{/);
  assert.match(c, /data-testid="rascunho-copias"/);
  assert.match(c, /\{copias\.has\(p\.id\) && duplicados\.has\(p\.id\) && \(/);
});

test("E383 → E1331 → t622: rascunho sem foto mostra a linha 'Sem fotos ainda' (nunca o nome da foto)", () => {
  const c = ler("../../app/(dashboard)/dashboard/imoveis/imoveis-client.tsx");
  // ASSERÇÃO ALTERADA (ORDEM-2038 §2, t622): antes, a superfície neutra 4:3 no lugar da foto — a área de foto vazia que a
  // varredura acusa. Agora, sem foto não há moldura; a linha com o texto constante mora no corpo do cartão.
  assert.match(c, /<p className="mt-2 text-sm text-muted" data-testid="cartao-sem-fotos">\s*\{SEM_FOTOS_AINDA\}/);
  assert.doesNotMatch(c, /<PhotoPlaceholder\s+label=\{p\.photos\[0\]\}/);
});
