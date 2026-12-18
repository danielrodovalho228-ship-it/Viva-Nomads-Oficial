/*
  E1499 — o selo explicado (melhoria do Perfil da consulta do Airbnb, item 2; frases fechadas do coordenador, 15/12).
  Cada selo, ao toque, abre UMA frase curta e datada com o alcance exato do que foi conferido: o nome do selo, o que foi
  mesmo conferido e quando, nunca mais que isso. Trava: selo sem a fonte que o prova (a data) não aparece.
  Roda: node --test src/lib/perfil/selos-explicados.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import {
  ROTULO_DOCUMENTO_IMOVEL,
  ROTULO_DOCUMENTOS_APROVADOS,
  fraseDocumentoImovel,
  fraseDocumentosAprovados,
  fraseEmail,
  fraseLinkedin,
  fraseVinculo,
  FRASE_SELO_EXEMPLO,
  fraseTelefone,
  selosExplicados,
  tipoDoDocumentoNaFrase,
  tipoDaConferencia,
} from "./selos-explicados.ts";
import { selosReais } from "./perfil-publico.ts";
import { SELO_LINKEDIN } from "../linkedin/textos.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

test("E1499: as quatro frases fechadas, palavra por palavra", () => {
  assert.equal(fraseTelefone("dezembro de 2026"), "Telefone verificado. Confirmamos por código SMS que este número é seu, em dezembro de 2026.");
  assert.equal(fraseDocumentoImovel("a matrícula", "março de 2026"), "Documento do imóvel conferido. A Viva conferiu a matrícula deste imóvel em março de 2026.");
  assert.equal(fraseDocumentoImovel("o IPTU", "março de 2026"), "Documento do imóvel conferido. A Viva conferiu o IPTU deste imóvel em março de 2026.");
  assert.equal(
    fraseLinkedin("maio de 2026"),
    "LinkedIn conectado. Esta pessoa ligou a conta do LinkedIn ao perfil em maio de 2026. A Viva não confere o que está escrito no LinkedIn.",
  );
  assert.equal(fraseDocumentosAprovados("junho de 2026"), "Documentos aprovados. A Viva conferiu os documentos enviados em junho de 2026.");
});

test("E1499: cada frase começa pelo nome do selo, o mesmo texto dos outros sítios", () => {
  assert.ok(fraseTelefone("x").startsWith(`${selosReais({ telefoneVerificado: true })[0]}.`));
  assert.ok(fraseLinkedin("x").startsWith(`${SELO_LINKEDIN}.`));
  assert.ok(fraseDocumentoImovel("o IPTU", "x").startsWith(`${ROTULO_DOCUMENTO_IMOVEL}.`));
  assert.ok(fraseDocumentosAprovados("x").startsWith(`${ROTULO_DOCUMENTOS_APROVADOS}.`));
});

test("E1499: o {tipo} é o documento realmente conferido; nunca 'matrícula' quando foi outro; sem tipo, 'o documento'", () => {
  assert.equal(tipoDoDocumentoNaFrase("matricula"), "a matrícula");
  assert.equal(tipoDoDocumentoNaFrase("iptu"), "o IPTU");
  assert.equal(tipoDoDocumentoNaFrase("contrato_compra"), "o contrato de compra");
  assert.equal(tipoDoDocumentoNaFrase("escritura"), "a escritura");
  assert.equal(tipoDoDocumentoNaFrase("conta_consumo"), "a conta de consumo");
  assert.equal(tipoDoDocumentoNaFrase("contrato_administracao"), "o contrato de administração");
  for (const t of [null, undefined, "", "outro", "MATRICULA_X"]) assert.equal(tipoDoDocumentoNaFrase(t), "o documento", String(t));
  for (const t of ["iptu", "contrato_compra", "escritura", "conta_consumo", "contrato_administracao", null]) assert.doesNotMatch(tipoDoDocumentoNaFrase(t), /matr[íi]cula/i);
});

test("E1499: selosExplicados dá a frase datada a cada selo com fonte; trava: sem a data, o selo não aparece", () => {
  const selos = ["E-mail confirmado", "Telefone verificado", SELO_LINKEDIN];
  // Asserção alterada (prova ao vivo de 16/12: todo selo mostrado tem a sua frase; o e-mail tem data, email_confirmed_at).
  assert.deepEqual(selosExplicados(selos, { emailConfirmadoEm: "2026-01-15T10:00:00Z", telefoneVerificadoEm: "2026-12-03T10:00:00Z", linkedinConectadoEm: "2026-05-20T10:00:00Z" }), [
    // Asserção alterada (decisão do coordenador, 17/12): a frase aprovada do e-mail.
    { rotulo: "E-mail confirmado", frase: "E-mail confirmado. Confirmamos, por um link enviado ao e-mail da conta, que esta pessoa tem acesso a ele, em janeiro de 2026." },
    { rotulo: "Telefone verificado", frase: "Telefone verificado. Confirmamos por código SMS que este número é seu, em dezembro de 2026." },
    { rotulo: SELO_LINKEDIN, frase: "LinkedIn conectado. Esta pessoa ligou a conta do LinkedIn ao perfil em maio de 2026. A Viva não confere o que está escrito no LinkedIn." },
  ]);
  // Sem a data que prova o selo, ele não aparece (nunca um selo sem a sua frase).
  // Asserção alterada (prova ao vivo de 16/12: todo selo mostrado tem a sua frase; o e-mail tem data, email_confirmed_at).
  assert.deepEqual(selosExplicados(selos, {}).map((s) => s.rotulo), []);
  assert.deepEqual(selosExplicados(selos, { telefoneVerificadoEm: "lixo", emailConfirmadoEm: "2026-01-15T10:00:00Z" }).map((s) => s.rotulo), ["E-mail confirmado"]);
});

test("E1499: o documento do imóvel entra só com o documento aprovado e a data; no fim da lista", () => {
  const doc = { tipo: "iptu", conferidoEm: "2026-03-02T10:00:00Z" };
  // Asserção alterada (prova ao vivo de 16/12: sem a data do e-mail, o selo do e-mail não aparece).
  assert.deepEqual(selosExplicados(["E-mail confirmado"], { documentoImovel: doc }), [
    { rotulo: ROTULO_DOCUMENTO_IMOVEL, frase: "Documento do imóvel conferido. A Viva conferiu o IPTU deste imóvel em março de 2026." },
  ]);
  assert.deepEqual(selosExplicados([], { documentoImovel: { tipo: "matricula", conferidoEm: null } }), []);
  assert.deepEqual(selosExplicados([], { documentoImovel: null }), []);
});

test("E1499: 'Identidade verificada' não é selo explicado; 'Documentos aprovados' não tem fonte e não aparece em lado nenhum", () => {
  assert.deepEqual(selosExplicados(["Identidade verificada"], {}), []);
  // Os documentos do morador (documentos_inquilino, 0093) só guardam o envio (enviado_em): a Viva não os revê.
  // A frase existe (fechada pelo coordenador), mas nenhum código fora deste módulo a usa nem produz o selo.
  const raiz = new URL("../../", import.meta.url).pathname;
  const usos: string[] = [];
  const andar = (d: string) => {
    for (const n of readdirSync(d)) {
      const p = join(d, n);
      if (statSync(p).isDirectory()) andar(p);
      else if (/\.(ts|tsx)$/.test(n) && !/\.test\.ts$/.test(n) && !p.endsWith("selos-explicados.ts")) {
        const s = fonteSemComentarios(readFileSync(p, "utf8"));
        if (/fraseDocumentosAprovados|ROTULO_DOCUMENTOS_APROVADOS|Documentos aprovados/.test(s)) usos.push(p);
      }
    }
  };
  andar(raiz);
  assert.deepEqual(usos, []);
  assert.deepEqual(selosExplicados([ROTULO_DOCUMENTOS_APROVADOS], {}), []);
});

test("E1499: o tipo sai da trilha da conferência (conferencia.tipo na matrícula; conferencia.lido.tipo no resto)", () => {
  assert.equal(tipoDaConferencia({ versao: 2, tipo: "matricula", estado: "aprovado" }), "matricula");
  assert.equal(tipoDaConferencia({ versao: 2, estado: "aprovado", lido: { tipo: "iptu", legivel: true } }), "iptu");
  for (const c of [null, undefined, "x", 3, {}, { lido: null }, { lido: { tipo: 7 } }, { tipo: "" }]) assert.equal(tipoDaConferencia(c), null, JSON.stringify(c));
});

/*
  Prova ao vivo das 06:00 (Gerente, 16/12, sobre o #4815 fundido): os selos apareciam ao vivo SEM a explicação, porque o
  "E-mail confirmado" (o selo de quase toda a gente) e o "Vínculo profissional · <domínio>" saíam com frase null e eram
  desenhados sem o toque. A especificação fechada: "só verificações que existem, cada uma com o que quer dizer".
  Trava: nenhum selo sai desta lista sem a sua frase; sem a data que o prova, o selo não aparece.
*/
test("prova ao vivo: as frases do e-mail e do vínculo, no padrão das fechadas (o nome do selo, o que foi conferido e quando)", () => {
  // Asserção alterada (decisão do coordenador, 17/12): as frases aprovadas do e-mail ("tem acesso a ele") e do vínculo
  // ("tem acesso a um endereço desse domínio"; "A Viva não confere o cargo nem o vínculo de trabalho").
  assert.equal(fraseEmail("janeiro de 2026"), "E-mail confirmado. Confirmamos, por um link enviado ao e-mail da conta, que esta pessoa tem acesso a ele, em janeiro de 2026.");
  assert.equal(
    fraseVinculo("ufg.br", "abril de 2026"),
    "Vínculo profissional · ufg.br. Confirmamos, por um código enviado a um e-mail de ufg.br, que esta pessoa tem acesso a um endereço desse domínio, em abril de 2026. A Viva não confere o cargo nem o vínculo de trabalho. Só o domínio aparece; o e-mail não é guardado.",
  );
  assert.ok(fraseEmail("x").startsWith(`${selosReais({ emailConfirmado: true })[0]}.`));
  assert.ok(fraseVinculo("ufg.br", "x").startsWith(`${selosReais({ vinculoDominio: "ufg.br" })[0]}.`));
});

