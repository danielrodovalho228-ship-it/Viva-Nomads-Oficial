/*
  E1374, fornada 7 (ordem do Gerente, 10/12): as confirmações do lado logado com o desenho da família da Viva (E1370), sem
  desenho novo (a família já tem o "confirmado" e os restantes). As três telas do levantamento do E1374:
    • /dashboard/verificacao, conta de teste: o laudo APROVADO troca o BadgeCheck no círculo pelo "confirmado"; o laudo
      que não passou segue com o ícone de linha (não é confirmação). A demonstração do admin fica de fora;
    • /qualificar, a confirmação "Qualificação salva": o "confirmado" no lugar do CheckCircle2, só na página; dentro do
      assistente de cadastro (emPainel) segue o ícone de linha, porque os passos do assistente estão fora do E1370;
    • /dashboard/estadia/[id]/confirmada: sem foto do anúncio, as "chaves" no lugar do vazio (com foto, a foto manda).
  Fora, pelas fronteiras do E1370: a página do anúncio (com o modal de candidatura), o cartão da busca, sinos e menus,
  os vazios de filtro, as grelhas de serviços de parceiros, os passos do assistente de cadastro e o admin.
  Os desenhos (chão, paleta, sem sombra) são cobrados pela trava da E1370, que lê NOMES_ILUSTRACAO.
  Roda: node --test src/lib/e1374-f7-confirmacoes-logadas.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fonteSemComentarios } from "./fonte-sem-comentarios.ts";
import { NOMES_ILUSTRACAO } from "./ilustracoes/nomes.ts";

const SRC = new URL("../", import.meta.url).pathname;
const ler = (p: string) => fonteSemComentarios(readFileSync(join(SRC, p), "utf8"));
const IMPORTA = /import \{ IlustracaoViva \} from "@\/components\/ilustracoes\/ilustracao-viva";/;

const VERIFICACAO = "app/(dashboard)/dashboard/verificacao/page.tsx";
const QUALIFICAR = "app/(dashboard)/qualificar/qualificar-client.tsx";
const CONFIRMADA = "app/(dashboard)/dashboard/estadia/[contratoId]/confirmada/page.tsx";

/** O corpo de uma função do ficheiro, até à próxima função de topo. */
function funcao(fonte: string, nome: string): string {
  const i = fonte.indexOf(`function ${nome}(`);
  assert.ok(i >= 0, `função ${nome}`);
  const j = fonte.indexOf("\nfunction ", i + 1);
  const k = fonte.indexOf("\nexport ", i + 1);
  const fim = [j, k].filter((x) => x > 0).sort((a, b) => a - b)[0] ?? fonte.length;
  return fonte.slice(i, fim);
}

test("F7-1: verificação — o laudo aprovado da conta de teste mostra o 'confirmado'; o que não passou segue com o ícone", () => {
  const f = ler(VERIFICACAO);
  assert.match(f, IMPORTA);
  const t = funcao(f, "TesteFlow");
  assert.match(
    t,
    /\{laudo\.ok \? \(\s*<IlustracaoViva nome="confirmado" className="h-15 w-20 shrink-0" \/>\s*\) : \(\s*<span className="grid h-12 w-12 place-items-center rounded-full bg-champagne text-forest">\s*<BadgeCheck className="h-7 w-7" \/>\s*<\/span>\s*\)\}/,
  );
  assert.equal((t.match(/<IlustracaoViva\b/g) ?? []).length, 1, "um desenho só no TesteFlow");
});

test("F7-2: verificação — a demonstração do admin e a conta real 'em breve' ficam sem desenho", () => {
  const f = ler(VERIFICACAO);
  assert.doesNotMatch(funcao(f, "DemoFlow"), /IlustracaoViva/);
  assert.doesNotMatch(funcao(f, "RealNaoVerificado"), /IlustracaoViva/);
  assert.equal((f.match(/<IlustracaoViva\b/g) ?? []).length, 1, "um desenho só na página");
});

test("F7-3: qualificar — 'Qualificação salva' com o 'confirmado' na página; no assistente (emPainel) segue o ícone", () => {
  const f = ler(QUALIFICAR);
  assert.match(f, IMPORTA);
  assert.match(
    f,
    /data-testid="qualificacao-salva"[^>]*>\s*\{emPainel \? <CheckCircle2 className="h-5 w-5" \/> : <IlustracaoViva nome="confirmado" className="h-12 w-16 shrink-0" \/>\}\s*Qualificação salva/,
  );
  assert.equal((f.match(/<IlustracaoViva\b/g) ?? []).length, 1, "um desenho só no qualificar");
});

test("F7-4: estadia confirmada — sem foto, as 'chaves'; com foto, a foto e nenhum desenho", () => {
  const f = ler(CONFIRMADA);
  assert.match(f, IMPORTA);
  assert.match(
    f,
    /\{e\.imovel\.foto \? \([\s\S]*?data-testid="confirmada-foto" \/>\s*\) : \(\s*<div className="rounded-xl bg-surface-2 py-6" data-testid="confirmada-desenho">\s*<IlustracaoViva nome="chaves" className="mx-auto h-35 w-48" \/>\s*<\/div>\s*\)\}/,
  );
  assert.equal((f.match(/<IlustracaoViva\b/g) ?? []).length, 1);
});

