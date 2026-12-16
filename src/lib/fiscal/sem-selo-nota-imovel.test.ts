/*
  Tarefa 63 (Gerente, 14/12): pelo modelo decidido, o aluguel não tem nota fiscal — tem recibo automático. O interruptor
  "Este imóvel emite Nota Fiscal do valor mensal" (passo do preço) e o selo "Emite Nota Fiscal" que ele acendia (caixa de
  preço e página do imóvel) saem. O dado guardado (properties.issues_invoice) fica intocado.
   N1  o passo do preço não tem o interruptor;
   N2  a caixa de preço não tem o selo;
   N3  a página do imóvel não tem o selo;
   D   cerca: o dado continua a ser lido e devolvido tal como estava (sem migração, sem zerar na edição).
  O filtro "Emite nota fiscal" da busca é outra coisa (a declaração do dono PJ/MEI, E574) e não é tocado aqui.
  Roda: node --test src/lib/fiscal/sem-selo-nota-imovel.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const ler = (rel: string) => readFileSync(new URL(`../../../${rel}`, import.meta.url), "utf8");
const codigo = (rel: string) => fonteSemComentarios(ler(rel));
const NOTA = /nota fiscal/i;

test("N1: o passo do preço não tem o interruptor 'emite Nota Fiscal do valor mensal'", () => {
  const etapa = codigo("src/app/(dashboard)/dashboard/imoveis/novo/etapa-preco.tsx");
  assert.doesNotMatch(etapa, NOTA, "nenhum texto de nota fiscal no passo do preço");
  assert.doesNotMatch(etapa, /issuesInvoice|setIssuesInvoice/, "o passo do preço não mexe no dado");
  const pagina = codigo("src/app/(dashboard)/dashboard/imoveis/novo/page.tsx");
  assert.doesNotMatch(pagina, /issuesInvoice=\{|setIssuesInvoice=\{/, "o cadastro não passa o interruptor ao passo");
});

test("N2: a caixa de preço não acende o selo 'Emite Nota Fiscal'", () => {
  const caixa = codigo("src/components/property/price-card.tsx");
  assert.doesNotMatch(caixa, NOTA);
  assert.doesNotMatch(caixa, /issuesInvoice/);
});

test("N3: a página do imóvel não acende o selo 'Emite Nota Fiscal'", () => {
  const pagina = codigo("src/app/(public)/imoveis/[id]/property-detail.tsx");
  assert.doesNotMatch(pagina, /InvoiceBadge/);
  assert.doesNotMatch(pagina, /issuesInvoice/);
  assert.doesNotMatch(codigo("src/components/ui/badge.tsx"), /Emite Nota Fiscal/, "o selo não fica à espera de voltar");
});

test("D: o dado guardado fica intocado — lido, carregado e devolvido como estava; nenhuma migração nova", () => {
  const props = codigo("src/lib/data/properties.ts");
  assert.match(props, /issuesInvoice: row\.issues_invoice \?\? false,/);
  const pagina = codigo("src/app/(dashboard)/dashboard/imoveis/novo/page.tsx");
  assert.match(pagina, /if \(typeof d\.issuesInvoice === "boolean"\) setIssuesInvoice\(d\.issuesInvoice\);/, "o rascunho traz o valor");
  assert.match(pagina, /setIssuesInvoice\(!!p\.issuesInvoice\);/, "a edição carrega o valor guardado");
  assert.match(pagina, /childrenAllowed, issuesInvoice, \.\.\.payloadDaChegada\(chegada\)/, "e devolve-o igual ao gravar");
  const acoes = codigo("src/lib/data/actions.ts");
  assert.equal(acoes.match(/issues_invoice: input\.issuesInvoice \?\? false,/g)?.length, 2);
  const pasta = new URL("../../../supabase/migrations/", import.meta.url);
  const mexem = readdirSync(pasta).filter((f) => {
    const sql = readFileSync(new URL(f, pasta), "utf8");
    return /drop\s+column\s+(if\s+exists\s+)?issues_invoice|set\s+issues_invoice\s*=/i.test(sql);
  });
  assert.deepEqual(mexem, [], "nenhuma migração apaga ou reescreve issues_invoice");
});
