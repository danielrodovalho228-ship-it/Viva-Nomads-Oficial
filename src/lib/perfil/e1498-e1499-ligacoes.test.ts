/*
  E1498/E1499 — as ligações: cada sítio lê os números e as frases das fontes únicas (numeros-de-confianca.ts,
  selos-explicados.ts, confianca-do-perfil.ts), sem conta paralela, e a cerca vale em todos.
   • Estadias: só o estado "concluido"; ninguém lê mais a estadias_concluidas do 0149 (que somava os "encerrado_*").
   • Espelho, candidatura (lista e perfil do candidato), cartão e faixa do proprietário no anúncio, página pública do
     proprietário: os selos passam por selosExplicados (a frase e a trava) e o toque é o ComExplicacao.
  A prova no ecrã é o t2506.
  Roda: node --test src/lib/perfil/e1498-e1499-ligacoes.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8"));

test("E1498: a leitura dos contratos filtra só o estado concluido, nas duas pontas (morador e proprietário)", () => {
  const s = ler("src/lib/data/confianca-do-perfil.ts");
  assert.equal((s.match(/\.eq\("status", STATUS_ESTADIA_CONCLUIDA\)/g) ?? []).length, 2);
  assert.match(s, /\.in\("tenant_id", lista\)/);
  assert.match(s, /properties!inner\(owner_id\)/);
  assert.doesNotMatch(s, /encerrado/);
  assert.match(s, /prazo_total_dias/);
});

test("E1498: ninguém mostra mais a contagem do 0149 (estadiasConcluidas / estadias_concluidas) fora do exemplo", () => {
  for (const f of [
    "src/components/property/owner-card.tsx",
    "src/app/(public)/proprietario/[id]/page.tsx",
    "src/lib/data/perfil-proprietario.ts",
    "src/components/account/seu-perfil-publico.tsx",
  ]) {
    const s = ler(f);
    const real = f.endsWith("owner-card.tsx") ? s.slice(s.indexOf("} else {")) : s;
    assert.doesNotMatch(real, /estadiasConcluidas|l\.estadias_concluidas/, f);
  }
});

test("E1498: o cartão do anúncio, a candidatura e o espelho usam as funções da fonte única", () => {
  const card = ler("src/components/property/owner-card.tsx");
  assert.match(card, /linhaResumoAnuncio\(\{ numeros: proprietario\.numeros, reputacao: proprietario\.reputacao, desde \}\)/);
  assert.match(card, /data-testid="proprietario-resumo"/);
  // A cerca: com o resumo, o "Na Viva desde" não se repete; sem ele, fica.
  assert.match(card, /if \(desdeTxt && !resumo\)/);
  const leads = ler("src/lib/data/leads.ts");
  assert.match(leads, /numerosDeConfianca\(admin, tenantIds, "morador"\)/);
  assert.match(leads, /resumo: linhaResumoCandidatura\(\{ numeros: numeros\?\.get\(r\.tenant_id\), reputacao: cartao\.reputacao \}\)/);
  for (const f of ["src/app/(dashboard)/dashboard/leads/leads-client.tsx", "src/app/(dashboard)/dashboard/leads/[id]/page.tsx"]) {
    const s = ler(f);
    assert.match(s, /l\.resumo &&/, f);
    assert.match(s, /<ComExplicacao frase=\{l\.frasesSelos\?\.\[/, f);
  }
  // Asserção alterada (DP-1, opção A — decisão do coordenador, 16/12): o espelho mostra UMA lista, a do modo ativo
  // (NumerosDoModo), e ela continua a sair da fonte única: reputacaoDoModo → numerosDoPapel → numerosVisiveis.
  const espelho = ler("src/components/account/seu-perfil-publico.tsx");
  assert.match(espelho, /<NumerosDoModo \/>/);
  const doModo = ler("src/components/account/reputacao-do-modo.tsx");
  assert.match(doModo, /reputacaoDoModo\(modo, fatos\)/);
  // Asserção alterada (a regra dos três papéis — decisão do coordenador, 16/12): a fonte é numerosDoPapel (nunca lista
  // vazia), o cartão mostra a frase do papel que ela devolve, e a falha continua a não virar "sem estadias".
  assert.match(doModo, /\{r\.arranque\}/);
  assert.match(ler("src/lib/perfil/reputacao-do-modo.ts"), /numerosDoPapel\(\{/);
  const fonteUnica = ler("src/lib/perfil/numeros-de-confianca.ts");
  assert.match(fonteUnica, /pecas = numerosVisiveis\(e\);/);
  // O arranque a frio só quando a leitura respondeu (numeros não-null): a falha não vira "sem estadias".
  assert.match(fonteUnica, /leu = !!e\.numeros;/);
  assert.match(fonteUnica, /return leu \? \{ estado: "arranque", frase: ARRANQUE_A_FRIO_DO_PAPEL\[e\.papel\] \} : \{ estado: "sem-leitura" \};/);
  const acoes = ler("src/lib/data/papeis-actions.ts");
  assert.match(acoes, /numerosDeConfianca\(admin, \[user\.id\], "morador"\)/);
  assert.match(acoes, /avaliacoes: rep \?\? \{ media: 0, n: 0 \}/);
});

test("E1499: todos os sítios com selos passam por selosExplicados e o toque é o ComExplicacao", () => {
  for (const [f, chamada] of [
    ["src/components/property/owner-card.tsx", /selosExplicados\(proprietario\.selos, \{ \.\.\.proprietario\.fatosSelos, documentoImovel \}\)/],
    ["src/components/property/faixa-proprietario.tsx", /selosExplicados\(real!\.selos, real!\.fatosSelos\)/],
    ["src/app/(public)/proprietario/[id]/page.tsx", /selosExplicados\(p\.selos, p\.fatosSelos\)/],
    ["src/components/account/seu-perfil-publico.tsx", /selosExplicados\(p\.selos, p\.fatosSelos \?\? \{\}\)/],
    ["src/lib/data/leads.ts", /selosExplicados\(cartao\.selos, fatosSelos\.get\(r\.tenant_id\) \?\? \{\}\)/],
  ] as const) {
    assert.match(ler(f), chamada, f);
  }
  for (const f of [
    "src/components/property/owner-card.tsx",
    "src/components/property/faixa-proprietario.tsx",
    "src/app/(public)/proprietario/[id]/page.tsx",
    "src/components/account/seu-perfil-publico.tsx",
  ]) {
    assert.match(ler(f), /<ComExplicacao (?:key=\{[^}]+\} )?frase=\{(?:frase|s\.frase)\}>/, f);
  }
  // O selo do documento do imóvel: a leitura do documento VIGENTE (a regra única) chega ao cartão pela página.
  // Asserção alterada (página nova do anúncio, fatia 3): a leitura dos dados saiu da page.tsx para lib/data/dados-do-anuncio.ts, a função partilhada pelas duas páginas; a trava lê as duas.
  assert.match((ler("src/app/(public)/imoveis/[id]/page.tsx") + ler("src/lib/data/dados-do-anuncio.ts")), /documentoDoImovelParaSelo\(property\.id\)/);
  assert.match(ler("src/app/(public)/imoveis/[id]/property-detail.tsx"), /documentoImovel=\{documentoImovel\}/);
  const servidor = ler("src/lib/data/confianca-do-perfil.ts");
  assert.match(servidor, /estadoDocumentos\(/);
  assert.match(servidor, /\.vigente/);
  assert.match(servidor, /tipoDaConferencia\(v\.conferencia\)/);
});

test("E1499: o toque é acessível — botão com aria-expanded e aria-controls, a frase escondida até o toque", () => {
  const s = ler("src/components/confianca/com-explicacao.tsx");
  assert.match(s, /<button\s+type="button"\s+aria-expanded=\{aberto\}\s+aria-controls=\{id\}/);
  assert.match(s, /hidden=\{!aberto\}/);
  assert.match(s, /min-h-11/);
  // Asserção alterada (Pista 4, EX-1, veredito 7745214443: sem frase o selo ganha a caixa de linha do botão; o que se
  // trava aqui continua a ser "sem frase, não há botão").
  const semFrase = s.match(/if \(!frase\) return ([\s\S]*?);\n/);
  assert.ok(semFrase, "o retorno sem frase existe");
  assert.doesNotMatch(semFrase![1], /<button|onClick|aria-expanded/);
});

// EX-1 (Pista 4, veredito 7745214443): o selo sem frase ficava 12 px acima dos selos com toque na mesma linha (o botão
// centra o texto em 44 px; o texto solto alinha ao topo). O selo sem frase leva a mesma caixa (min-h-11 items-center)
// que o botão, para o texto de todos ficar na mesma linha. A prova no ecrã é o t2506 (o top do texto de cada selo).
test("E1499 (EX-1): o selo sem frase tem a mesma caixa de linha do botão (min-h-11 items-center), não o texto solto", () => {
  const s = ler("src/components/confianca/com-explicacao.tsx");
  const semFrase = s.match(/if \(!frase\) return ([\s\S]*?);\n/);
  assert.ok(semFrase, "o retorno sem frase existe");
  assert.doesNotMatch(semFrase![1], /^<>\{children\}<\/>$/, "sem frase não pode devolver o texto solto");
  for (const classe of ["min-h-11", "items-center"]) {
    assert.match(semFrase![1], new RegExp(`className="[^"]*\\b${classe}\\b`), `sem frase: ${classe}`);
    assert.match(s, new RegExp(`<button[\\s\\S]*?className="[^"]*\\b${classe}\\b`), `botão: ${classe}`);
  }
});

// EX-1b (Pista 4, veredito 7746555807): com a frase de um selo aberta, a linha cresce e esticava (ou centrava) os
// vizinhos; o selo sem frase descia 18 px. Cada selo alinha ao topo da sua linha (self-start), com a caixa de 44 px,
// tanto o simples como o botão; na lista da candidatura, os itens da linha (li) alinham ao topo quando há selos.
test("E1499 (EX-1b): o selo (simples e com toque) alinha ao topo da linha, também com a frase aberta", () => {
  const s = ler("src/components/confianca/com-explicacao.tsx");
  const semFrase = s.match(/if \(!frase\) return ([\s\S]*?);\n/)![1];
  assert.match(semFrase, /className="[^"]*\bself-start\b/, "o selo sem frase: self-start");
  assert.match(s, /<span className="[^"]*\bself-start\b[^"]*" data-testid=\{testid\}>/, "o invólucro do selo com toque: self-start");
  const lista = ler("src/app/(dashboard)/dashboard/leads/leads-client.tsx");
  const bloco = lista.slice(lista.indexOf('data-testid="candidato-sinais"'), lista.indexOf("</ul>", lista.indexOf('data-testid="candidato-sinais"')));
  assert.match(bloco, /<li key=\{x\} className="self-start">\s*<ComExplicacao/, "na lista, o li do selo alinha ao topo");
  assert.match(lista, /const alinharAoTopo = l\.selos\?\.length \? " min-h-11 self-start" : "";/, "reputação e sinais: a caixa de 44 px no topo, quando há selos");
  assert.equal((bloco.match(/className=\{`inline-flex items-center gap-1[^`]*\$\{alinharAoTopo\}`\}/g) ?? []).length, 2, "reputação e sinais usam o alinharAoTopo");
});

test("dias morados (16/12): todas as superfícies mudam juntas — uma leitura só, com o período e as chaves, nas duas pontas", () => {
  const s = ler("src/lib/data/confianca-do-perfil.ts");
  // As duas pontas (morador e proprietário) leem o período e somam pela mesma função, com a data das chaves da saída.
  assert.equal((s.match(/prazo_total_dias, periodo/g) ?? []).length, 2);
  assert.match(s, /from\("conferencias"\)\.select\("contrato_id, chaves_entregues_em"\)/);
  assert.match(s, /\.eq\("tipo", "saida"\)/);
  // Uma soma só, para as duas pontas (a mesma função, com as mesmas chaves).
  assert.equal((s.match(/somarEstadias\(/g) ?? []).length, 1);
  // E cada superfície pega os números desta leitura (nenhuma conta os dias por conta própria).
  for (const f of ["src/lib/data/perfil-proprietario.ts", "src/lib/data/leads.ts", "src/lib/data/papeis-actions.ts"]) {
    const x = ler(f);
    assert.match(x, /numerosDeConfianca\(admin, /, f);
    assert.doesNotMatch(x, /prazo_total_dias|chaves_entregues_em/, f);
  }
});
