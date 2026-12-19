import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dataIdentidade, type EstadoIdentidade } from "../identidade/estado.ts";
import {
  HREF_DOCUMENTOS_E_VERIFICACAO,
  NOTA_VERIFICACOES,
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
  // Asserção alterada (cura TD-4 da Pista 4, #4768): o nome da linha é o do mockup, "Documento da casa do Tibery" (antes,
  // "Documento: Casa do Tibery"). O tipo do imóvel no começo do título leva o artigo certo; outro nome vai com "de".
  assert.equal(linhaDoDocumentoDaCasa(CASA, "approved").titulo, "Documento da casa do Tibery");
  assert.equal(linhaDoDocumentoDaCasa({ id: "x", titulo: "Casa de Santa Mônica" }, "none").titulo, "Documento da casa de Santa Mônica");
  assert.equal(linhaDoDocumentoDaCasa({ id: "x", titulo: "Apto do Centro" }, "none").titulo, "Documento do apto do Centro");
  assert.equal(linhaDoDocumentoDaCasa({ id: "x", titulo: "Studio Jardim Finotti" }, "none").titulo, "Documento do studio Jardim Finotti");
  assert.equal(linhaDoDocumentoDaCasa({ id: "x", titulo: "Kitnet perto da UFU" }, "none").titulo, "Documento da kitnet perto da UFU");
  assert.equal(linhaDoDocumentoDaCasa({ id: "x", titulo: "Refúgio Verde" }, "none").titulo, "Documento de Refúgio Verde");
  assert.equal(linhaDoDocumentoDaCasa({ id: "x", titulo: "Casarão" }, "none").titulo, "Documento de Casarão");
  assert.equal(linhaDoDocumentoDaCasa({ id: "a b", titulo: "  " }, "none").titulo, "Documento do seu imóvel");
  for (const st of ["approved", "pending", "rejected", "none", undefined] as const) assert.equal(linhaDoDocumentoDaCasa(CASA, st).casa, true, String(st));
  assert.equal(linhaDaIdentidade(null).casa, false);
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
  // A identidade com caminho (vencida) não é "o documento que falta": o botão é só das casas.
  const vencida = linhaDaIdentidade(ident({ estado: "vencida", texto: "x", acao: { texto: "Confirmar de novo", href: "/dashboard/verificacao" } }));
  assert.equal(documentoQueFalta([vencida, ...linhas]), "/dashboard/imoveis/novo?draft=c&etapa=9");
  assert.equal(documentoQueFalta([vencida]), null);
  assert.equal(documentoQueFalta([]), null);
});

test("DV-4: Por que pedimos — a casa só para quem tem casa", () => {
  // Asserção alterada (item 54 (c), 19/12): sem a promessa do selo da identidade, que não sai em lado nenhum; a frase
  // diz que os documentos nunca aparecem e que só o selo do que a Viva conferiu aparece no perfil.
  assert.match(porQuePedimos(true), /^Os documentos nunca aparecem no seu perfil: só aparece o selo do que a Viva conferiu\./);
  assert.doesNotMatch(porQuePedimos(true), /identidade/);
  assert.match(porQuePedimos(true), /sem ele aprovado, a casa não é publicada/);
  assert.doesNotMatch(porQuePedimos(false), /casa/);
});