test("prova ao vivo (trava): todo selo verdadeiro sai com a sua frase; sem a data, não sai", () => {
  const todos = selosReais({ emailConfirmado: true, telefoneVerificado: true, linkedinConectado: true, vinculoDominio: "ufg.br" });
  assert.equal(todos.length, 4);
  const datas = { emailConfirmadoEm: "2026-01-15T10:00:00Z", telefoneVerificadoEm: "2026-02-15T10:00:00Z", linkedinConectadoEm: "2026-03-15T10:00:00Z", vinculoConfirmadoEm: "2026-04-15T10:00:00Z", documentoImovel: { tipo: "iptu", conferidoEm: "2026-05-15T10:00:00Z" } };
  const com = selosExplicados(todos, datas);
  assert.equal(com.length, 5);
  for (const s of com) assert.ok(typeof s.frase === "string" && s.frase.startsWith(`${s.rotulo}.`), JSON.stringify(s));
  assert.equal(com.find((s) => s.rotulo.startsWith("Vínculo"))?.frase, fraseVinculo("ufg.br", "abril de 2026"));
  // Cada selo, sem a sua data, some sozinho.
  for (const chave of ["emailConfirmadoEm", "telefoneVerificadoEm", "linkedinConectadoEm", "vinculoConfirmadoEm"] as const) {
    const sem = selosExplicados(todos, { ...datas, [chave]: null });
    assert.equal(sem.length, 4, chave);
    for (const s of sem) assert.ok(s.frase, `${chave}: ${s.rotulo} sem frase`);
  }
  // Um selo que esta lista não conhece não aparece (nunca um selo sem frase).
  assert.deepEqual(selosExplicados(["Selo novo sem frase"], datas).map((s) => s.rotulo), [ROTULO_DOCUMENTO_IMOVEL]);
});

