import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { LIMITE_DO_CASO, TEXTO_RASTO_REGRAS, avisoDeCorte, celula, csvDoCaso, eventosDoCaso, lerBuscaDoCaso, nomeDoFicheiroDoCaso, quandoNoCaso } from "./rasto-central.ts";

/* Central, fatia 4e — Investigações e rasto: a busca, a linha do tempo, o ficheiro e as amarras do servidor e da tela. */

const ID = "11281a61-0000-4000-8000-000000000001";

test("a busca aceita o id ou o número público; o resto é nada", () => {
  assert.deepEqual(lerBuscaDoCaso(ID), { id: ID });
  assert.deepEqual(lerBuscaDoCaso(ID.toUpperCase()), { id: ID });
  assert.deepEqual(lerBuscaDoCaso(" vn-ct-11281a61 "), { ref: "VN-CT-11281A61" });
  assert.deepEqual(lerBuscaDoCaso("11281a61"), { ref: "VN-CT-11281A61" });
  for (const v of ["", "VN-CT-1128", "VN-SV-11281A61", "'; drop table", undefined, ["VN-CT-11281A61"]]) assert.equal(lerBuscaDoCaso(v as string | undefined), null);
});

test("a linha do tempo junta tudo, por ordem; o que a equipe fez e viu vem marcado", () => {
  const ev = eventosDoCaso({
    contrato: { id: ID, created_at: "2026-11-05T12:00:00Z", assinado_proprietario_em: "2026-11-06T12:00:00Z", assinado_inquilino_em: "2026-11-06T13:00:00Z", encerrado_em: null },
    pagamentos: [{ tipo: "caucao", valor: "8450", forma: "pix", created_at: "2026-11-06T16:00:00Z", confirmado_em: "2026-11-06T17:03:00Z", anulado_em: null }],
    vistorias: [{ tipo: "entrada", selada_em: "2026-11-07T12:00:00Z" }, { tipo: "saida", selada_em: null }],
    // Pista 3 (#4658, R10): a confirmação do morador fecha o caso da caução e entra na linha.
    acertos: [{ valor_devolvido: 8450, created_at: "2026-12-01T12:00:00Z", confirmado_em: "2026-12-02T09:30:00Z", status: "confirmado" }],
    acoes: [{ acao: "caso_consultado", autor_nome: "Allinne", motivo: null, criado_em: "2026-11-06T17:20:00Z" }],
  });
  assert.deepEqual(
    ev.map((e) => [e.titulo, e.detalhe, e.da_equipe]),
    [
      ["Contrato criado", "Na plataforma", false],
      ["Contrato assinado", "Pelo proprietário", false],
      ["Contrato assinado", "Pelo morador", false],
      ["Pagamento declarado", "Caução · R$ 8.450 · Pix · pelo proprietário", false],
      ["Pagamento confirmado", "Caução · R$ 8.450 · Pix · pelo morador", false],
      ["Caso aberto pela equipe", "por Allinne", true],
      ["Vistoria de entrada assinada", "Pelos dois lados", false],
      ["Devolução da caução registada", "R$ 8.450 · pelo proprietário", false],
      ["Devolução da caução confirmada", "R$ 8.450 · pelo morador", false],
    ],
  );
});

test("no mesmo instante, a ordem de entrada: o proprietário antes do morador, o contrato antes da equipe", () => {
  const mesmo = "2026-11-06T12:00:00Z";
  const ev = eventosDoCaso({
    contrato: { id: ID, created_at: mesmo, assinado_proprietario_em: mesmo, assinado_inquilino_em: mesmo, encerrado_em: null },
    pagamentos: [],
    vistorias: [],
    acertos: [],
    acoes: [{ acao: "caso_consultado", autor_nome: "Allinne", motivo: null, criado_em: mesmo }],
  });
  assert.deepEqual(ev.map((e) => `${e.titulo} · ${e.detalhe}`), ["Contrato criado · Na plataforma", "Contrato assinado · Pelo proprietário", "Contrato assinado · Pelo morador", "Caso aberto pela equipe · por Allinne"]);
});

