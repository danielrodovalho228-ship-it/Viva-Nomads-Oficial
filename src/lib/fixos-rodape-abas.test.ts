import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

/**
 * Ordem af3a27e3 (itens 4 e 6): nenhum fixo de rodapé pode cruzar a barra de abas do celular
 * (mobile-tab-bar.tsx) nem o "Fale com a Viva". A altura da barra mora em --altura-abas (globals.css).
 */
const RAIZ = new URL("../", import.meta.url).pathname;
const css = readFileSync(join(RAIZ, "app/globals.css"), "utf8");

function tsx(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return tsx(p);
    return p.endsWith(".tsx") && !p.endsWith(".test.tsx") ? [p] : [];
  });
}

// Asserção alterada (E1427, menu único): a barra é a BarraMenuUnico das capturas aprovadas (components/menu-unico/pecas.tsx)
// — 1 px de borda, pt-1, linha min-h-12 (ícone 24 px + gap + rótulo de 12 px), pb-2: 61 px. Antes: min-h-14 = 56 px.
test("item 6: --altura-abas bate com a altura real da barra de abas (1 + 4 + 48 + 8 = 61 px)", () => {
  const abas = readFileSync(join(RAIZ, "components/layout/mobile-tab-bar.tsx"), "utf8");
  const pecas = readFileSync(join(RAIZ, "components/menu-unico/pecas.tsx"), "utf8");
  assert.match(css, /--altura-abas:\s*3\.8125rem/);
  assert.match(abas, /<BarraMenuUnico/);
  assert.match(pecas, /border-t border-line bg-white px-1 pb-2 pt-1/);
  // Asserção alterada (E1425, a aba do dono chama-se "Meus imóveis", decisão do Gerente de 13/12/2026; mordida da Pista 3 do
  // #4741): a aba encosta em cima (justify-start, antes justify-center) e sem o gap-1; o rótulo tem linha de 12 px — ícone 24 + duas linhas 24 = os
  // mesmos 48 px, a barra fica nos 61 px.
  // Asserção alterada (seguimento da casca, SEQ-11, 16/12): a aba lê as cores do mockup de casca-estilo.ts e o rótulo é de
  // 11 px com linha de 12 (antes text-xs na aba); o ícone tem 21 px (antes 24). A conta: ícone 21 + duas linhas 24 = 45, abaixo
  // dos 48 do min-h-12 — a linha continua com 48 e a barra nos 61 px. A mesma força: as classes exatas que dão a altura.
  assert.match(pecas, /"relative flex min-h-12 flex-col items-center justify-start", t\.atual \? ESTILO_CASCA\.abaAtual : ESTILO_CASCA\.aba/);
  assert.match(pecas, /<Icone className=\{ESTILO_CASCA\.abaIcone\} aria-hidden \/>/);
  const estiloCasca = readFileSync(join(RAIZ, "lib/menu-unico/casca-estilo.ts"), "utf8");
  assert.match(estiloCasca, /abaIcone: "size-\[21px\]"/);
  assert.match(estiloCasca, /abaRotulo: "text-\[11px\]"/);
  assert.match(pecas, /leading-3[^"]*", ESTILO_CASCA\.abaRotulo\)/);
});

test("item 4: só a barra de abas usa fixed + bottom-* direto; os demais fixos de rodapé usam classes vn-*", () => {
  const fora: string[] = [];
  for (const arq of tsx(RAIZ)) {
    for (const linha of readFileSync(arq, "utf8").split("\n")) {
      if (!/\bfixed\b/.test(linha) || /inset-0|table-fixed|"fixed"|=== "fixed"/.test(linha)) continue;
      if (/\bbottom-/.test(linha) && !arq.endsWith("mobile-tab-bar.tsx")) fora.push(`${arq}: ${linha.trim()}`);
    }
  }
  assert.deepEqual(fora, []);
});

test("item 4: cada fixo de rodapé (vn-barra-fixa; a barra do comparador saiu do rodapé no E529) parte de --altura-abas no celular", () => {
  for (const classe of ["vn-barra-fixa"]) {
    const bloco = css.match(new RegExp(`^\\.${classe}\\s*\\{[^}]*\\}`, "m"))?.[0] ?? "";
    assert.match(bloco, /bottom: calc\(var\(--altura-abas\)/, classe);
    const app = css.match(new RegExp(`html\\[data-app\\] \\.${classe}\\s*\\{[^}]*\\}`))?.[0] ?? "";
    assert.match(app, /var\(--altura-abas\)/, `${classe} no app`);
  }
  assert.doesNotMatch(css, /bottom: calc\(3\.5rem/);
});

test("item 4: o 'Fale com a Viva' parte acima da barra de abas e usa --ajuda-bottom (+ piso quando arrastado)", () => {
  assert.match(css, /--ajuda-bottom:\s*5\.25rem/);
  assert.match(css, /\.vn-viva-flut\s*\{[^}]*var\(--ajuda-bottom, 1\.5rem\)/);
  const viva = readFileSync(join(RAIZ, "components/ajuda/viva-chat.tsx"), "utf8");
  assert.match(viva, /var\(--viva-piso, 0px\)/);
});

test("D-V: no fim da rolagem o rodapé fica acima de tudo o que é fixo embaixo (folga pelo --ajuda-bottom)", () => {
  assert.match(css, /body:has\(\[data-testid="fale-com-a-viva-raiz"\]\) \.vn-rodape\s*\{\s*padding-bottom: calc\(var\(--ajuda-bottom, 1\.5rem\) \+ 3\.5rem/);
  const rodape = readFileSync(join(RAIZ, "components/layout/footer.tsx"), "utf8");
  assert.match(rodape, /<footer className="[^"]*\bvn-rodape\b/);
});

test("D-V: na página do imóvel o 'Fale com a Viva' parte da altura MEDIDA da barra de preço (sem número fixo)", () => {
  assert.match(css, /body:has\(\[data-testid="barra-fixa-imovel"\]\)\s*\{\s*--ajuda-bottom: calc\(var\(--altura-abas\) \+ var\(--altura-barra-fixa, 9\.5rem\) \+ 0\.75rem\)/);
  assert.doesNotMatch(css, /--ajuda-bottom:\s*1[13]rem/);
  const barra = readFileSync(join(RAIZ, "components/property/barra-fixa-celular.tsx"), "utf8");
  assert.match(barra, /new ResizeObserver/);
  assert.match(barra, /setProperty\("--altura-barra-fixa"/);
  assert.match(barra, /removeProperty\("--altura-barra-fixa"\)/);
});
