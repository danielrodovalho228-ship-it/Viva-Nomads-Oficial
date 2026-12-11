/** E526 (D12, QA de cliques do morador 02/11) — diálogos de filtro da busca sem cobrir o conteúdo — `npm test`. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");

// Asserção alterada (E1397, 11/12): à FF, tocar na barra abre a folha "Buscar" (uma BottomSheet, por cima de tudo com o fundo
// escurecido) — já não há painel solto a pintar por cima da contagem e dos cartões. A regra (nada de painel absoluto a
// tapar a página) continua; o painel no fluxo deixou de existir.
test("a barra abre a folha Buscar (BottomSheet), não um painel solto por cima da página", () => {
  const src = ler("components/busca/barra-pilulas.tsx");
  assert.match(src, /<FolhaBusca\b/);
  assert.doesNotMatch(src, /data-testid="painel-pilula-busca"/);
  assert.match(ler("components/busca/folha-busca.tsx"), /<BottomSheet\b/);
});

// Asserção alterada (E1397, 11/12): o campo da entrada mora na folha "Buscar" (folha-busca.tsx); a regra é a mesma.
test("na folha Buscar, o calendário abre em linha (a folha cresce) — antes pintava por cima do próprio painel", () => {
  const src = ler("components/busca/folha-busca.tsx");
  assert.match(src, /<CampoData[\s\S]*?calendarioEmLinha[\s\S]*?data-testid="pilula-datas-entrada"/);
  const campo = ler("components/ui/campo-data.tsx");
  assert.match(campo, /calendarioEmLinha/);
  assert.match(campo, /emLinha=\{calendarioEmLinha\}/);
  const cal = ler("components/ui/calendario-br.tsx");
  assert.match(cal, /emLinha \? "relative mt-2 w-full" : "absolute right-0 top-full z-50 mt-2 w-\[19rem\] max-w-\[calc\(100vw-2rem\)\]"/);
});

test("com o calendário em linha, o botão do calendário fica preso ao campo (não desce sobre o calendário)", () => {
  const campo = ler("components/ui/campo-data.tsx");
  // o input e o botão moram numa caixa própria; o calendário vem DEPOIS dela
  assert.match(campo, /<span className="relative block min-w-0">\s*<input[\s\S]*?<\/button>\s*<\/span>\s*\{aberto && \(/);
});

test("os outros campos de data seguem com o calendário flutuante (o padrão não muda)", () => {
  const campo = ler("components/ui/campo-data.tsx");
  assert.match(campo, /calendarioEmLinha = false/);
});
