import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { EstadoIdentidade } from "../identidade/estado.ts";
import {
  HREF_DOCUMENTOS_E_VERIFICACAO,
  TITULO_DOCUMENTOS_E_VERIFICACAO,
  documentoQueFalta,
  linhaDaIdentidade,
  linhaDoDocumentoDaCasa,
  porQuePedimos,
} from "./documentos-e-verificacao.ts";

/*
  Menu, tela 12 (mockup menu-destinos-celular.html, ramo mockups): Conta › Documentos e verificação. A identidade (a fonte
  única, estadoIdentidadeDe) e o documento de cada casa (o "Documento do imóvel aprovado" da prontidão:
  qualification_checklists pela regra única statusPorImovel), com o estado de cada um. Só o que é verdade hoje: a
  matrícula é opcional (MATRICULA_OBRIGATORIA desligada) e não entra; o documento do imóvel é obrigatório para publicar.
  Roda: node --test --experimental-strip-types src/lib/conta/documentos-e-verificacao.test.ts
*/
const ler = (p: string) => readFileSync(p, "utf8");
const ident = (o: Partial<EstadoIdentidade>): EstadoIdentidade => ({ estado: "em_breve", texto: "", validoAte: null, vencidaEm: null, acao: null, ...o });
const CASA = { id: "c1", titulo: "Casa do Tibery" };

test("DV-1: o documento de cada casa, pelos quatro estados da regra única", () => {
  const ok = linhaDoDocumentoDaCasa(CASA, "approved");
  assert.deepEqual([ok.estado, ok.detalhe, ok.tom, ok.href], ["Em dia", "recebido e conferido", "ok", null]);
  const an = linhaDoDocumentoDaCasa(CASA, "pending");
  assert.deepEqual([an.estado, an.tom, an.href], ["Em análise", "neutro", null]);
  assert.match(an.detalhe, /equipe/);
  const falta = linhaDoDocumentoDaCasa(CASA, "none");
  assert.deepEqual([falta.estado, falta.detalhe, falta.tom], ["Falta enviar", "o cadastro pede este documento para publicar", "atencao"]);
  assert.equal(falta.href, "/dashboard/imoveis/novo?draft=c1&etapa=9");
  const rec = linhaDoDocumentoDaCasa(CASA, "rejected");
  assert.deepEqual([rec.estado, rec.tom, rec.href], ["Envie de novo", "atencao", "/dashboard/imoveis/novo?draft=c1&etapa=9"]);
  // Sem linha nenhuma na tabela é "ainda não enviado" (o none da regra única), nunca "Em dia".
  assert.equal(linhaDoDocumentoDaCasa(CASA, undefined).estado, "Falta enviar");
  assert.equal(linhaDoDocumentoDaCasa(CASA, "approved").titulo, "Documento: Casa do Tibery");
  assert.equal(linhaDoDocumentoDaCasa({ id: "a b", titulo: "  " }, "none").titulo, "Documento: seu imóvel");
  assert.equal(linhaDoDocumentoDaCasa({ id: "a b", titulo: "" }, "none").href, "/dashboard/imoveis/novo?draft=a%20b&etapa=9");
});

test("DV-2: a identidade pela fonte única, sem prometer o que não existe", () => {
  const conf = linhaDaIdentidade(ident({ estado: "confirmada", validoAte: "2027-11-18T12:00:00Z" }));
  assert.deepEqual([conf.estado, conf.tom], ["Confirmada", "ok"]);
  assert.equal(conf.detalhe, "documento e selfie conferidos · válida até 18/11/2027");
  const venc = linhaDaIdentidade(ident({ estado: "vencida", texto: "Identidade vencida em 01/01/2026 · Confirmar de novo", acao: { texto: "Confirmar de novo", href: "/dashboard/verificacao" } }));
  assert.deepEqual([venc.estado, venc.tom, venc.href], ["Vencida", "atencao", "/dashboard/verificacao"]);
  assert.deepEqual([linhaDaIdentidade(ident({ estado: "conferida_equipe" })).estado, linhaDaIdentidade(ident({ estado: "conferida_equipe" })).detalhe], ["Conferida", "pela equipe da Viva"]);
  // Conta real sem a confirmação com documento e selfie aberta (em_breve): nada de "Confirmada", nada travado.
  const breve = linhaDaIdentidade(ident({ estado: "em_breve" }));
  assert.deepEqual([breve.estado, breve.tom, breve.href], ["Por confirmar", "neutro", null]);
  assert.match(breve.detalhe, /nada fica travado/);
  assert.equal(linhaDaIdentidade(ident({ estado: "simulavel", acao: { texto: "Verificar", href: "/dashboard/verificacao" } })).href, "/dashboard/verificacao");
  // A leitura que falhou não vira "por confirmar".
  for (const l of [linhaDaIdentidade(null), linhaDaIdentidade(ident({ estado: "indisponivel" }))]) {
    assert.deepEqual([l.estado, l.tom], ["Não foi possível ler agora", "neutro"]);
  }
});

