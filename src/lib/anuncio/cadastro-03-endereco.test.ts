/*
  Cadastro 03: Endereço. Roda: node --test src/lib/anuncio/cadastro-03-endereco.test.ts
  MUDANÇA DECLARADA (E1328, etapa D — Passo 3 do protótipo aprovado): o mockup cadastro-imovel-03 deu lugar ao desenho
  aprovado (EnderecoVista; e1328-etapa-d-passo3.test.ts prende a fiação). Saíram o resumo "Endereço completo", o "Mapa do
  bairro" com o nome do bairro, a caixa do aviso de privacidade (a ajuda da etapa diz o mesmo), o "Confira…", as
  etiquetas, o cartão branco do E104 e os exemplos dentro dos campos. Fica o que o E104 decidiu sobre o que mora aqui.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const ler = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const etapa = ler("app/(dashboard)/dashboard/imoveis/novo/etapa-onde-fica.tsx");

test("o resumo e o mapa do bairro saíram; a privacidade é a ajuda da etapa; textos sem vocabulário proibido", () => {
  assert.ok(!existsSync(new URL("../../app/(dashboard)/dashboard/imoveis/novo/resumo-endereco.tsx", import.meta.url)), "o resumo do mockup 03 saiu");
  assert.doesNotMatch(etapa, /ResumoEndereco|endereco-privacidade|Mapa do bairro|Confira se o endereço/);
  // E1432: a privacidade é o aviso que abre a etapa (aviso-endereco-protegido) e a vista pública; a ajuda diz o que fazer.
  // Asserção alterada (Dúvida 9 do #4699, opção (a) do Gerente, 13/12): a ajuda do Passo 3 do protótipo é o porquê aprovado
  // do E1436, como no real. Antes: /3: AJUDA_ENDERECO,/.
  assert.match(ler("lib/prototipos/cadastro/textos.ts"), /3: PORQUE_ENDERECO,/);
  assert.match(ler("lib/cadastro-v2/moldura.ts"), /FRASE_ENDERECO_EXATO = "O endereço exato só aparece depois que você aceita a candidatura ou confirma uma visita presencial\.";/);
  for (const t of [etapa, ler("components/cadastro-v2/etapa-endereco.tsx")]) assert.doesNotMatch(t, /h[oó]spede|reserva|temporada|check-in/i);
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
  // Asserção alterada (E1436 fatia 1, 11/12): quem opera e o documento saem da Revisão para a etapa Documentos e confiança (Passo 9); o endereço continua só endereço.
  assert.match(ler("app/(dashboard)/dashboard/imoveis/novo/etapa-documentos.tsx"), /operacoes=\{OPERACOES\}[\s\S]*juntoOperacao=\{p\.documentoOperacao\}/);
  assert.match(ler("lib/anuncio/prontidao.ts"), /key: "documento"[^\n]*etapa: ETAPA\.documentos/);
});

test("E1328 (Passo 3): sem o cartão branco do E104; nenhum exemplo dentro dos campos", () => {
  const pagina = ler("app/(dashboard)/dashboard/imoveis/novo/page.tsx");
  assert.doesNotMatch(pagina, /step === ETAPA\.endereco && "rounded-xl border border-line bg-white p-4 sm:p-8"/);
  assert.match(ler("components/layout/moldura-assistente.tsx"), /flex min-h-screen w-full flex-col bg-surface-2/);
  assert.doesNotMatch(etapa, /PLACEHOLDER_COMPLEMENTO|placeholder=/);
  assert.doesNotMatch(etapa, /Apto 101/);
});

test("E104 (laboratório): o preço sugerido é pedido nos Detalhes e de novo no Preço — avançar rápido não perde a sugestão", () => {
  const pagina = ler("app/(dashboard)/dashboard/imoveis/novo/page.tsx");
  assert.match(pagina, /if \(\(step !== ETAPA\.detalhes && step !== ETAPA\.preco\) \|\| !city\.trim\(\)\) return;\s*let alive = true;\s*precoDaRegiao\(/);
  // E1322: a sugestão nunca escreve o preço (antes: só quando vazio) — fica ao lado, com "Usar a sugestão".
  assert.doesNotMatch(pagina, /setMonthlyPrice\(String\(r\.valor\)\)/, "a sugestão não escreve o preço");
  assert.match(pagina, /setPrecoRegiao\(r\);/);
});
