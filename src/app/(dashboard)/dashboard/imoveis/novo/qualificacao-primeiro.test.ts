/* Roda: node --test "src/app/(dashboard)/dashboard/imoveis/novo/qualificacao-primeiro.test.ts" — E180 (qualificação primeiro).
   E1436 (fatia central, 13/12): a qualificação separada morreu — o anúncio novo começa no Passo 1 e o nível vive no
   Passo 4. As travas abaixo que falavam da Qualificação foram alteradas para o fluxo novo (comentário em cada uma). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const pagina = readFileSync(new URL("./page.tsx", import.meta.url), "utf8");

// Asserção alterada (E1436 fatia central, 13/12): não há Qualificação antes do Passo 1.
test("o anúncio novo não passa por uma Qualificação: nada a esconder nem a mostrar antes do Passo 1", () => {
  assert.doesNotMatch(pagina, /mostrarQualificacao|<Qualificacao\b/);
});

// Asserção alterada (E1436 fatia central, 13/12): o aviso de retomar mora no próprio assistente.
test("o aviso de retomar mora no assistente, com 'Continuar de onde parei'", () => {
  assert.match(pagina, /^\s*\{avisoRascunho\}$/m);
  assert.match(pagina, /data-testid="rascunho-continuar" onClick=\{continuarDeOndeParei\}>\s*Continuar de onde parei/);
});

// Asserção alterada (E1436 fatia central, 13/12): as saídas da faixa são "Começar outro" e "Continuar de onde parei".
test("E208: escolher na faixa do rascunho antigo fecha a faixa; o fluxo mostra o estado do novo", () => {
  for (const f of ["function comecarOutro()", "function continuarDeOndeParei()"]) {
    const i = pagina.indexOf(f);
    assert.ok(i > 0, f);
    assert.match(pagina.slice(i, i + 200), /setDraftBannerDismissed\(true\)/, f);
  }
  // E1328 (etapa C), mudança declarada: o estado do salvamento mora no rodapé da moldura nova ("Guardado há 2 s",
  // "Salvando…" ou a falha); o anúncio ainda vazio não diz nada (as capturas aprovadas no estado vazio não têm texto).
  assert.match(pagina, /const textoDoSalvamento =\s*saveStatus === "saved" && salvoEmMs != null \?/);
  assert.match(pagina, /guardado=\{textoDoSalvamento\}/);
});

test("E180 (uso real, 28/10): a cópia local do rascunho nunca se aplica sozinha num anúncio novo", () => {
  const entrada = pagina.slice(pagina.indexOf("const aplicarLocal = () => {"), pagina.indexOf("getLatestDraft()"));
  // Só com `?etapa=` (retomada explícita) a cópia local é aplicada; sem ela, vira a oferta do aviso.
  assert.match(entrada, /if \(etapaParam !== null\) \{[\s\S]*?aplicarDraft\(JSON\.parse\(local\)\)[\s\S]*?return;\s*\}/);
  assert.match(entrada, /setRascunhoLocal\(d\)/);
  assert.equal((entrada.match(/aplicarDraft\(/g) ?? []).length, 1);
  // A retomada é o clique em "Continuar de onde parei".
  const continuar = pagina.slice(pagina.indexOf("function continuarDeOndeParei()"), pagina.indexOf("const avisoRascunho ="));
  assert.match(continuar, /aplicarDraft\(rascunhoLocal\)/);
});

// Asserção alterada (E1436 fatia central, 13/12): a saída única é o "Salvar e sair" do assistente.
test("E180: uma saída só — o 'Salvar e sair' sempre termina em Meus imóveis, mesmo se a gravação falhar", () => {
  const i = pagina.indexOf("async function salvarESair()");
  const sair = pagina.slice(i, pagina.indexOf("useEffect(", i));
  assert.match(sair, /finally \{\s*router\.push\(HREF_SAIR_ASSISTENTE\);/);
  assert.match(sair, /Promise\.race\(\[saveDraftData\(montar\(\)\)/);
  const moldura = readFileSync(new URL("../../../../../components/layout/moldura-assistente.tsx", import.meta.url), "utf8");
  assert.match(moldura, /export const HREF_SAIR_ASSISTENTE = "\/dashboard\/imoveis\?saiu=assistente";/);
  assert.match(moldura, /href=\{HREF_SAIR_ASSISTENTE\}/);
});
