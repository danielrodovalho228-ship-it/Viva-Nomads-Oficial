/*
  E1314 (ORDEM-DUET-1814) — no telemóvel, os dois passos da porta cabem na primeira tela, sem rolar (390×844 e 390×667;
  a prova na página servida é a t2264). Alavancas permitidas: a altura da foto no cartão do telemóvel e os espaços
  verticais. Textos, ordem, cores e o computador não mudam.
  Esta trava fixa as alavancas na fonte:
   E1: a foto do telemóvel guarda a largura inteira e o 16:10, a altura cede ao que sobra da janela, e abaixo de 760 px
       de altura de janela não aparece (ORDEM-DUET-1828, opção (a) do coordenador; o limiar medido está no PR);
   E2: cada espaço encolhido no telemóvel volta ao valor de antes do lg para cima (o computador não muda);
   E3: o cartão do telemóvel encolhe o acolchoamento e mantém o sm/lg de antes.
  Roda: node --test src/lib/auth/e1314-entrada-cabe.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CARTAO_FORMULARIO_PORTA } from "./porta-visual.ts";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");
const codigo = ler("src/components/auth/login-por-codigo.tsx");
const social = ler("src/components/auth/bloco-social.tsx");
const pagina = ler("src/app/auth/page.tsx");

test("E1: a foto do telemóvel cede a altura à janela, com a largura inteira e o 16:10", () => {
  const m = codigo.match(/<div className="([^"]*)" data-testid="porta-foto-celular">/);
  assert.ok(m, "o cartão da foto do telemóvel existe");
  const c = m[1].split(/\s+/);
  for (const k of ["hidden", "max-lg:[@media(min-height:760px)]:block", "aspect-[16/10]", "max-h-[max(0px,calc(100svh-38rem))]", "w-full", "overflow-hidden", "rounded-xl", "lg:hidden", "mb-2"]) assert.ok(c.includes(k), k);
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
