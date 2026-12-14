/*
  E608: nenhum campo dos Passos 1–5 dizia que era obrigatório — a obrigatoriedade só se descobria pelo "Continuar"
  esmaecido ou pelo "Falta para publicar" da listagem, longe de onde se preenche. Agora cada obrigatório da prontidão
  nos Passos 2–5 tem o asterisco (com "obrigatório para publicar" para o leitor de tela) e o passo diz o que ele quer
  dizer. O Passo 1 (tipo) não tem obrigatório na prontidão.
  Roda: node --test src/lib/anuncio/e608-obrigatorios-marcados.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (p: string) => readFileSync(p, "utf8");
const D = "src/app/(dashboard)/dashboard/imoveis/novo/";

test("E608: a marca é visível e acessível; a legenda diz o que ela quer dizer", () => {
  const m = ler("src/components/anuncio/marca-obrigatorio.tsx");
  assert.match(m, /aria-hidden className="ml-1 font-semibold text-red-700">\s*\*/);
  assert.match(m, /\(obrigatório para publicar\)/);
  assert.match(m, /LEGENDA_OBRIGATORIO = "Campos com \* são obrigatórios para publicar\."/);
  const pagina = ler(D + "page.tsx");
  // MUDANÇA DECLARADA (E1328, etapa D — Passo 5 em três partes, E1325, e regra W-1): a legenda vale nos Passos 2 a 4 sob o
  // título; no Passo 5 o cabeçalho é o do protótipo, e a legenda vai junto da internet e da privacidade (5.2), na vista
  // partilhada com o protótipo (ObrigatoriosVista).
  // MUDANÇA DECLARADA (E1328, etapa D — Passo 2 do protótipo): no Passo 2 o mínimo diz-se no contador ("N de 8 mínimas")
  // e em "Para publicar, falta:", como no desenho aprovado; a legenda fica nos Passos 3 e 4.
  // MUDANÇA DECLARADA (E1328, etapa D — Passo 3 do protótipo): o desenho do endereço também não tem legenda nem asterisco.
  // MUDANÇA DECLARADA (E1328, etapa D — Passo 4 do protótipo): o dos detalhes também não; a página já não tem a legenda.
  assert.doesNotMatch(pagina, /<LegendaObrigatorio/);
  // Asserção alterada (E1436 fatia central, 13/12: o Passo 4 é uma tela só, na ordem do mockup e1436): os obrigatórios na secção v2-parte-2, à vista.
  assert.match(pagina, /data-testid="v2-parte-2">[\s\S]{0,3000}<ObrigatoriosVista/);
  // MUDANÇA DECLARADA (E1328, etapa D — decisão do coordenador no #4425): a ficha entra entre a privacidade e a legenda (os três obrigatórios da 5.2, abertos).
  assert.match(ler("src/components/cadastro-v2/etapa-comodidades.tsx"), /<PrivacidadeCampos valor=\{p\.privacidade\} onChange=\{p\.aoPrivacidade\} obrigatorio \/>\s*<\/div>\s*<div [^>]*data-testid="v2-ficha">\s*<FichaDentroCampos[^>]*\/>\s*<\/div>\s*<LegendaObrigatorio \/>/);
});

test("E608: Passo 2 — as 8 fotos", () => {
  // MUDANÇA DECLARADA (E1328, etapa D — Passo 2 do protótipo): sem asterisco; o contador da vista diz "N de 8 mínimas".
  assert.match(ler("src/lib/prototipos/cadastro/textos.ts"), /contador: \(n: number, minimo: number\) => `\$\{n\} de \$\{minimo\} mínimas`/);
  assert.match(ler("src/components/cadastro-v2/etapa-fotos.tsx"), /data-testid="v2-fotos-contador"/);
});

test("E608: Passo 3 — MUDANÇA DECLARADA (E1328, etapa D): sem asterisco; o Continuar segue recusando rua, número, bairro e cidade vazios", () => {
  const e = ler(D + "etapa-onde-fica.tsx");
  assert.doesNotMatch(e.slice(e.indexOf("export function EtapaOndeFica"), e.indexOf("export function AtalhoMatricula")), /obrigatorio|MarcaObrigatorio/);
  const pagina = ler(D + "page.tsx");
  for (const r of [/e\.rua = "Informe a rua\."/, /e\.numero = ERRO_DA_ETAPA\[3\]\.mensagem/, /e\.bairro = "Informe o bairro\."/, /e\.cidade = "Informe a cidade\."/]) assert.match(pagina, r);
});

test("E608: Passo 4 — MUDANÇA DECLARADA (E1328, etapa D): sem asterisco; o Continuar segue recusando banheiros, área e pessoas vazios (não quartos nem vagas)", () => {
  const e = ler(D + "etapa-detalhes.tsx") + ler("src/components/cadastro-v2/etapa-detalhes.tsx");
  assert.doesNotMatch(e, /obrigatorio|MarcaObrigatorio/);
  const pagina = ler(D + "page.tsx");
  const v = pagina.slice(pagina.indexOf("if (s === ETAPA.detalhes) {"), pagina.indexOf("if (s === ETAPA.descricao"));
  for (const r of [/e\.banheiros = /, /e\.area = ERRO_DA_ETAPA\[4\]\.mensagem/, /e\.capacidade = /]) assert.match(v, r);
  assert.doesNotMatch(v, /bedrooms|parkingSpots/);
});

test("E608: Passo 5 — internet, câmeras e padrão mínimo; a internet deixa de dizer '(opcional)' no anúncio novo", () => {
  const e = ler(D + "etapa-encontramos.tsx");
  assert.match(e, /mbpsObrigatorio=\{!p\.editando\}/);
  assert.match(e, /PrivacidadeCampos valor=\{p\.privacidade\} onChange=\{p\.setPrivacidade\} obrigatorio=\{!p\.editando\}/);
  const b = ler("src/components/anuncio/blocos-cadastro.tsx");
  assert.doesNotMatch(b, /Velocidade da internet informada \(opcional\)/);
  assert.match(b, /mbpsObrigatorio \? <MarcaObrigatorio \/> : <span className="text-muted"> \(opcional\)<\/span>/);
  // MUDANÇA DECLARADA (E1328, etapa D — Passo 5 em três partes, E1325): o padrão mínimo diz que é exigido com a frase do
  // coordenador ("Estes itens são exigidos para publicar."), na vista do protótipo — sem asterisco.
  assert.match(ler(D + "page.tsx"), /<PadraoMinimoVista\b/);
  assert.match(ler("src/components/cadastro-v2/etapa-comodidades.tsx"), /<p className="text-sm text-ink">\{COMODIDADES\.exigidos\}<\/p>/);
});
