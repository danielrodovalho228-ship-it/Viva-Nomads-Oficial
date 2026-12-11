/*
  Varredura 02/11 (Pista A), cadastro do anúncio a 390 e 768 px (toque): quatro controles abaixo de 44 px.
  1. Regras: os interruptores dos blocos opcionais (silêncio, festas, visitas) — trilho de 28 px.
  2. Detalhes: "−" e "+" dos contadores — 36 px.
  3. Fotos: "Ver fotógrafos na cidade do imóvel" — 20 px.
  4. Preço: "Adicionar faixa de desconto" — 20 px.
  5. Revisão: "Resolva os N itens acima para publicar." (abre o que falta) — 20 px.
  Todos ganham alvo de 44 px no toque (.alvo-toque), sem mudar o desenho.
  Roda: npm test
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");

test("pergunta do bloco opcional é cartão grande com alvo de 44 px (E193: sem trilho de interruptor)", () => {
  assert.match(ler("src/components/anuncio/bloco-opcional.tsx"), /<CartaoEscolha\s+papel="switch"/);
  assert.match(ler("src/components/anuncio/escolha-assistente.tsx"), /flex min-h-14 w-full items-center gap-3 rounded-xl border-2/);
});

test("contadores: − e + com alvo de 44 px", () => {
  const c = ler("src/app/(dashboard)/dashboard/imoveis/novo/campos.tsx");
  assert.equal((c.match(/className="alvo-toque grid h-9 w-9 place-items-center rounded-full/g) ?? []).length, 2);
});

test("links de texto do cadastro com alvo de 44 px", () => {
  assert.match(ler("src/app/(dashboard)/dashboard/imoveis/novo/etapa-fotos.tsx"), /className="alvo-toque mt-1 inline-block font-medium text-forest underline" data-testid="porta-fotografo-link"/);
  assert.match(ler("src/components/anuncio/blocos-cadastro.tsx"), /className="alvo-toque mt-2 inline-flex items-center gap-1 text-sm font-medium text-forest underline"\n\s*data-testid="adicionar-faixa"/);
});

test("revisão: o motivo de não publicar (abre o que falta) com alvo de 44 px", () => {
  // MUDANÇA DECLARADA (E1328, etapa D — Passo 10): o motivo mora na vista partilhada (RevisaoVista, logo acima do
  // rodapé no telemóvel); o assistente dá-lhe o toque (aoMotivo) e o botão mantém o alvo de 44 px.
  assert.match(ler("src/components/cadastro-v2/etapa-revisao.tsx"), /<button type="button" onClick=\{p\.aoMotivo\} className="alvo-toque block text-left text-sm text-muted sm:hidden" data-testid="v2-publicar-motivo">/);
  assert.match(ler("src/app/(dashboard)/dashboard/imoveis/novo/etapa-revisar.tsx"), /aoMotivo=\{p\.onMotivo\}/);
});

test("contadores: o miolo (o número) é um <label> da altura da pílula — tocar nele foca o campo", () => {
  const c = ler("src/app/(dashboard)/dashboard/imoveis/novo/campos.tsx");
  assert.match(c, /<label className="-my-1 flex w-20 cursor-text items-center justify-center self-stretch" data-testid="contador-miolo">/);
  assert.match(c, /\{sufixo && <span className="shrink-0 text-xs text-muted">\{sufixo\}<\/span>\}\n\s*<\/label>/);
});