test("a acção que o rasto não conhece aparece pelo código, com o motivo; nada some", () => {
  const ev = eventosDoCaso({
    contrato: { id: ID, created_at: "2026-11-05T12:00:00Z", assinado_proprietario_em: null, assinado_inquilino_em: null, encerrado_em: "2026-12-01T12:00:00Z" },
    pagamentos: [{ tipo: "aluguel", valor: 3200.5, forma: "boleto", created_at: "2026-11-10T12:00:00Z", confirmado_em: null, anulado_em: "2026-11-11T12:00:00Z" }],
    vistorias: [],
    acertos: [],
    acoes: [{ acao: "caso_exportado", autor_nome: "Daniel", motivo: null, criado_em: "2026-12-02T12:00:00Z" }, { acao: "outra_coisa", autor_nome: "Rita", motivo: "porque sim", criado_em: "2026-12-03T12:00:00Z" }],
  });
  assert.deepEqual(
    ev.map((e) => e.titulo),
    ["Contrato criado", "Pagamento declarado", "Pagamento anulado", "Contrato encerrado", "Caso exportado pela equipe", "outra_coisa"],
  );
  assert.equal(ev[1].detalhe, "Aluguel · R$ 3.200,50 · Boleto · pelo proprietário");
  assert.equal(ev[5].detalhe, "por Rita · motivo: porque sim");
});

test("o ficheiro: datas em Brasília, ';' como separador, células seguras", () => {
  assert.equal(quandoNoCaso("2026-11-06T17:03:00Z"), "06/11/2026 14:03");
  assert.equal(celula("=SOMA(A1)"), "'=SOMA(A1)");
  // Pista 3 (#4658, R1–R3): o "+", o "-" e o "@" também ganham o apóstrofo; a quebra de linha vai entre aspas (um motivo
  // da equipe com Enter não parte a linha do CSV).
  assert.equal(celula("+55 34 9999"), "'+55 34 9999");
  assert.equal(celula("-1+2"), "'-1+2");
  assert.equal(celula("@SOMA(A1)"), "'@SOMA(A1)");
  assert.equal(celula("linha 1\nlinha 2"), '"linha 1\nlinha 2"');
  assert.equal(celula("linha 1\r\nlinha 2"), '"linha 1\r\nlinha 2"');
  assert.equal(celula("Caução devolvida"), "Caução devolvida");
  assert.equal(celula("a;b"), '"a;b"');
  assert.equal(celula('diz "olá"'), '"diz ""olá"""');
  assert.equal(celula('a;"b"'), '"a;""b"""');
  const csv = csvDoCaso(
    "VN-CT-11281A61",
    [
      { quando: "2026-11-06T17:03:00Z", titulo: "Pagamento confirmado", detalhe: "Caução · R$ 8.450 · Pix · pelo morador", da_equipe: false },
      { quando: "2026-11-06T17:20:00Z", titulo: "Caso aberto pela equipe", detalhe: "por Allinne", da_equipe: true },
    ],
    "2026-12-12T15:00:00Z",
    "Daniel",
  );
  assert.ok(csv.startsWith("﻿Caso;VN-CT-11281A61\r\n"));
  assert.match(csv, /Exportado em;12\/12\/2026 12:00 \(Brasília\)\r\nExportado por;Daniel\r\n\r\nQuando \(Brasília\);O quê;Detalhe;Da equipe\r\n06\/11\/2026 14:03;Pagamento confirmado;Caução · R\$ 8\.450 · Pix · pelo morador;não\r\n06\/11\/2026 14:20;Caso aberto pela equipe;por Allinne;sim\r\n$/);
  assert.equal(nomeDoFicheiroDoCaso("VN-CT-11281A61", "2026-12-12"), "caso-vn-ct-11281a61-2026-12-12.csv");
  assert.match(TEXTO_RASTO_REGRAS, /As conversas privadas entre morador e proprietário nunca entram\./);
});

test("o servidor: só as tabelas do contrato e o registo; nunca as conversas; o registo lança se falhar", () => {
  const s = fonteSemComentarios(readFileSync(new URL("./rasto-servidor.ts", import.meta.url), "utf8"));
  const tabelas = [...s.matchAll(/\.from\("([a-z_]+)"\)/g)].map((m) => m[1]).sort();
  assert.deepEqual([...new Set(tabelas)], ["caucao_acertos", "contratos", "documentos_registro", "pagamentos_bloco", "registo_acoes_equipe", "vistorias"]);
  assert.doesNotMatch(s, /mensagens|conversas|chat/);
  assert.match(s, /p_acao: acao, p_alvo_tipo: "contrato", p_alvo_id: contratoId, p_alvo_rotulo: ref, p_motivo: null/);
  assert.match(s, /if \(error\) throw new Error\("Não foi possível registar a consulta\."\);/);
  assert.match(s, /if \(c\.error \|\| p\.error \|\| v\.error \|\| a\.error \|\| r\.error\) throw/);
  assert.match(s, /\.eq\("prefixo", "VN-CT"\)\.eq\("numero", busca\.ref\)\.eq\("ref_tabela", "contratos"\)/);
  assert.match(s, /return ids\.length === 1 \? ids\[0\] : null;/);
});

