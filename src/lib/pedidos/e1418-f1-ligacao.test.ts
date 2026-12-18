/*
  E1418 F1 — a ligação do formulário em passos ao servidor e ao banco (leitura do código, como os outros testes de
  ligação da casa). As regras em si estão em motivos-pedido.test.ts e passos-pedido.test.ts.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const raiz = new URL("../../../", import.meta.url);
const ler = (p: string) => readFileSync(new URL(p, raiz), "utf8");
const acao = ler("src/lib/data/pedidos-actions.ts");
const pagina = ler("src/app/(public)/pedidos/novo/page.tsx");
const migracao = ler("supabase/migrations/0400_motivos_do_pedido_e1418.sql");
const aplicar = ler("supabase/producao/aplicar-0400.sql");

test("F1-1: o servidor valida os motivos com a regra única (até 3, partilha e saúde só com true)", () => {
  assert.match(acao, /const motivos = validarMotivos\(\{ motivos: input\.motivos, partilhar: input\.partilharMotivos, autorizoSaude: input\.autorizoSaude \}\);\n\s*if \(!motivos\.ok\) return \{ ok: false, error: motivos\.erro \};/);
  assert.doesNotMatch(acao, /isMotivo\(input\.motivo\)/, "o motivo único obrigatório saiu");
});

test("F1-2: o banco recebe a escolha inteira em motivos e, em motivo (o que o mural lê), só o partilhado", () => {
  const colunas = acao.slice(acao.indexOf("function colunasDoPedido"), acao.indexOf("async function destinoDoPedido"));
  assert.match(colunas, /motivos: v\.motivos\.motivos,/);
  assert.match(colunas, /motivos_partilhados: v\.motivos\.partilhar,/);
  assert.match(colunas, /saude_autorizada_em: v\.motivos\.saudeAutorizada \? new Date\(\)\.toISOString\(\) : null,/);
  assert.match(colunas, /motivo: motivoParaOsDonos\(v\.motivos\),/);
  assert.doesNotMatch(colunas, /motivo: input\./);
});

test("F1-3: o formulário manda os motivos, a partilha e a autorização só quando ela é pedida", () => {
  assert.match(pagina, /motivos: escolha\.motivos,\n\s*partilharMotivos: partilhar,\n\s*autorizoSaude: pedeAutorizacaoDeSaude\(escolha\.motivos, partilhar\) && autorizoSaude,/);
  // A partilha e a autorização começam desligadas.
  assert.match(pagina, /const \[partilhar, setPartilhar\] = useState\(false\);/);
  assert.match(pagina, /const \[autorizoSaude, setAutorizoSaude\] = useState\(false\);/);
  // Na edição, volta o que estava gravado.
  assert.match(pagina, /setPartilhar\(p\.motivos_partilhados === true\);/);
  assert.match(pagina, /setAutorizoSaude\(Boolean\(p\.saude_autorizada_em\)\);/);
});

test("F1-4: só a revisão publica; Enter nos passos de preencher = Continuar", () => {
  const sub = pagina.slice(pagina.indexOf("async function submit"), pagina.indexOf("const dados = {"));
  assert.match(sub, /if \(passo !== PASSO_REVER\) \{\n\s*if \(passo !== PASSO_COMECO && passo !== 3\) continuar\(\);\n\s*return;\n\s*\}/);
  // A revisão confere outra vez cidade, período e orçamento.
  assert.match(sub, /const falta = erroDoPasso\(PASSO_REVER, camposObrigatorios\);/);
  assert.match(pagina, /\{passo === PASSO_REVER && \(\n\s*<>\n\s*<Button type="submit" variant="gold"/);
});

test("F1-5: as cidades activas vêm primeiro nas sugestões (cerca 4)", () => {
  assert.match(pagina, /ativasPrimeiro\(buscarCidades\(MUNICIPIOS, texto, 40\), ativas, 8\)/);
  assert.match(pagina, /listarCidadesAtivas\(\)/);
});

test("F1-6: a migração 0400 é idempotente, regista-se e as regras do banco seguram o que o servidor segura", () => {
  for (const sql of [migracao, aplicar]) {
    assert.match(sql, /add column if not exists motivos text\[\] not null default '\{\}'/);
    assert.match(sql, /add column if not exists motivos_partilhados boolean not null default false/);
    assert.match(sql, /coalesce\(cardinality\(m\), 0\) <= 3/);
    assert.match(sql, /check \(saude_autorizada_em is null or \(motivos_partilhados and 'tratamento_medico' = any \(motivos\)\)\)/);
    assert.match(sql, /alter column motivo drop not null/);
  }
  assert.match(aplicar, /^begin;$/m);
  assert.match(aplicar, /^commit;$/m);
  assert.match(aplicar, /select '20261212000400', '0400_motivos_do_pedido_e1418'\nwhere not exists \(select 1 from supabase_migrations\.schema_migrations where version = '20261212000400'\);/);
});

test("F1-7: em Meus pedidos, a própria pessoa vê o seu 1.º motivo, partilhado ou não", () => {
  const lista = ler("src/app/(dashboard)/dashboard/pedidos/pedidos-client.tsx");
  assert.match(lista, /\{motivoLabel\(p\.motivos\?\.\[0\] \?\? p\.motivo \?\? ""\) \|\| "Pedido de moradia"\}/);
});
