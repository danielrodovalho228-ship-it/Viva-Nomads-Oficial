/*
  Superfície 6 (painel do morador), fornada da Pista D — achados do levantamento t2343 (lab-critico do #4455, conta
  INQUILINA, 390 e 1280) e decisões do Gerente de 07/12:
  - S6-1: o rótulo (e a dica) do contador tinha 11 px no celular — nada abaixo de 12 px. No componente partilhado.
  - S6-2: links soltos com 15–20 px de altura ganham a área de 44 × 44 (E1033: qualquer apontador). Link isolado: a área
    invisível `area-de-toque-44`; links encostados (as ações da estadia no Início, o par da conversa): caixa real min-h-11.
    Links dentro de uma frase ("Dicas de segurança", "Como a Viva funciona", o de manutenção) ficam como estão: texto
    corrido, a área invadiria as linhas vizinhas.
  - S6-3: o botão do calendário (36 × 36) ganha 4 px de área invisível de cada lado (44 × 44), sem mudar o desenho. No
    componente partilhado (o cadastro também usa).
  - S6-5: "Ver todos" dos recomendados do Início trocava a área só de toque pela de qualquer apontador (a 1280 tinha 20 px).
  - S6-4 (coordenador, 07/12): os compactos de 40 px ficam com o mesmo aspeto; a área de toque efetiva vai a 44 px por
    uma extensão invisível no próprio componente (::after de 44 px centrado, sem crescer na largura). Sem exceção. A
    trava de tela é a t2345 (390 px, 14 telas, área real ≥ 44 e sem sobreposição entre vizinhos).
  Roda: node --test src/components/dashboard/s6-fornada-morador.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (rel: string) => readFileSync(`src/${rel}`, "utf8");

test("S6-1: o rótulo e a dica do StatCard têm 12 px no celular (nada de text-[11px])", () => {
  const c = ler("components/dashboard/primitives.tsx");
  assert.match(c, /<span className="line-clamp-2 min-w-0 text-xs leading-tight text-muted sm:text-sm" data-testid="stat-rotulo">/);
  assert.match(c, /<p data-testid="stat-hint" className="mt-1 text-xs leading-snug text-muted">/);
  assert.doesNotMatch(c, /text-\[11px\]/);
});

test("S6-2: ações da estadia no Início — caixa real de 44 px (links encostados)", () => {
  const c = ler("app/(dashboard)/dashboard/visao-geral-client.tsx");
  assert.match(c, /<div className="-mb-2 mt-1 flex flex-wrap gap-x-4" data-testid="home-estadia-acoes">/);
  assert.match(c, /<Link key=\{a\.id\} href=\{a\.href\} className="inline-flex min-h-11 items-center text-xs text-muted underline hover:text-ink">/);
});

test("S6-2: o par de links da conversa — caixa real de 44 px", () => {
  const c = ler("app/(dashboard)/dashboard/mensagens/messages-client.tsx");
  assert.match(c, /className="inline-flex min-h-11 items-center text-xs font-semibold text-forest underline" data-testid="conversa-abrir-estadia"/);
});

test("S6-2: links isolados das telas do morador — área de 44 × 44 com qualquer apontador", () => {
  const casos: [string, RegExp][] = [
    ["app/(dashboard)/dashboard/estadia/[contratoId]/page.tsx", /className="area-de-toque-44 text-sm text-forest underline underline-offset-2" data-testid="estadia-ver-confirmacao"/],
    ["components/ajuda/falar-com-a-viva.tsx", /<Link href="\/ajuda\/fale-com-a-viva" className="area-de-toque-44 font-semibold text-ink underline underline-offset-4 hover:text-forest">/],
    ["app/(dashboard)/dashboard/propostas/page.tsx", /<Link href="\/dashboard\/candidaturas" className="area-de-toque-44 text-sm font-medium text-forest underline">/],
    ["app/(dashboard)/dashboard/solicitacoes/page.tsx", /<Link href="\/ajuda" className="area-de-toque-44 mt-3 inline-block text-sm font-medium text-forest underline">/],
    ["app/(public)/pedidos/novo/page.tsx", /<Link href="\/dashboard\/pedidos" className="area-de-toque-44 text-muted underline-offset-2 hover:text-ink hover:underline">/],
  ];
  for (const [arq, re] of casos) assert.match(ler(arq), re, arq);
});

test("S6-3: o botão do calendário tem área invisível de 44 × 44 (36 px + 4 px de cada lado), o desenho não muda", () => {
  const c = ler("components/ui/campo-data.tsx");
  assert.match(c, /className="absolute right-1 top-1\/2 grid h-9 w-9 -translate-y-1\/2 place-items-center rounded-lg text-forest after:absolute after:-inset-1 after:content-\[''\] hover:bg-sage-100"/);
});

test("S6-5: 'Ver todos' dos recomendados usa a área de qualquer apontador, não a só de toque", () => {
  const c = ler("app/(dashboard)/dashboard/visao-geral-client.tsx");
  assert.match(c, /<Link href="\/buscar" className="area-de-toque-44 text-sm font-medium text-forest hover:underline" data-testid="inicio-recomendados-todos">/);
});

test("S6-4: compactos (sm, chip e pílulas de idioma) com extensão de toque de 44 px, sem crescer na largura", () => {
  const b = ler("components/ui/button.tsx");
  const ext = b.match(/export const EXTENSAO_TOQUE_COMPACTO = "([^"]+)"/)?.[1] ?? "";
  const cls = ext.split(/\s+/);
  // 44 px de altura, centrado na caixa (não conta da borda para dentro), e os lados presos aos da caixa.
  for (const c of ["relative", "after:absolute", "after:h-11", "after:top-1/2", "after:-translate-y-1/2", "after:inset-x-0", "after:content-['']"]) {
    assert.ok(cls.includes(c), `extensão sem ${c}`);
  }
  assert.ok(!cls.some((c) => /^after:(-?inset(-x)?-[1-9]|-?left-|-?right-|w-|min-w-)/.test(c)), "a extensão não pode crescer na largura");
  // ORDEM-DUET-2173 (Pista 3): exatamente estas classes — nada que tire o clique (pointer-events-none), esconda (hidden),
  // baixe a altura (h-10 depois do h-11) ou alargue por margem (-mx-*). A t2345 mede no lab; aqui a forma fica fechada.
  assert.deepEqual([...cls].sort(), ["relative", "after:absolute", "after:inset-x-0", "after:top-1/2", "after:h-11", "after:-translate-y-1/2", "after:content-['']"].sort(), `extensão com classes a mais ou a menos: ${ext}`);
  // O aspeto não muda: 40 px à vista.
  assert.match(b, /sm: `h-10 px-4 text-sm \$\{EXTENSAO_TOQUE_COMPACTO\}`/);
  assert.match(b, /chip:\s*`h-10 rounded-full [^`]*\$\{EXTENSAO_TOQUE_COMPACTO\}`/);
  const perfil = ler("components/account/perfil-tela.tsx");
  assert.equal((perfil.match(/inline-flex min-h-10 [^`"]*\$\{EXTENSAO_TOQUE_COMPACTO\}/g) ?? []).length, 2, "as duas pílulas de idioma");
});