test("prova ao vivo (trava): nenhuma superfície desenha um selo com frase null (o exemplo tem a sua frase)", () => {
  assert.equal(FRASE_SELO_EXEMPLO, "Anúncio de exemplo: este selo é ilustrativo, não há verificação real por trás.");
  const superficies = [
    "src/app/(public)/proprietario/[id]/page.tsx",
    "src/components/account/seu-perfil-publico.tsx",
    "src/components/property/owner-card.tsx",
    "src/components/property/faixa-proprietario.tsx",
    "src/app/(dashboard)/dashboard/leads/leads-client.tsx",
    "src/lib/data/leads.ts",
    "src/app/(dashboard)/dashboard/leads/[id]/page.tsx",
    "src/components/account/espelho-papel.tsx",
    "src/components/account/espelho-perfil.tsx",
  ];
  for (const f of superficies) {
    const s = fonteSemComentarios(readFileSync(f, "utf8"));
    assert.doesNotMatch(s, /frase:\s*null/, `${f}: selo com frase null`);
    assert.doesNotMatch(s, /\.filter\(\(x\) => x\.frase\)/, `${f}: frases filtradas (o selo ficaria sem o toque)`);
  }
});

test("condição do coordenador (17/12): a tabela do vínculo não guarda o endereço de e-mail (só o domínio)", () => {
  // "Só o domínio aparece; o e-mail não é guardado." vale enquanto nenhuma migração der a vinculo_profissional uma coluna
  // com o endereço. As colunas permitidas são as de hoje (0248, 0283).
  const dir = join(import.meta.dirname, "..", "..", "..", "supabase", "migrations");
  const colunas = new Set<string>();
  for (const nome of readdirSync(dir).filter((n) => n.endsWith(".sql"))) {
    const sql = readFileSync(join(dir, nome), "utf8");
    const criar = /create table if not exists public\.vinculo_profissional \(([\s\S]*?)\n\);/i.exec(sql);
    if (criar) for (const l of criar[1].split("\n")) { const m = /^\s*([a-z_]+)\s+[a-z]/i.exec(l); if (m && !/^(constraint|primary|unique|check)$/i.test(m[1])) colunas.add(m[1].toLowerCase()); }
    for (const m of sql.matchAll(/alter table (?:only )?public\.vinculo_profissional\s+add column (?:if not exists )?([a-z_]+)/gi)) colunas.add(m[1].toLowerCase());
  }
  assert.deepEqual([...colunas].sort(), ["codigo_hash", "confirmado_em", "criado_em", "dominio", "expira_em", "pedido_dominio", "tentativas", "user_id"]);
  assert.ok(![...colunas].some((c) => /mail|endereco/.test(c)), "nenhuma coluna com o endereço");
});
