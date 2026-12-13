/*
  E242 (guarda permanente): no cadastro, entre o selo ("Anunciar imóvel" / "Editar anúncio", com o estado do salvamento
  na mesma linha) e o título do passo só pode existir o próprio título — nenhum link, botão ou bloco no meio. O
  "Ver no tamanho real" mora no cartão da prévia, embaixo da foto (computador), e no fim do passo (celular).
  Roda: node --test src/lib/anuncio/e242-selo-titulo.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const ler = (p: string) => readFileSync(p, "utf8");
const NOVO = ler("src/app/(dashboard)/dashboard/imoveis/novo/page.tsx");
const PREVIA = ler("src/app/(dashboard)/dashboard/imoveis/novo/previa-anuncio.tsx");
const REVISAR = ler("src/app/(dashboard)/dashboard/imoveis/novo/etapa-revisar.tsx");

// E1328 (Cadastro v2, etapa C), mudança declarada: o selo "Anunciar imóvel"/"Editar anúncio" e o estado do salvamento
// saíram de cima do título (as capturas aprovadas abrem no título; o salvamento mora no rodapé). A regra do E242 fica
// mais forte: na coluna do formulário, nada antes do título.
test("E242/E1328: a coluna do formulário abre no título — sem selo, link ou botão antes dele", () => {
  // MUDANÇA DECLARADA (E1328, etapa D — Passo 5 em três partes, E1325): no Passo 5 o título é o cabeçalho do protótipo
  // (CabecalhoPasso: "Comodidades · N de 3" e a pergunta); nos outros, o h1 de sempre. Nada além disso antes.
  // MUDANÇA DECLARADA (E1328, etapa D — Passo 2): o Passo 2 também abre no cabeçalho do protótipo (a pergunta e a ajuda).
  // MUDANÇA DECLARADA (E1328, etapa D — Passo 9): o Passo 9 também (a pergunta, sem ajuda).
  // MUDANÇA DECLARADA (E1328, etapa D — Passo 10): o Passo 10 também (a pergunta, sem ajuda).
  // MUDANÇA DECLARADA (E1328, etapa D — Passo 1): o Passo 1 também, o primeiro ramo (a pergunta e a ajuda).
  // MUDANÇA DECLARADA (E1328, etapa D — Passo 3): o Passo 3 também (a pergunta e a ajuda do endereço exato).
  // MUDANÇA DECLARADA (E1328, etapa D — Passo 4): o Passo 4 também (a pergunta e a ajuda), depois do Passo 3.
  // MUDANÇA DECLARADA (E1328, etapa D — Passo 6): o Passo 6 também (a pergunta, sem ajuda), depois do Passo 4.
  // MUDANÇA DECLARADA (E1328, etapa D — Passo 7): o Passo 7 também (a pergunta e a ajuda), depois do Passo 6.
  // ASSERÇÃO ALTERADA (MUDANÇA DECLARADA, ORDEM-DUET-2330 — Passo 8): o Passo 8 também (a pergunta e a ajuda), depois do
  // Passo 7; era o h1 antigo com o subtítulo. Só desenho: o título é o mesmo ("Quanto custa por mês?").
  // Asserção alterada (E1436 fatia 1, 11/12): um cabeçalho só para as 10 etapas, o do mockup e1436 (o título e o
  // porquê de ETAPAS_E1436); a cadeia de cabeçalhos por passo saiu. Nada antes dele na coluna.
  const i = NOVO.indexOf('data-testid="novo-coluna-form"');
  const c = NOVO.indexOf("<CabecalhoPasso", i);
  const j = NOVO.indexOf('testidPergunta="passo-titulo"', i);
  assert.ok(i > 0 && c > i && j > c, "coluna antes do título");
  const antes = fonteSemComentarios(NOVO.slice(NOVO.indexOf(">", i) + 1, c)).trim();
  assert.equal(antes, "", `algo antes do título: ${antes.slice(0, 80)}`);
  assert.match(
    fonteSemComentarios(NOVO.slice(c, j + 40)),
  // Asserção alterada (E1436 fatia central, 13/12: o Passo 4 é uma tela só; o subtítulo "Comodidades · N de 3" morreu): subtitulo={null}.
    /^<CabecalhoPasso\s+subtitulo=\{null\}\s+pergunta=\{ETAPAS_E1436\[pos\]\.titulo\}\s+ajuda=\{ETAPAS_E1436\[pos\]\.porque\}\s+testidPergunta="passo-titulo"/,
  );
  assert.doesNotMatch(NOVO, /data-testid="cadastro-linha-selo"|data-testid="cadastro-modo"/);
});

test("E242: 'Ver no tamanho real' no cartão da prévia, embaixo da foto (computador), e no fim do passo (celular)", () => {
  // Cartão lateral: logo depois do bloco da foto, antes do título do cartão.
  // Asserção alterada (cadastro v2 Lote 2, 11/12): o título com a classe do protótipo (text-lg, sem font-title); a estrutura é a mesma.
  assert.match(PREVIA, /<\/div>\n\s*\{p\.tamanhoReal\}\n\s*<p className="mt-4 text-lg font-semibold text-ink" data-testid="previa-titulo">/);
  // MUDANÇA DECLARADA (E1328, etapa C e etapa D — Passo 10): no celular, o botão mora na folha do "Ver prévia" (a
  // mesma prévia), um bloco só, depois do conteúdo do passo e escondido no computador; o cartão da Revisão (agora no
  // grupo fechado "Como fica o anúncio") não repete o botão.
  assert.doesNotMatch(REVISAR, /tamanhoReal/);
  assert.equal((NOVO.match(/data-testid="previa-ver-passo"/g) ?? []).length, 1);
  assert.ok(NOVO.indexOf('data-testid="previa-ver-passo"') > NOVO.indexOf('data-testid="fotos-reorganizar"'), "no fim do passo");
  assert.ok(NOVO.indexOf('data-testid="previa-ver-passo"') < NOVO.indexOf('data-testid="novo-resumo"'), "antes da coluna lateral");
});
