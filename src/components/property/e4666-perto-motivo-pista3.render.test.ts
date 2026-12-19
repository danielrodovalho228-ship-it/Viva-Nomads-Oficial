/*
  Pista 3 (mordida do #4666, E1454 fatia 3, 12/12): travas para os mutantes que os testes do PR deixavam vivos.
   • P3-L1..L4 regra pura (perto-motivo.ts): bem_estar → Academia e esporte; "Também por perto" por distância; motivo
     antigo inválido = nunca respondeu (null, não "Prefiro não dizer"); lista que não é lista = "Escolha o motivo".
   • P3-C1/C2 o bloco com motivo: o 7.º lugar do motivo fica no grupo do motivo dentro do "Ver tudo"; sem lugares do
     motivo no resto, o resto não abre um grupo "Para o seu motivo" vazio.
   • P3-X1/X2 a linha do motivo: sem o principal, o 2.º e o 3.º ficam desligados; o mesmo motivo não se escolhe duas
     vezes; tirar o principal limpa os outros.
   • P3-S1..S5 a fiação (.tsx/.ts com "@/", lida como texto): o perfil grava também o motivo antigo e recusa sem sessão;
     a confirmação só mostra o motivo que vai; a linha do motivo aparece; o aparelho passa pela regra única; o pedido
     novo nunca pré-preenche o motivo.
  Roda: node --test src/components/property/e4666-perto-motivo-pista3.render.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h, type JSX } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { ItemPerto } from "../../lib/anuncio/proximidades.ts";
import { categoriaDoMapa, motivosGuardados, ordenarPertoPorMotivos, rotuloDosMotivos, validarMotivosEstadia } from "../../lib/anuncio/perto-motivo.ts";

register("./e1454-render-harness/loader.mjs", import.meta.url);

const { PertoCategorias } = await import("./perto-categorias.tsx");
const { MotivoDoPerto } = await import("./motivo-do-perto.tsx");

type C = (p: Record<string, unknown>) => JSX.Element | null;
const r = (C: unknown, p: Record<string, unknown>) => renderToStaticMarkup(h(C as C, p));
const item = (nome: string, categoria: string, tipo: string | null, distanciaM: number): ItemPerto =>
  ({ nome, categoria, tipo, distanciaM, texto: `a ${distanciaM} m` }) as ItemPerto;
const ler = (rel: string) => readFileSync(new URL(rel, import.meta.url), "utf8");
const semFn = { logado: true, onGuardar: async () => ({ ok: true }) };

test("P3-L1 bem_estar (E1434) entra como Academia e esporte", () => {
  assert.equal(categoriaDoMapa({ categoria: "bem_estar", tipo: null, nome: "Estúdio de ioga" }), "academia");
});

test("P3-L2 'Também por perto' vem por distância, mesmo com a lista fora de ordem", () => {
  const g = ordenarPertoPorMotivos(
    [item("Coworking", "trabalho", "coworking", 300), item("Escola", "educacao", "escola", 900), item("Mercado", "mercado", "mercado", 200)],
    ["trabalho_remoto"],
  );
  assert.deepEqual(g?.tambem.map((i) => i.nome), ["Mercado", "Escola"]);
});

test("P3-L3 motivo antigo que não é da lista = nunca respondeu (null), não 'Prefiro não dizer'", () => {
  const m = motivosGuardados({ motivos_estadia: null, motivo_saude_consentido_em: null, motivo_estadia: "qualquer" });
  assert.equal(m, null);
  assert.equal(rotuloDosMotivos(m), "");
});

test("P3-L4 o que não é lista recebe 'Escolha o motivo da estadia.' (texto ou objeto, sem lançar)", () => {
  for (const motivos of ["trabalho_remoto", { length: 1 }]) {
    const v = validarMotivosEstadia({ motivos, consentimentoSaude: false });
    assert.deepEqual(v, { ok: false, erro: "Escolha o motivo da estadia." });
  }
});

test("P3-C1 com 7 lugares do motivo, o 7.º fica em 'Para o seu motivo' dentro do 'Ver tudo'", () => {
  const itens = [
    ...["Hospital A", "Hospital B", "Hospital C", "Clínica D", "Clínica E", "Clínica F", "Clínica G"].map((n, k) => item(n, "saude", "hospital", 100 + k * 10)),
    item("Escola", "educacao", "escola", 50),
  ];
  const html = r(PertoCategorias, { itens, motivos: ["aposentadoria_lifestyle"] });
  const resto = html.slice(html.indexOf('data-testid="perto-ver-tudo"'));
  const grupoMotivo = resto.slice(resto.indexOf('data-testid="perto-motivo-grupo-resto"'), resto.indexOf('data-testid="perto-tambem-grupo-resto"'));
  assert.match(grupoMotivo, /Clínica G/);
  assert.match(resto.slice(resto.indexOf('data-testid="perto-tambem-grupo-resto"')), /Escola/);
});

test("P3-C2 sem lugares do motivo no resto, o 'Ver tudo' não abre um 'Para o seu motivo' vazio", () => {
  const itens = [
    item("Coworking", "trabalho", "coworking", 900),
    ...["Escola A", "Escola B", "Escola C", "Escola D", "Escola E", "Escola F"].map((n, k) => item(n, "educacao", "escola", 100 + k * 10)),
  ];
  const html = r(PertoCategorias, { itens, motivos: ["trabalho_remoto"] });
  assert.match(html, /data-testid="perto-ver-tudo"/);
  assert.doesNotMatch(html, /data-testid="perto-motivo-grupo-resto"/);
});

test("P3-X1 sem motivo principal, o 2.º e o 3.º ficam desligados; com ele, o mesmo motivo não se repete", () => {
  const nunca = r(MotivoDoPerto, { ...semFn, motivos: null, saudeConsentida: false });
  for (const n of [2, 3]) assert.match(nunca, new RegExp(`<select[^>]*disabled=""[^>]*data-testid="motivo-escolha-${n}"|<select[^>]*data-testid="motivo-escolha-${n}"[^>]*disabled=""`));
  const um = r(MotivoDoPerto, { ...semFn, motivos: ["trabalho_remoto"], saudeConsentida: false });
  const segundo = um.slice(um.indexOf('data-testid="motivo-escolha-2"'), um.indexOf("</select>", um.indexOf('data-testid="motivo-escolha-2"')));
  assert.match(segundo, /<option value="trabalho_remoto" disabled="">/);
  assert.doesNotMatch(segundo, /<select[^>]*disabled=""/);
});

test("P3-X2 tirar o motivo principal limpa os outros (eles não contam sem ele)", () => {
  assert.match(ler("./motivo-do-perto.tsx"), /if \(n === 0 && !valor\) return nova\.map\(\(\) => ""\);/);
});

test("P3-S1 o perfil grava também o motivo antigo e recusa sem sessão", () => {
  const f = ler("../../lib/data/perfil-actions.ts");
  const corpo = f.slice(f.indexOf("export async function salvarMotivosEstadia"), f.indexOf("export interface MeuDocumento"));
  assert.match(corpo, /if \(!user\) return \{ ok: false, error: "Sessão expirada\. Entre de novo\." \};/);
  assert.match(corpo, /motivo_estadia: v\.motivo_estadia,/);
});

test("P3-S2 a confirmação do pedido só mostra o motivo se a marca 'Enviar meu motivo' estiver marcada", () => {
  // Asserção alterada (fatia 2 da página nova do anúncio, 17/12): o pedido saiu da property-detail.tsx para a peça partilhada
  // components/property/pedido-no-anuncio.tsx, tal e qual; a trava lê as duas.
  assert.match((ler("../../app/(public)/imoveis/[id]/property-detail.tsx") + "\n" + ler("../../components/property/pedido-no-anuncio.tsx")), /motivoEstadia: enviarMotivo \? motivoEstadia : ""/);
});

test("P3-S3 a linha do motivo aparece no 'O que tem por perto' quando o motivo foi lido", () => {
  assert.match(ler("./location-nearby.tsx"), /\{motivo\.pronto && \(\s*<MotivoDoPerto /);
});

test("P3-S4 sem sessão, a escolha passa pela regra única e o aparelho só conta saúde com a autorização", () => {
  const f = ler("./use-motivos-estadia.ts");
  // Asserção alterada (defeito do Zeus, 14/12): a leitura do aparelho mudou-se para src/lib/anuncio/motivo-aparelho.ts
  // (gravação conferida). Antes: o hook tinha a regra da saúde e `setEstado(r.logado ? { pronto: true, ...r } :
  // { pronto: true, logado: false, ...lerDoAparelho() })`. A regra única e a autorização da saúde seguem iguais.
  assert.match(ler("../../lib/anuncio/motivo-aparelho.ts"), /motivo_saude_consentido_em: saude \? "aparelho" : null/);
  assert.match(f, /const v = validarMotivosEstadia\(\{ motivos, consentimentoSaude \}\);\s*if \(!v\.ok\) return \{ ok: false, erro: v\.erro \};/);
  assert.match(f, /setEstado\(\{ pronto: true, logado: false, aparelho: s !== null, \.\.\.lerMotivosDoAparelho\(s\) \}\);/);
});

test("P3-S5 o pedido novo nunca pré-preenche o motivo (nem do aparelho, nem do perfil)", () => {
  const f = ler("../../app/(public)/pedidos/novo/page.tsx");
  assert.doesNotMatch(f, /setMotivo\(\(atual\) => atual \|\|/);
  assert.doesNotMatch(f, /getMeusDados/);
});
