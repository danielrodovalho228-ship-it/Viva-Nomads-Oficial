/*
  Ordem c67e818f (Daniel): um botão primário e um secundário iguais no site
  inteiro; texto de botão nunca quebra; logo nunca encosta nos links do header.
  Roda: node --test src/components/ui/botoes-padrao.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const SRC = new URL("../../", import.meta.url).pathname;
const ler = (p: string) => readFileSync(join(SRC, p), "utf8");
const botao = ler("components/ui/button.tsx");

function arquivos(dir: string, out: string[] = []): string[] {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) arquivos(p, out);
    else if (p.endsWith(".tsx")) out.push(p);
  }
  return out;
}

test("primário único: primary, accent e gold usam a MESMA classe; outline = secondary", () => {
  assert.match(botao, /primary: PRIMARY,\s*accent: PRIMARY,\s*gold: PRIMARY,/);
  assert.match(botao, /secondary: SECONDARY,\s*outline: SECONDARY,/);
  // Prompt 40: primário = verde-marca com texto branco; secundário = contorno tinta, fundo branco.
  assert.match(botao, /const PRIMARY = "bg-forest text-white/);
  assert.match(botao, /const SECONDARY = "border border-ink bg-white text-ink/);
});

test("forma comum: cantos 8 px, semibold, sem quebra de linha, não encolhe, foco visível, sem sombra", () => {
  const base = botao.match(/const base =\s*"([^"]+)"/)?.[1] ?? "";
  for (const c of ["whitespace-nowrap", "shrink-0", "rounded-lg", "font-semibold", "focus-visible:ring-2", "disabled:opacity-50"]) {
    assert.ok(base.split(/\s+/).includes(c), `base sem ${c}`);
  }
  // S6-4 (07/12): o compacto segue com 40 px à vista; a extensão de toque entra por template (EXTENSAO_TOQUE_COMPACTO).
  assert.match(botao, /sm: [`"]h-10 /);
  // 52 px no celular e 56 px no computador (a partir de 1024 px).
  assert.match(botao, /md: "h-13 [^"]*lg:h-14"/);
  assert.match(botao, /lg: "h-13 [^"]*lg:h-14"/);
  // Uma sombra só no app: a da variante flutuante.
  const sombras = [...botao.matchAll(/\bshadow-[\w-]+/g)].map((m) => m[0]);
  assert.deepEqual([...new Set(sombras)], ["shadow-flutuante"]);
});

test("Prompt 40: terciário sublinhado sem caixa, destrutivo vermelho, pill só em busca/chip/flutuante", () => {
  assert.match(botao, /tertiary: `\$\{TEXTO\} text-ink/);
  assert.match(botao, /destructive: `\$\{TEXTO\} text-red-600/);
  assert.match(botao, /const TEXTO = "h-auto [^"]*underline/);
  const comPill = [...botao.matchAll(/(\w+):\s*[`"]([^`"]*)[`"]/g)].filter((m) => /\brounded-full\b/.test(m[2])).map((m) => m[1]);
  assert.deepEqual(comPill, ["busca", "chip", "flutuante"]);
  assert.match(botao, /aria-pressed:bg-ink aria-pressed:text-white/); // chip selecionado = tinta
  assert.match(botao, /const PILL: ReadonlySet<Variant> = new Set\(\["busca", "chip", "flutuante"\]\)/);
});

test("nenhum botão feito à mão com o verde-marca/preto: todos via Button, ButtonLink ou buttonClasses", () => {
  // Exceção: botões só de ícone (quadrados/redondos, sem texto), ex.: enviar mensagem.
  const soIcone = /\bh-(\d+) w-\1\b/;
  const achados: string[] = [];
  for (const f of arquivos(SRC)) {
    if (f.endsWith("ui/button.tsx")) continue;
    readFileSync(f, "utf8")
      .split("\n")
      .forEach((l, i) => {
        if (!/<(button|Link|a)\b/.test(l) && !/^\s*className="/.test(l)) return;
        const cls = l.match(/className="([^"]*)"/)?.[1] ?? "";
        if (/\bbg-(forest|night|blue-500|green-500)\b/.test(cls) && /\b(px-\d|h-1[0-4])\b/.test(cls) && /\btext-(white|night)\b/.test(cls)) {
          if (!soIcone.test(cls)) achados.push(`${f.replace(SRC, "")}:${i + 1}: ${l.trim().slice(0, 90)}`);
        }
      });
  }
  assert.deepEqual(achados, [], "use Button/ButtonLink/buttonClasses");
});

test("botões não recolorem o primário por className (só ações de excluir podem ficar em vermelho)", () => {
  const achados: string[] = [];
  for (const f of arquivos(SRC)) {
    const s = readFileSync(f, "utf8");
    for (const m of s.matchAll(/<(Button|ButtonLink)\b[^>]*?className="([^"]*)"/g)) {
      if (/\bbg-red-/.test(m[2])) continue; // ação de excluir (vermelha)
      // Asserção alterada (E1373, 09/12): o "Lista" flutuante da vista do mapa no celular (classe vn-lista-mapa) é verde
      // por decisão do Gerente (F5, 06/12). Só escapava daqui porque o regex parava no "=>" do onClick; a exceção agora é
      // explícita e só vale para ele (a pílula "Mapa | N imóveis" no mesmo lugar é a variante busca, sem recolorir).
      if (/(^|\s)vn-lista-mapa(\s|$)/.test(m[2]) && m[2].split(/\s+/).filter((c) => /^(hover:)?(bg|text|border)-/.test(c)).join(" ") === "bg-forest hover:bg-night") continue;
      const extra = m[2].split(/\s+/).filter((c) => /^(hover:)?(bg|text|border)-(?!red)/.test(c) && !/^text-(left|center|right)$/.test(c));
      if (extra.length) achados.push(`${f.replace(SRC, "")}: ${extra.join(" ")}`);
    }
  }
  assert.deepEqual(achados, []);
});

test("header: logo não encolhe e tem distância fixa dos links; links e ações não quebram", () => {
  const nav = ler("components/layout/navbar.tsx");
  // E960: o logo ganhou também a classe alvo-toque; a cobrança daqui (não encolhe) segue a mesma.
  assert.match(nav, /<Logo className="[^"]*\bshrink-0\b[^"]*" \/>/);
  assert.match(nav, /<nav className="flex h-18 w-full items-center gap-8 px-4/);
  assert.match(nav, /data-testid="nav-acoes" className="hidden shrink-0/);
  assert.match(nav, /whitespace-nowrap text-sm font-medium/);
});

test("painel do dono não diz 'apartamento mobiliado' (#128)", () => {
  const f = readFileSync("src/app/(dashboard)/dashboard/visao-geral-client.tsx", "utf8");
  assert.doesNotMatch(f, /apartamento mobiliado/i);
});