test("a tela: só admin; o observador vê o aviso, sem ler nem registar; registar ANTES de ler; sem registo, o caso não abre", () => {
  const p = readFileSync(new URL("../../app/(dashboard)/admin/rasto/page.tsx", import.meta.url), "utf8");
  const guarda = p.indexOf("if (!user || !(await ehAdmin(supabase, user.id))) notFound();");
  const obs = p.indexOf("if (await ehObservadorQa(user.id)) {");
  const regista = p.indexOf('registarNoRasto(admin, user.id, "caso_consultado", id, ref)');
  const le = p.indexOf("await lerCaso(admin, id)");
  assert.ok(guarda > 0 && obs > guarda && regista > obs && le > regista, "admin, observador, registo, leitura — nesta ordem");
  assert.match(p, /if \(!registou\) estado = \{ tipo: "sem_registo" \};\s*else \{/);
  assert.match(p, /href=\{`\/api\/admin\/rasto\/\$\{estado\.id\}\/exportar`\}/);
  assert.match(p, /<form method="get" action="\/admin\/rasto" role="search"/);
});

test("a exportação: admin sem observador; regista ANTES do ficheiro; sem registo, 503; nada em cache", () => {
  const r = readFileSync(new URL("../../app/api/admin/rasto/[id]/exportar/route.ts", import.meta.url), "utf8");
  assert.match(r, /if \(!user \|\| !\(await ehAdmin\(supabase, user\.id\)\) \|\| \(await ehObservadorQa\(user\.id\)\)\) return NextResponse\.json\(\{ error: "Não encontrado\." \}, \{ status: 404 \}\);/);
  const regista = r.indexOf('await registarNoRasto(admin, user.id, "caso_exportado", id, ref);');
  const le = r.indexOf("await lerCaso(admin, id)");
  assert.ok(regista > 0 && le > regista);
  assert.match(r, /catch \{\s*return NextResponse\.json\(\{ error: "Não foi possível exportar o caso agora\." \}, \{ status: 503 \}\);/);
  assert.match(r, /"cache-control": "private, no-store"/);
  assert.match(r, /if \(!busca \|\| !\("id" in busca\)\) return/);
});

test("o caso maior do que a linha: o aviso diz o que ficou de fora, na tela e no ficheiro (Pista 3, #4658)", () => {
  assert.equal(LIMITE_DO_CASO, 500);
  assert.equal(avisoDeCorte([{ o_que: "registo da equipe", total: 500, mostrados: 500 }]), null);
  assert.equal(avisoDeCorte([]), null);
  const aviso = avisoDeCorte([
    { o_que: "pagamentos", total: 12, mostrados: 12 },
    { o_que: "registo da equipe", total: 812, mostrados: 500 },
  ]);
  assert.equal(aviso, "O caso não cabe inteiro nesta linha: do registo da equipe, mostram-se as 500 entradas mais recentes de 812. As mais antigas ficam de fora.");
  const csv = csvDoCaso("VN-CT-11281A61", [], "2026-12-13T12:00:00Z", "Allinne", aviso);
  assert.match(csv, /\r\nAviso;O caso não cabe inteiro nesta linha: do registo da equipe, mostram-se as 500 entradas mais recentes de 812\. As mais antigas ficam de fora\.\r\n/);
  assert.doesNotMatch(csvDoCaso("VN-CT-11281A61", [], "2026-12-13T12:00:00Z", "Allinne"), /Aviso;/);
  const p = readFileSync(new URL("../../app/(dashboard)/admin/rasto/page.tsx", import.meta.url), "utf8");
  assert.match(p, /data-testid="rasto-cortado"/);
  const r = readFileSync(new URL("../../app/api/admin/rasto/[id]/exportar/route.ts", import.meta.url), "utf8");
  assert.match(r, /csvDoCaso\(ref, eventosDoCaso\(caso\), agora, [^\n]*, avisoDeCorte\(caso\.cortes\)\)/);
});
