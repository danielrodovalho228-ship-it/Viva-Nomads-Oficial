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
  const i = NOVO.indexOf('data-testid="novo-coluna-form"');
  const c = NOVO.indexOf("<CabecalhoPasso", i);
  const j = NOVO.indexOf('data-testid="passo-titulo"', i);
  assert.ok(i > 0 && c > i && j > c, "coluna antes do título");
  const antes = fonteSemComentarios(NOVO.slice(NOVO.indexOf(">", i) + 1, c)).trim();
  assert.equal(antes, "{step === ETAPA.tipo ? (", `algo antes do título: ${antes.slice(0, 80)}`);
  assert.match(
    fonteSemComentarios(NOVO.slice(c, j + 40)),
    /^<CabecalhoPasso pergunta=\{PERGUNTA\[1\]\} ajuda=\{AJUDA\[1\]\} testidPergunta="passo-titulo" \/>\s*\) : step === ETAPA\.comodidades \? \(\s*<CabecalhoPasso subtitulo=\{COMODIDADES\.parte\(parteComodidades\)\} pergunta=\{meta\.title\} testidPergunta="passo-titulo" \/>\s*\) : step === ETAPA\.revisao \? \(\s*<CabecalhoPasso pergunta=\{PERGUNTA\[10\]\} testidPergunta="passo-titulo" \/>\s*\) : step === ETAPA\.disponibilidade \? \(\s*<CabecalhoPasso pergunta=\{PERGUNTA\[9\]\} testidPergunta="passo-titulo" \/>\s*\) : step === ETAPA\.endereco \? \(\s*<CabecalhoPasso pergunta=\{PERGUNTA\[3\]\} ajuda=\{AJUDA\[3\]\} testidPergunta="passo-titulo" \/>\s*\) : step === ETAPA\.detalhes \? \(\s*<CabecalhoPasso pergunta=\{PERGUNTA\[4\]\} ajuda=\{AJUDA\[4\]\} testidPergunta="passo-titulo" \/>\s*\) : step === ETAPA\.regras \? \(\s*<CabecalhoPasso pergunta=\{PERGUNTA\[6\]\} testidPergunta="passo-titulo" \/>\s*\) : step === ETAPA\.descricao \? \(\s*<CabecalhoPasso pergunta=\{PERGUNTA\[7\]\} ajuda=\{AJUDA\[7\]\} testidPergunta="passo-titulo" \/>\s*\) : step === ETAPA\.preco \? \(\s*<CabecalhoPasso pergunta=\{PERGUNTA\[8\]\} ajuda=\{AJUDA\[8\]\} testidPergunta="passo-titulo" \/>\s*\) : step === ETAPA\.fotos \? \(\s*<CabecalhoPasso pergunta=\{PERGUNTA\[2\]\} ajuda=\{AJUDA\[2\]\} testidPergunta="passo-titulo" \/>\s*\) : \(\s*<>\s*<h1 className=\{TITULO_PASSO_CADASTRO\} data-testid="passo-titulo">/,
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
