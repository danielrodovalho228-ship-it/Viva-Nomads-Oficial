/*
  E1374, fornada 2 (ordem aprovada pelo Gerente, 09/12): a família ilustrada da Viva (E1370) nas confirmações públicas.
    • um desenho novo da família: "confirmado" (o envelope com o visto);
    • e-mail confirmado (/auth/pronto) → "confirmado"; senha redefinida (/auth/reset) → "seguranca"; pedido de moradia
      publicado (/pedidos/novo) → "confirmado"; contato das empresas recebido (/empresas) → "confirmado"; pedido de
      parceiro recebido (/parceiros) → "confirmado"; alerta de busca desligado (/alerta-busca/desligar) → "busca";
    • o desenho troca o ícone de visto (CheckCircle2/Check) onde havia um;
    • fora: o formulário do plano gestor (/precos) — o E1375 tira a oferta de carteira grande da superfície pública.
  Os desenhos (chão, paleta, sem sombra) são cobrados pela trava da E1370, que lê NOMES_ILUSTRACAO.
  Roda: node --test src/lib/e1374-f2-confirmacoes.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "./fonte-sem-comentarios.ts";
import { NOMES_ILUSTRACAO } from "./ilustracoes/nomes.ts";

const SRC = new URL("../", import.meta.url).pathname;
const ler = (p: string) => fonteSemComentarios(readFileSync(join(SRC, p), "utf8"));
const IMPORT = 'import { IlustracaoViva } from "@/components/ilustracoes/ilustracao-viva";';

/** Ficheiro → [desenho, classes, texto da confirmação que vem logo depois do desenho, ícone de visto que sai]. */
const CONFIRMACOES: Record<string, [string, string, string, string | null]> = {
  "app/auth/pronto/page.tsx": ["confirmado", "mx-auto mt-12 h-24 w-32", "Pronto! E-mail confirmado", "CheckCircle2"],
  "app/auth/reset/page.tsx": ["seguranca", "mx-auto h-24 w-32", "Pronto! Senha redefinida", null],
  "app/(public)/pedidos/novo/page.tsx": ["confirmado", "h-24 w-32", "Pedido publicado", null],
  "app/(public)/empresas/empresas-form.tsx": ["confirmado", "h-15 w-20 shrink-0", "Recebemos seu contato.", "Check"],
  "components/parceiros/seja-parceiro-form.tsx": ["confirmado", "h-15 w-20 shrink-0", 'data-testid="seja-parceiro-confirmacao"', null],
  "app/(public)/alerta-busca/desligar/page.tsx": ["busca", "mt-4 h-24 w-32", 'data-testid="alerta-desligado"', null],
};

test("F2-1: a família ganha 'confirmado'", () => {
  assert.ok((NOMES_ILUSTRACAO as readonly string[]).includes("confirmado"));
});

test("F2-2: cada confirmação abre com o seu desenho, antes do texto, um só", () => {
  for (const [f, [nome, cls, texto, icone]] of Object.entries(CONFIRMACOES)) {
    const s = ler(f);
    assert.ok(s.includes(IMPORT), `${f}: falta o import`);
    const tag = `<IlustracaoViva nome="${nome}" className="${cls}" />`;
    assert.equal(s.split(tag).length - 1, 1, `${f}: falta ${tag}`);
    assert.equal((s.match(/<IlustracaoViva\b/g) ?? []).length, 1, `${f}: um desenho só`);
    const i = s.indexOf(tag);
    const j = s.indexOf(texto, i);
    assert.ok(j > i && j - i < 600, `${f}: o desenho vem logo antes de "${texto}"`);
    if (icone) assert.doesNotMatch(s, new RegExp(`<${icone}\\b`), `${f}: o ícone ${icone} sai`);
  }
});

test("F2-3: o visto de linha sai das confirmações de reset e de parceiro (só nessas telas)", () => {
  const reset = ler("app/auth/reset/page.tsx");
  const fim = reset.slice(reset.indexOf('phase === "done"'), reset.indexOf('phase === "ready"'));
  assert.doesNotMatch(fim, /CheckCircle2/);
  const parceiro = ler("components/parceiros/seja-parceiro-form.tsx");
  const recebido = parceiro.slice(parceiro.indexOf('data-testid="seja-parceiro-recebido"') - 200, parceiro.indexOf('data-testid="seja-parceiro-confirmacao"'));
  assert.doesNotMatch(recebido, /CheckCircle2/);
});

test("F2-4: o alerta desligado só mostra o desenho com o pronto (ok=1)", () => {
  const s = ler("app/(public)/alerta-busca/desligar/page.tsx");
  assert.match(s, /\{ok === "1" \? \(\s*<div data-testid="alerta-desligado-bloco">\s*<IlustracaoViva nome="busca"/);
});

test("F2-5: o plano gestor fica fora desta fornada (E1375)", () => {
  assert.doesNotMatch(ler("components/precos/plano-gestor-form.tsx"), /IlustracaoViva/);
});

test("F2-6: nenhum ícone de linha (lucide) volta ao lado do desenho, em nenhuma confirmação", () => {
  // Pista 3 (mutantes N4–N6): o F2-2 só olhava o ícone que saiu; um CheckCircle2/ShieldCheck novo ao lado do desenho passava.
  for (const [f, [nome, cls, texto]] of Object.entries(CONFIRMACOES)) {
    const s = ler(f);
    const lucide = [...s.matchAll(/import\s*\{([^}]*)\}\s*from\s*"lucide-react"/g)].flatMap((m) =>
      m[1].split(",").map((x) => x.trim().split(/\s+as\s+/).pop()!).filter(Boolean),
    );
    const i = s.indexOf(`<IlustracaoViva nome="${nome}" className="${cls}" />`);
    const j = s.indexOf(texto, i);
    const trecho = s.slice(Math.max(0, i - 300), j + texto.length);
    for (const icone of lucide) assert.doesNotMatch(trecho, new RegExp(`<${icone}\\b`), `${f}: o ícone ${icone} ao lado do desenho`);
  }
});