test("DV-3: o botão leva ao primeiro documento que falta; sem falta, não há botão", () => {
  const linhas = [linhaDoDocumentoDaCasa({ id: "a", titulo: "A" }, "approved"), linhaDoDocumentoDaCasa({ id: "b", titulo: "B" }, "pending"), linhaDoDocumentoDaCasa({ id: "c", titulo: "C" }, "rejected"), linhaDoDocumentoDaCasa({ id: "d", titulo: "D" }, "none")];
  assert.equal(documentoQueFalta(linhas), "/dashboard/imoveis/novo?draft=c&etapa=9");
  assert.equal(documentoQueFalta(linhas.slice(0, 2)), null);
  assert.equal(documentoQueFalta([]), null);
});

test("DV-4: Por que pedimos — a casa só para quem tem casa", () => {
  assert.match(porQuePedimos(true), /selo no seu perfil/);
  assert.match(porQuePedimos(true), /sem ele aprovado, a casa não é publicada/);
  assert.doesNotMatch(porQuePedimos(false), /casa/);
});

test("DV-5: a tela 12 é a rota do mapa, sai das lacunas, e a folha do menu tem o nome da página", () => {
  const menu = ler("src/lib/menu-unico/menu-unico.ts");
  assert.equal(HREF_DOCUMENTOS_E_VERIFICACAO, "/dashboard/conta/documentos-e-verificacao");
  assert.equal(TITULO_DOCUMENTOS_E_VERIFICACAO, "Documentos e verificação");
  assert.match(menu, /documentosEVerificacao: HREF_DOCUMENTOS_E_VERIFICACAO, \/\/ 12/);
  assert.doesNotMatch(menu, /\{ tela: 12,/);
  assert.match(menu, /\{ id: "documentos-e-verificacao", rotulo: TITULO_DOCUMENTOS_E_VERIFICACAO, href: D\.documentosEVerificacao \}/);
});

test("DV-6: a página lê pela regra única e mostra cada linha, o botão e o porquê", () => {
  const p = ler("src/app/(dashboard)/dashboard/conta/documentos-e-verificacao/page.tsx");
  assert.match(p, /<CascaConta ativo="seguranca" titulo=\{TITULO_DOCUMENTOS_E_VERIFICACAO\}/);
  assert.match(p, /await documentosDaConta\(\)/);
  assert.match(p, /<Linha linha=\{d\.identidade\} testid="documentos-identidade" \/>/);
  assert.match(p, /<Linha key=\{`\$\{c\.titulo\}-\$\{i\}`\} linha=\{c\} testid="documentos-casa" \/>/);
  assert.match(p, /data-testid=\{testid\} data-tom=\{linha\.tom\}/);
  assert.match(p, /data-testid="documentos-enviar"/);
  assert.match(p, /data-testid="documentos-por-que"/);
  assert.match(p, /data-testid="documentos-casas-falha"/);
  const d = ler("src/lib/data/documentos-e-verificacao.ts");
  assert.match(d, /statusPorImovel\(/);
  assert.match(d, /estadoIdentidade\(admin, user\.id\)/);
  assert.match(d, /\.from\("qualification_checklists"\)\.select\("property_id, document_status, created_at"\)\.eq\("owner_id", user\.id\)/);
});

test("DV-7: a faixa do app diz o nome da tela, não o \"Conta\" genérico", async () => {
  const { tituloDaTelaApp } = await import("../nav-mobile.ts");
  assert.equal(tituloDaTelaApp(HREF_DOCUMENTOS_E_VERIFICACAO), TITULO_DOCUMENTOS_E_VERIFICACAO);
  assert.equal(tituloDaTelaApp("/dashboard/conta/seguranca"), "Senha e segurança");
});
