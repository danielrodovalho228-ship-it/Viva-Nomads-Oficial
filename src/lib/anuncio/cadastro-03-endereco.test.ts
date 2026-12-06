/*
  Cadastro 03: Endereço (mockup cadastro-imovel-03). Roda: node --test src/lib/anuncio/cadastro-03-endereco.test.ts
  - com rua, número, bairro e cidade: "Endereço completo" numa linha, "Mapa do bairro" (área aproximada, geocodificada só
    com bairro e cidade), o aviso de privacidade embaixo do mapa, "Confira…" e as etiquetas do bairro e da cidade;
  - faltando algum, só o aviso de privacidade.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const resumo = ler("app/(dashboard)/dashboard/imoveis/novo/resumo-endereco.tsx");
const etapa = ler("app/(dashboard)/dashboard/imoveis/novo/etapa-onde-fica.tsx");

// As duas funções puras, reescritas do arquivo (o .tsx não roda no node --test).
function extrair(nome: string): string {
  const i = resumo.indexOf(`export function ${nome}`);
  assert.ok(i >= 0, nome);
  return resumo.slice(i, resumo.indexOf("\n}\n", i) + 2);
}

test("a linha do endereço junta rua, número, complemento, bairro, cidade e UF; o que falta sai", () => {
  const corpo = extrair("linhaEndereco");
  assert.match(corpo, /\[e\.rua\.trim\(\), e\.numero\.trim\(\), e\.complemento\?\.trim\(\)\]\.filter\(Boolean\)\.join\(", "\)/);
  assert.match(corpo, /\[e\.cidade\.trim\(\), e\.uf\?\.trim\(\)\]\.filter\(Boolean\)\.join\(" – "\)/);
  assert.match(corpo, /\[ruaNumero, lugar\]\.filter\(Boolean\)\.join\(" – "\)/);
});

test("o resumo só aparece com rua, número, bairro e cidade", () => {
  assert.match(extrair("enderecoCompletoParaResumo"), /\[e\.rua, e\.numero, e\.bairro, e\.cidade\]\.every\(\(v\) => v\.trim\(\)\.length > 0\)/);
  assert.match(etapa, /enderecoCompletoParaResumo\(\{ rua: p\.street, numero: p\.numero, bairro: p\.neighborhood, cidade: p\.city \}\) \?/);
  // Sem o endereço completo, fica só o aviso de privacidade (o mesmo, uma vez só no código).
  assert.equal((etapa.match(/NUNCA aparecem no anúncio público/g) ?? []).length, 1);
  assert.match(etapa, /\) : \(\s*avisoPrivacidade\s*\)\}/);
});

test("o mapa é do bairro: só bairro e cidade vão para a geocodificação, e a área é aproximada", () => {
  assert.match(resumo, /geocodeForSave\(\{ neighborhood: p\.bairro, city: p\.cidade \}\)/);
  assert.doesNotMatch(resumo, /geocodeForSave\(\{[^}]*street/);
  assert.match(resumo, /<PropertyMap [^>]*approximate/);
});

test("ordem do mockup: endereço, mapa, aviso, confira, etiquetas — e textos sem vocabulário proibido", () => {
  const i = (s: string) => {
    const n = resumo.indexOf(s);
    assert.ok(n >= 0, s);
    return n;
  };
  assert.ok(i('data-testid="endereco-resumo"') < i('data-testid="mapa-bairro"'));
  assert.ok(i('data-testid="mapa-bairro"') < i("{p.aviso}"));
  assert.ok(i("{p.aviso}") < i('data-testid="endereco-confira"'));
  assert.ok(i('data-testid="endereco-confira"') < i('data-testid="endereco-etiquetas"'));
  assert.match(resumo, /Endereço completo/);
  assert.match(resumo, /Mapa do bairro/);
  assert.match(resumo, /Confira se o endereço está certo antes de continuar\./);
  for (const t of [resumo, etapa]) assert.doesNotMatch(t, /h[oó]spede|reserva|temporada|check-in/i);
});

test("E104: o Passo 3 é SÓ endereço — sem IA, quem opera, identidade, documento do imóvel nem importar", () => {
  // MUDANÇA DECLARADA (E1328, etapa D — Passo 1): os atalhos do Passo 1 são três peças (AtalhoMatricula, AtalhoImportar,
  // AtalhoAjuda), cada uma num grupo fechado do Passo 1; o corpo do Passo 3 vai até a primeira delas.
  const corpo = etapa.slice(etapa.indexOf("export function EtapaOndeFica"), etapa.indexOf("export function AtalhoMatricula"));
  assert.ok(etapa.indexOf("export function AtalhoMatricula") > etapa.indexOf("export function EtapaOndeFica"));
  for (const fora of [/CartaoIa|topo/, /Quem opera/, /<EtapaIdentidade/, /<DocumentoVinculo/, /Já tem anúncio em outro site\?/, /ImportarAnuncio/]) {
    assert.doesNotMatch(corpo, fora, String(fora));
  }
  const pagina = ler("app/(dashboard)/dashboard/imoveis/novo/page.tsx");
  assert.doesNotMatch(pagina, /<CartaoIa/);
  // As regras não somem: quem opera, a identidade e o documento moram na Revisão, e os atalhos no Passo 1.
  // MUDANÇA DECLARADA (E1328, etapa D — Passo 10): sem o cartão "Antes de publicar" (acordeão). A Revisão do desenho
  // aprovado (EtapaRevisar → RevisaoVista) recebe as peças: "Quem opera o imóvel?" no bloco, com o documento da
  // operação junto; o documento do imóvel depois das declarações; verificar a identidade num grupo fechado.
  assert.match(pagina, /documentoOperacao=\{\s*<DocumentoDaOperacao/);
  assert.match(pagina, /documentoImovel=\{\s*<DocumentoDoImovel/);
  // MUDANÇA DECLARADA (E1328, etapa D — Passo 1): os atalhos ficam no Passo 1, cada um no seu grupo fechado (W-1).
  assert.match(pagina, /<AtalhoImportar aplicarImportado=\{aplicarImportado\} \/>/);
  assert.match(pagina, /<AtalhoMatricula onComecePelaMatricula=\{/);
  assert.match(pagina, /<AtalhoAjuda \/>/);
  const pecas = etapa.slice(etapa.indexOf("export function DocumentoDaOperacao"));
  for (const dentro of [/<EtapaIdentidade\b/, /<DocumentoVinculo/, /data-testid="documento-operacao"/]) assert.match(pecas, dentro);
  assert.match(ler("app/(dashboard)/dashboard/imoveis/novo/etapa-revisar.tsx"), /operacoes=\{OPERACOES\}[\s\S]*juntoOperacao=\{p\.documentoOperacao\}/);
  assert.match(ler("lib/anuncio/prontidao.ts"), /key: "documento"[^\n]*etapa: ETAPA\.revisao/);
});

test("E104: cartão branco sobre o fundo areia; nome do bairro fora do zoom do mapa; complemento sem supor apartamento", () => {
  const pagina = ler("app/(dashboard)/dashboard/imoveis/novo/page.tsx");
  assert.match(pagina, /step === ETAPA\.endereco && "rounded-xl border border-line bg-white p-4 sm:p-8"/);
  assert.match(ler("components/layout/moldura-assistente.tsx"), /flex min-h-screen w-full flex-col bg-surface-2/);
  // O zoom do Leaflet fica no canto de cima à ESQUERDA: a etiqueta do bairro vai para a direita.
  assert.match(resumo, /absolute right-3 top-3[^"]*" data-testid="mapa-bairro-nome"/);
  assert.doesNotMatch(resumo, /absolute left-3 top-3/);
  assert.match(etapa, /export const PLACEHOLDER_COMPLEMENTO = "Bloco, apartamento, casa ou referência";/);
  assert.match(etapa, /placeholder=\{PLACEHOLDER_COMPLEMENTO\}/);
  assert.doesNotMatch(etapa, /Apto 101/);
});

test("E104 (laboratório): o preço sugerido é pedido nos Detalhes e de novo no Preço — avançar rápido não perde a sugestão", () => {
  const pagina = ler("app/(dashboard)/dashboard/imoveis/novo/page.tsx");
  assert.match(pagina, /if \(\(step !== ETAPA\.detalhes && step !== ETAPA\.preco\) \|\| !city\.trim\(\)\) return;\s*let alive = true;\s*precoDaRegiao\(/);
  // E1322: a sugestão nunca escreve o preço (antes: só quando vazio) — fica ao lado, com "Usar a sugestão".
  assert.doesNotMatch(pagina, /setMonthlyPrice\(String\(r\.valor\)\)/, "a sugestão não escreve o preço");
  assert.match(pagina, /setPrecoRegiao\(r\);/);
});