test("DV-5: a tela 12 é a rota do mapa, sai das lacunas, e a folha do menu tem o nome da página", () => {
  const menu = ler("src/lib/menu-unico/menu-unico.ts");
  assert.equal(HREF_DOCUMENTOS_E_VERIFICACAO, "/dashboard/conta/documentos-e-verificacao");
  // Asserção alterada (§34, PR de textos, 17/12): "Documentos e verificação" passa a "Documentos".
  assert.equal(TITULO_DOCUMENTOS_E_VERIFICACAO, "Documentos");
  assert.match(menu, /documentosEVerificacao: HREF_DOCUMENTOS_E_VERIFICACAO, \/\/ 12/);
  assert.doesNotMatch(menu, /\{ tela: 12,/);
  assert.match(menu, /\{ id: "documentos-e-verificacao", rotulo: TITULO_DOCUMENTOS_E_VERIFICACAO, href: D\.documentosEVerificacao \}/);
});

test("DV-6: a página lê pela regra única e mostra cada linha, o botão e o porquê", () => {
  const p = ler("src/app/(dashboard)/dashboard/conta/documentos-e-verificacao/page.tsx");
  // Asserção alterada (cura TD-1): a casca com a cabeça do mockup (cabecaDoMenu).
  // Asserção alterada (cura da casca da Conta, SEQ-1): a secção é a da própria tela, não a Segurança.
  assert.match(p, /<CascaConta ativo="documentos-e-verificacao" cabecaDoMenu titulo=\{TITULO_DOCUMENTOS_E_VERIFICACAO\}/);
  assert.match(p, /await documentosDaConta\(\)/);
  // Asserção alterada (§34, PR de textos, 17/12): a linha da identidade só com o fornecedor contratado (chave).
  assert.match(p, /\{d\.identidade && <Linha linha=\{d\.identidade\} testid="documentos-identidade" \/>\}/);
  assert.match(p, /<Linha key=\{`\$\{c\.titulo\}-\$\{i\}`\} linha=\{c\} testid="documentos-casa" \/>/);
  assert.match(p, /data-testid=\{testid\} data-tom=\{linha\.tom\}/);
  assert.match(p, /data-testid="documentos-enviar"/);
  // Asserção alterada (cura TD-6): o "Por que pedimos" é um CartaoDoFim, o testid vai pela prop (provado no DV-9).
  assert.match(p, /testId="documentos-por-que"/);
  assert.match(p, /data-testid="documentos-casas-falha"/);
  const d = ler("src/lib/data/documentos-e-verificacao.ts");
  assert.match(d, /statusPorImovel\(/);
  assert.match(d, /estadoIdentidade\(admin, user\.id\)/);
  assert.match(d, /\.from\("qualification_checklists"\)\.select\("property_id, document_status, created_at"\)\.eq\("owner_id", user\.id\)/);
});

test("DV-7: a faixa do app diz o nome da tela, não o \"Conta\" genérico", async () => {
  const { tituloDaTelaApp } = await import("../nav-mobile.ts");
  assert.equal(tituloDaTelaApp(HREF_DOCUMENTOS_E_VERIFICACAO), TITULO_DOCUMENTOS_E_VERIFICACAO);
  // Asserção alterada (CC-4, cura da casca da Conta, Pista 4): antes "Senha e segurança", escrito à mão em nav-mobile.ts;
  // agora a faixa diz o nome do destino em secoes.ts, o mesmo do título da tela (mesma força: o nome exato).
  assert.equal(tituloDaTelaApp("/dashboard/conta/seguranca"), "Segurança e verificações");
});

test("DV-8: a validade guardada só como data não perde um dia; o instante segue o fuso de Brasília", () => {
  // Observação da Pista 4 (#4768): "2027-11-30" aparecia "29/11/2027" (a data lida como meia-noite UTC, mostrada em São Paulo).
  assert.equal(dataIdentidade("2027-11-30"), "30/11/2027");
  assert.equal(dataIdentidade("2027-01-01"), "01/01/2027");
  assert.equal(dataIdentidade("2027-11-30T15:00:00+00:00"), "30/11/2027");
  // Um instante de verdade (timestamptz, a coluna valid_until) continua no fuso de Brasília: 01/12 01h UTC = 30/11 22h.
  assert.equal(dataIdentidade("2027-12-01T01:00:00Z"), "30/11/2027");
  assert.equal(dataIdentidade("2027-02-30"), "");
  assert.equal(dataIdentidade("2027-11-00"), "");
  assert.equal(dataIdentidade("2027-13-01"), "");
  assert.equal(dataIdentidade(null), "");
  assert.equal(dataIdentidade("lixo"), "");
  const conf = linhaDaIdentidade(ident({ estado: "confirmada", validoAte: "2027-11-30" }));
  assert.equal(conf.detalhe, "documento e selfie conferidos · válida até 30/11/2027");
});

test("DV-9: a letra, as cores, o botão e o cartão do mockup (curas TD-2, TD-3, TD-5 e TD-6 da Pista 4)", () => {
  const p = ler("src/app/(dashboard)/dashboard/conta/documentos-e-verificacao/page.tsx");
  // TD-2: o nome da linha e o apoio pelas classes únicas das telas do menu (LETRA_DO_FIM, COR_DO_FIM do #4744).
  assert.match(p, /className=\{cn\("block font-semibold", COR_DO_FIM\.tinta, LETRA_DO_FIM\.rotulo\)\}>\{linha\.titulo\}/);
  assert.match(p, /className=\{cn\("block", COR_DO_FIM\.apoio, LETRA_DO_FIM\.apoio\)\}>\{linha\.detalhe\}/);
  assert.doesNotMatch(p, /text-sm font-medium text-ink|text-xs text-muted/);
  // TD-3: o botão é a variante "fim" (o .btn do mockup).
  assert.match(p, /<ButtonLink href=\{enviar\} variant="fim"[^>]*data-testid="documentos-enviar"/);
  // TD-5: a linha da casa não repete o botão — só a identidade tem o seu caminho na linha.
  assert.match(p, /\{linha\.href && !linha\.casa && linha\.tom !== "ok" && \(/);
  // TD-6: as linhas e o "Por que pedimos" em cartões brancos do mockup (CartaoDoFim), o texto na letra do cartão.
  assert.match(p, /<CartaoDoFim testId="documentos-lista">/);
  assert.match(p, /<CartaoDoFim titulo="Por que pedimos" testId="documentos-por-que">/);
  assert.match(p, /<p className=\{cn\(COR_DO_FIM\.apoio, LETRA_DO_FIM\.texto\)\}>\{porQuePedimos\(/);
  assert.doesNotMatch(p, /<Panel|bg-surface-2 p-4/);
});

test("DV-10: a cabeça do mockup na casca da Conta (cura TD-1): ← Conta à esquerda, título de 21 px, sem subtítulo nem rodapé", () => {
  const c = ler("src/components/account/casca-conta.tsx");
  assert.match(c, /cabecaDoMenu\?: boolean;/);
  assert.match(c, /data-testid=\{tid\("conta-voltar-menu"\)\}/);
  assert.match(c, /text-\[13\.5px\] font-semibold text-voltar-fim/);
  assert.match(c, /← Conta/);
  assert.match(c, /cn\("font-title font-semibold", COR_DO_FIM\.tinta, LETRA_DO_FIM\.titulo\)/);
  assert.match(c, /\{subtitulo && <p className="sr-only">\{subtitulo\}<\/p>\}/);
  assert.match(c, /\{!provisoria && !cabecaDoMenu && <FechamentoConta \/>\}/);
});

// E1492 (decisão do Gerente, 14/12): a frase de volta, espelho da da tela 5 (NOTA_DOCUMENTOS no #4777). A tela 12 são os
// documentos da conta e das casas; o estado das verificações da pessoa (o telefone e o e-mail incluídos) é da tela 5.
test("DV-11 (E1492): a tela 12 diz onde ficam as verificações da pessoa, pelo destino do menu", () => {
  // Asserção alterada (E1487, a v3.1 do menu, revisão pedida pela Pista 4 no comentário 7719169059): o item passou das
  // Ferramentas do morador (que saíram do menu) para a Minha moradia, grupo que toda a conta tem. O nome do grupo vem da
  // lista única (GRUPOS_DO_MENU), para a frase não envelhecer outra vez.
  // Asserção alterada (nota C do coordenador, 17/12, PROPOSTA DE TEXTO): "As minhas verificações" passa a "Minhas verificações".
  // Asserção alterada (§34, PR de textos, 17/12): "Minhas verificações" passa a "Selos do perfil", lido da fonte única (NOME_SELOS_DO_PERFIL).
  assert.equal(NOTA_VERIFICACOES, "O telefone, o e-mail e o estado de todas as suas verificações ficam em Minha moradia › Selos do perfil.");
  assert.match(ler("src/lib/conta/documentos-e-verificacao.ts"), /\$\{GRUPOS_DO_MENU\.moradia\} › \$\{NOME_SELOS_DO_PERFIL\}/);
  // O caminho dito é o do menu: a folha "Minhas verificações" mora na Minha moradia.
  const menu = ler("src/lib/menu-unico/menu-unico.ts");
  const ini = menu.indexOf("function minhaMoradia(");
  assert.ok(ini > 0);
  const moradia = menu.slice(ini, menu.indexOf("\nfunction ", ini + 1));
  assert.match(moradia, /rotulo: G\.moradia,/);
  // Asserção alterada (nota C do coordenador, 17/12, PROPOSTA DE TEXTO): "As minhas verificações" passa a "Minhas verificações".
  // Asserção alterada (§34, PR de textos, 17/12): o menu lê o nome da tela (TITULO_MINHAS_VERIFICACOES = "Selos do perfil").
  assert.match(moradia, /\{ id: "verificacoes", rotulo: TITULO_MINHAS_VERIFICACOES, href: D\.verificacoes \}/);
  assert.doesNotMatch(moradia, /\.\.\.\(c\.[a-zA-Z]+ \? \[\{ id: "verificacoes"/); // sem condição de papel: toda a conta a vê
  // O link vai ao destino do mapa (a tela 5, que entrou com o #4777), no cartão "Por que pedimos".
  const pag = ler("src/app/(dashboard)/dashboard/conta/documentos-e-verificacao/page.tsx");
  assert.match(pag, /import \{ DESTINOS_DO_MAPA \} from "@\/lib\/menu-unico\/menu-unico";/);
  const cartao = pag.slice(pag.indexOf('testId="documentos-por-que"'), pag.indexOf("</CartaoDoFim>", pag.indexOf('testId="documentos-por-que"')));
  assert.match(cartao, /<Link href=\{DESTINOS_DO_MAPA\.verificacoes\}[^>]*data-testid="documentos-verificacoes"[^>]*>\s*\{NOTA_VERIFICACOES\}\s*<\/Link>/);
  // A tela 12 continua sem as linhas do telefone e do e-mail (são da tela 5).
  assert.doesNotMatch(ler("src/lib/conta/documentos-e-verificacao.ts"), /titulo: "(Telefone|E-mail)"/);
});

test("DV-12 (CD-6, veredito da Pista 4): a pílula do estado segue a .pill do mockup — 11,5 px, borda de 1,5 px, sem ícone — dentro das travas da casa; a mesma da tela 5", () => {
  const p = ler("src/app/(dashboard)/dashboard/conta/documentos-e-verificacao/page.tsx");
  // Sem ícone: com ele, a pílula alargava e o apoio de cada linha partia em duas a 390.
  assert.doesNotMatch(p, /lucide-react/);
  assert.doesNotMatch(p, /<Icone/);
  // A base (.pill): 11,5 px e borda de 1,5 px; o peso e o espaço ficam na grade e nos pesos da casa (Prompt 45).
  assert.match(p, /const PILULA = "inline-block shrink-0 rounded-full border-\[1\.5px\] px-3 py-1 text-\[11\.5px\] font-semibold"/);
  // .pill.ok: borda contínua #9FD3AE e fundo #EEFAF1 (a tinta #0B5136 é só do Button, MU-7).
  assert.match(p, /ok: "border-solid border-\[#9fd3ae\] bg-\[#eefaf1\] text-forest"/);
  // .pill.warn: a borda tracejada da base em #E5C07B, fundo #FDF6E3, tinta âmbar #92400E (amber-800).
  assert.match(p, /atencao: "border-dashed border-\[#e5c07b\] bg-\[#fdf6e3\] text-amber-800"/);
  // .pill (neutra): tracejada #7BA7AD, sem fundo (a tinta #0A5C63 é só do VoltarPainel, MU-10).
  assert.match(p, /neutro: cn\("border-dashed border-\[#7ba7ad\]", COR_DO_FIM\.apoio\)/);
  assert.match(p, /className=\{cn\(PILULA, TOM_DA_PILULA\[linha\.tom\]\)\} data-testid=\{`\$\{testid\}-estado`\}>\{linha\.estado\}<\/span>/);
});
