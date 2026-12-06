/*
  E1314 (ORDEM-DUET-1814) — no telemóvel, os dois passos da porta cabem na primeira tela, sem rolar (390×844 e 390×667;
  a prova na página servida é a t2264). Alavancas permitidas: a altura da foto no cartão do telemóvel e os espaços
  verticais. Textos, ordem, cores e o computador não mudam.
  Esta trava fixa as alavancas na fonte:
   E1: a foto do telemóvel guarda a largura inteira e o 16:10, a altura cede ao que sobra da janela, e abaixo de 760 px
       de altura de janela não aparece (ORDEM-DUET-1828, opção (a) do coordenador; o limiar medido está no PR);
   E2: cada espaço encolhido no telemóvel volta ao valor de antes do lg para cima (o computador não muda);
   E3: o cartão do telemóvel encolhe o acolchoamento e mantém o sm/lg de antes;
   E4: (ORDEM-DUET-1833) a altura e o limiar da foto contam os botões sociais de facto desenhados — a reserva de cada
       combinação cobre o resto do passo do e-mail medido a 390 px, e a foto só aparece com pelo menos FOTO_MIN_ALTURA.
  Roda: node --test src/lib/auth/e1314-entrada-cabe.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CARTAO_FORMULARIO_PORTA, FOTO_MIN_ALTURA, RESERVA_FOTO_CELULAR, classeFotoCelular, comboSocial } from "./porta-visual.ts";
import type { ProvedorSocial } from "./provedores-sociais.ts";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");
const codigo = ler("src/components/auth/login-por-codigo.tsx");
const social = ler("src/components/auth/bloco-social.tsx");
const pagina = ler("src/app/auth/page.tsx");

test("E1: a foto do telemóvel cede a altura à janela, com a largura inteira e o 16:10", () => {
  // ORDEM-DUET-1833 (asserção alterada, declarada): a classe sai de classeFotoCelular, que conta os botões sociais de facto
  // desenhados (a mesma lista que o BlocoSocial desenha); antes era uma classe fixa, calibrada só para o Google.
  assert.match(codigo, /<div className=\{classeFotoCelular\(sociaisDesenhados\)\} data-testid="porta-foto-celular">/);
  assert.match(pagina, /sociaisDesenhados=\{sociais\}/);
  assert.match(pagina, /<BlocoSocial\s+sociais=\{sociais\}/);
  for (const combo of [[], ["google"], ["apple"], ["google", "apple"]] as ProvedorSocial[][]) {
    const c = classeFotoCelular(combo).split(/\s+/);
    for (const k of ["hidden", "aspect-[16/10]", "w-full", "overflow-hidden", "rounded-xl", "lg:hidden", "mb-2"]) assert.ok(c.includes(k), `${combo}: ${k}`);
  }
});

test("E2: os espaços do telemóvel voltam ao de antes do lg para cima (o computador não muda)", () => {
  assert.match(codigo, /<h1 className="mt-2 [^"]*\blg:mt-6\b[^"]*">\{enviado/);
  assert.equal((codigo.match(/method="post" className="mt-2 space-y-2 lg:mt-6 lg:space-y-4"/g) ?? []).length, 2, "os dois formulários");
  assert.match(codigo, /className="mb-1 block text-sm font-medium text-ink lg:mb-2" data-testid="rotulo-email"/);
  assert.match(codigo, /className="-mt-2 text-center text-xs text-muted lg:-mt-3" data-testid="reenvio-espera"/);
  assert.match(social, /data-testid="bloco-social" className="mt-3 lg:mt-6"/);
  assert.match(social, /data-testid="aviso-email-google" className="mt-2 [^"]*lg:mt-3"/);
  assert.match(social, /className="mt-2 [^"]*lg:mt-6" data-testid="divisor-ou"/);
  assert.match(pagina, /className="mb-1 [^"]*lg:mb-3" data-testid="auth-voltar-site"/);
  assert.match(pagina, /<div className="mt-1 text-center lg:mt-6">\s*<button type="button" data-testid="entrar-com-senha"/);
  assert.match(pagina, /<div className="mb-1 flex justify-center lg:hidden">/);
  assert.match(pagina, /px-4 py-2 sm:p-12/);
});

test("E3: o cartão do telemóvel encolhe o acolchoamento; sm e lg como antes", () => {
  const c = CARTAO_FORMULARIO_PORTA.split(" ");
  for (const k of ["p-3", "sm:p-8", "lg:p-0", "lg:rounded-none", "lg:border-0", "rounded-xl"]) assert.ok(c.includes(k), k);
  assert.ok(!c.includes("p-6"));
});

// ORDEM-DUET-1833: o resto do passo do e-mail (sem a foto), medido a 390 px na página servida (next dev), por combinação.
const MEDIDO_SEM_FOTO = { nenhum: 465, google: 593, apple: 553, "google+apple": 657 } as const;

test("E4: a foto conta os botões de facto desenhados — reserva por combinação e limiar = reserva + altura mínima", () => {
  assert.equal(comboSocial([]), "nenhum");
  assert.equal(comboSocial(["google"]), "google");
  assert.equal(comboSocial(["apple"]), "apple");
  assert.equal(comboSocial(["google", "apple"]), "google+apple");
  assert.equal(FOTO_MIN_ALTURA, 152, "a 152 px o quarto lê-se (sofás, chão e o vaso; medido no PR)");
  assert.deepEqual(RESERVA_FOTO_CELULAR, { nenhum: 480, google: 608, apple: 568, "google+apple": 672 });
  for (const [combo, medido] of Object.entries(MEDIDO_SEM_FOTO) as [keyof typeof MEDIDO_SEM_FOTO, number][]) {
    const r = RESERVA_FOTO_CELULAR[combo];
    assert.ok(r >= medido + 8, `${combo}: a reserva (${r}) cobre o resto do passo (${medido}) e a margem da foto (8)`);
    assert.ok(r - medido <= 16, `${combo}: a reserva não esconde a foto à toa`);
    const sociais = combo === "nenhum" ? [] : (combo.split("+") as ProvedorSocial[]);
    const c = classeFotoCelular(sociais).split(/\s+/);
    assert.ok(c.includes(`max-h-[max(0px,calc(100svh-${r / 16}rem))]`), `${combo}: o teto da altura usa a reserva`);
    assert.ok(c.includes(`max-lg:[@media(min-height:${r + FOTO_MIN_ALTURA}px)]:block`), `${combo}: o limiar é a reserva + ${FOTO_MIN_ALTURA}`);
    assert.equal(c.filter((k) => k.startsWith("max-h-") || k.includes("min-height")).length, 2, `${combo}: um teto e um limiar só`);
  }
  assert.ok(classeFotoCelular(["google"]).includes("min-height:760px"), "o limiar do Google continua o medido no PR (760)");
});
