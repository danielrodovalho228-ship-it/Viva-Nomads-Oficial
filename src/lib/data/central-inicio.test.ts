/*
  Central da equipe, fatia 1a: no código.
    1. As contagens do dia leem as filas reais e deixam de fora as contas de teste e as da equipe (cerca 3): revisões à
       espera, documentos e matrículas por rever, conversas do Fale com a Viva à espera da equipe, contestações abertas.
    2. O /admin abre com "O dia, de relance": a linha do dia, as quatro contagens, o alerta e as entradas da Central.
  Roda: node --test src/lib/data/central-inicio.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(p, import.meta.url), "utf8"));
const SERV = ler("../central/inicio-servidor.ts");
const PAGINA = ler("../../app/(dashboard)/admin/page.tsx");

test("as contagens do dia: as filas reais, sem teste nem equipe", () => {
  assert.match(SERV, /^import "server-only";/);
  assert.match(SERV, /\.from\("revisoes_anuncio"\)\s*\.select\("owner_id, enviado_em"\)\s*\.eq\("estado", "aguardando"\)/);
  assert.match(SERV, /\.from\("qualification_checklists"\)\s*\.select\("owner_id, property_id, document_path, document_uploaded_at, created_at"\)\s*\.eq\("document_status", "pending"\)/);
  assert.match(SERV, /\.from\("property_ownership_checks"\)\s*\.select\("user_id, criada_em"\)\s*\.in\("resultado", \["em_revisao", "provavel"\]\)\s*\.is\("revisado_em", null\)/);
  assert.match(SERV, /\.from\("chamados"\)\s*\.select\("usuario_id, criado_em"\)\s*\.eq\("tipo", "suporte"\)\s*\.eq\("simulacao", false\)\s*\.in\("status", \["aberto", "em_andamento"\]\)/);
  assert.match(SERV, /\.from\("conforto_pendencias"\)\s*\.select\("contestada_em, aberta_em, properties!inner\(owner_id\)"\)\s*\.eq\("status", "contestada"\)/);
  assert.match(SERV, /credenciamentosADecidir\(admin, fora\)/);
  // Uma conta fora: as de teste e as da equipe (admin).
  // As contas de teste chegam lidas da página (uma leitura só); a equipe junta-se a elas.
  assert.match(SERV, /export async function contasForaDoNumero\(admin: Admin, teste: ReadonlySet<string>\): Promise<Set<string>>/);
  assert.doesNotMatch(SERV, /idsContasTeste\(/);
  assert.match(SERV, /\.from\("profiles"\)\.select\("id"\)\.eq\("role", "admin"\)/);
  assert.match(SERV, /const c = separarContasDeTeste\(linhas, conta, desde, fora\);\s*return \{ reais: c\.n, fora: c\.deTeste\.length, maisAntigoEm: c\.maisAntigoEm \};/);
  // O mesmo documento em duas linhas conta uma vez (como a fila de /admin/documentos).
  assert.match(SERV, /if \(vistos\.has\(chave\)\) continue;/);
});

test("o /admin abre com \"O dia, de relance\"", () => {
  assert.match(PAGINA, /contasForaDoNumero\(admin, teste\)/);
  assert.match(PAGINA, /contagensDoDia\(admin, fora\)/);
  const i = PAGINA.indexOf('data-testid="central-dia"');
  const t = PAGINA.indexOf('data-testid="admin-numeros"');
  assert.ok(i >= 0 && i < t, "o dia vem antes dos números de antes");
  assert.match(PAGINA, />\s*O dia, de relance\s*</);
  assert.match(PAGINA, /data-testid="central-dia-linha"[^>]*>\s*\{diaDeHoje\(agora\)\}\. \{TEXTO_DIA\}/);
  assert.match(PAGINA, /RESUMO_DO_DIA\.map\(/);
  assert.match(PAGINA, /data-testid=\{`central-resumo-\$\{k\}`\}/);
  assert.match(PAGINA, /data-testid="central-alerta"/);
  // ASSERÇÃO ALTERADA (fatia 4a): a linha leva à secção dos alertas da Saúde (0403). Antes: /admin/sistema#backup.
  assert.match(PAGINA, /href="\/admin\/sistema#alertas"[^>]*>\s*Ver em Saúde e alertas/);
  assert.match(PAGINA, /ENTRADAS_CENTRAL\.map\(/);
  assert.match(PAGINA, /data-testid=\{`central-entrada-\$\{e\.chave\}`\}/);
});