test("F7-5: fronteiras do E1370 — nenhum desenho no anúncio, na busca, nos menus, no assistente de cadastro nem no admin", () => {
  const todos: string[] = [];
  const andar = (d: string) => {
    for (const n of readdirSync(d)) {
      const p = join(d, n);
      if (statSync(p).isDirectory()) andar(p);
      else if (/\.tsx$/.test(n) && !/\.test\./.test(n)) todos.push(relative(SRC, p));
    }
  };
  andar(SRC);
  const importadores = todos.filter((p) => IMPORTA.test(readFileSync(join(SRC, p), "utf8")));
  const FORA: RegExp[] = [
    /^app\/\(public\)\/imoveis\/\[id\]\/(?!not-found\.tsx$)/, // a página do anúncio e o modal de candidatura (a 404 é da fornada 1)
    /^components\/property/, // o cartão e a galeria do anúncio
    /^components\/busca\//, // o cartão e as barras da busca
    /^components\/layout\//, // sinos e menus
    /^components\/candidaturas\//,
    /^app\/\(dashboard\)\/dashboard\/imoveis\/novo\//, // os passos do assistente de cadastro
    /^app\/\(dashboard\)\/admin\/(?!error\.tsx$)/, // o admin (o erro dele é da fornada 1)
    /^components\/admin\//,
  ];
  const furos = importadores.filter((p) => FORA.some((r) => r.test(p)));
  assert.deepEqual(furos, []);
  for (const p of [VERIFICACAO, QUALIFICAR, CONFIRMADA]) assert.ok(importadores.includes(p), p);
  assert.ok(NOMES_ILUSTRACAO.includes("confirmado") && NOMES_ILUSTRACAO.includes("chaves"));
  assert.equal(NOMES_ILUSTRACAO.length, 18, "fornada 7 sem desenho novo");
});

/*
  Cura da Pista 3 (mordida do #4495). Sobreviviam um ícone de linha logo a seguir ao desenho do laudo aprovado (a F7-1 só
  olhava a ternária) e a confirmação "Qualificação salva" morta ({false && saved && (…)}). F7-6 cobra o trecho inteiro de
  cada confirmação, da abertura do painel/caixa até ao texto, sem comentários e com os espaços normalizados.
*/
const norm = (s: string) => s.replace(/\s+/g, " ").trim();
const trechoEntre = (s: string, de: string, ate: string) => {
  const i = s.indexOf(de);
  assert.ok(i >= 0, de);
  const j = s.indexOf(ate, i);
  assert.ok(j > i, ate);
  return norm(s.slice(i, j + ate.length));
};

test("F7-6: cada confirmação, da abertura ao texto, sem ícone a mais nem condição a mais", () => {
  assert.equal(
    trechoEntre(funcao(ler(VERIFICACAO), "TesteFlow"), '<Panel data-testid="verificacao-teste-laudo">', '<div className="min-w-0">'),
    norm(`<Panel data-testid="verificacao-teste-laudo"> <div className="flex flex-wrap items-center gap-3">
      {laudo.ok ? ( <IlustracaoViva nome="confirmado" className="h-15 w-20 shrink-0" /> ) : (
      <span className="grid h-12 w-12 place-items-center rounded-full bg-champagne text-forest"> <BadgeCheck className="h-7 w-7" /> </span> )}
      <div className="min-w-0">`),
  );
  const q = ler(QUALIFICAR);
  const iq = q.indexOf('data-testid="qualificacao-salva"');
  assert.equal(
    norm(q.slice(q.lastIndexOf("{", q.lastIndexOf("<div", iq)), q.indexOf("Qualificação salva", iq))),
    norm(`{saved && ( <div className="mt-6 flex items-center gap-2 rounded-xl border border-sage bg-sage-100 px-4 py-3 text-sm font-medium text-forest" data-testid="qualificacao-salva">
      {emPainel ? <CheckCircle2 className="h-5 w-5" /> : <IlustracaoViva nome="confirmado" className="h-12 w-16 shrink-0" />}`),
  );
  assert.equal(
    trechoEntre(ler(CONFIRMADA), '<Panel className="space-y-4">', '<div className="space-y-1">'),
    norm(`<Panel className="space-y-4"> {e.imovel.foto ? (
      <img src={e.imovel.foto} alt={\`Foto de \${e.imovel.titulo}\`} className="aspect-[16/9] w-full rounded-xl object-cover" data-testid="confirmada-foto" />
      ) : ( <div className="rounded-xl bg-surface-2 py-6" data-testid="confirmada-desenho">
      <IlustracaoViva nome="chaves" className="mx-auto h-35 w-48" /> </div> )} <div className="space-y-1">`),
  );
});
