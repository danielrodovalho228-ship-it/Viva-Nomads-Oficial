/*
  Detecção-A — a tela das sugestões das fotos (Entrega 3). Roda: node --test src/lib/fotos/deteccao-a.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const SUG = ler("components/niveis/sugestoes-fotos.tsx");

test("'Pela sua foto, parece que o imóvel tem isto…' com 'Não é isso'; comodidade 'Confirmar' (FOTO-NA-HORA: nunca 'Usar esta foto')", () => {
  // MUDANÇA DECLARADA (E1328, etapa D — decisão do coordenador no #4425): o texto da foto é "Pela sua foto, parece que o imóvel tem isto. Confirme o que estiver certo."
  assert.match(SUG, /\{!semTitulo && <h3 className="text-base font-semibold text-ink">\{COMODIDADES\.sugeridasFoto\}<\/h3>\}/);
  assert.match(SUG, /Não é isso/);
  assert.doesNotMatch(SUG, /Usar esta foto|Descartar/);
  assert.match(SUG, /<ProvaNaHora/);
});

test("'Olhando suas fotos…' à vista enquanto analisa; com erro, o bloco some (estado nulo)", () => {
  assert.match(SUG, /Olhando suas fotos…/);
  assert.match(SUG, /catch \{[\s\S]{0,140}if \(vivo\) aplicar\(null\);/);
  assert.match(SUG, /if \(!propertyId \|\| !estado\?\.ligada\) \{\s*return analisando \? <Analisando \/> : null;/);
});

test("E141/E142: sem o 'Falta foto de' do topo (uma cobrança só, no nível); a detecção abre o passo", () => {
  assert.doesNotMatch(SUG, /AlertaFaltaFoto|Falta foto de/);
  const nivel = ler("components/niveis/nivel-cadastro.tsx");
  assert.match(nivel, /id="nivel-cadastro-falta"/);
  assert.doesNotMatch(nivel, /onFaltaFoto/);
  const pagina = ler("app/(dashboard)/dashboard/imoveis/novo/page.tsx");
  assert.doesNotMatch(pagina, /AlertaFaltaFoto/);
  // MUDANÇA DECLARADA (E1328, etapa D — regra W-1 do coordenador, 06/12, e Passo 2 construído): a detecção mora no
  // Passo 2, no grupo aberto "O que achamos nas fotos" (o primeiro dos grupos).
  assert.match(pagina, /\{step === ETAPA\.fotos && \(\s*(?:\/\/[^\n]*\n\s*)?<div data-testid="v2-conteudo">\s*<EtapaFotos[\s\S]*?sugestoes=\{[\s\S]*?<SugestoesDasFotos/);
  assert.match(ler("app/(dashboard)/dashboard/imoveis/novo/etapa-fotos.tsx"), /id: "sugestoes", titulo: FOTOS\.grupos\.sugestoes, aberto: !!sugestoesAbertas/);
});

test("comodidade achada e ainda não marcada: o mesmo cartão da grade, com a estrela (E257); tocar marca", () => {
  const grade = ler("app/(dashboard)/dashboard/imoveis/novo/etapa-encontramos.tsx");
  assert.match(grade, /const detectada = !on && !!p\.detectadas\?\.includes\(it\.key\);/);
  assert.match(grade, /icone=\{sug \|\| detectada \? Sparkles : iconeDaComodidade\(it\.key\)\}/);
  assert.doesNotMatch(grade, /border-dashed/);
  assert.doesNotMatch(grade, /comodidade-confirme-/);
});
