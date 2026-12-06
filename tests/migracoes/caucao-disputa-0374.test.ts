/*
  Roda: node --test tests/migracoes/caucao-disputa-0374.test.ts
  0374 (E1261 PR 3; ESPEC-E1261 v21, secções 6 e 10.5; PRONTIDAO-E1261-PR3-v7, secção 4; lotes 28, 29 e 31): a disputa dos
  descontos — as propostas de acordo, o fim da disputa, o arquivamento por ciclos, as versões do dossiê com o prefixo DOS, o
  termo final sem devolução nova, as quatro funções e a guarda da retirada. Só LÊ o texto: a prova que afirma o
  comportamento é a EXECUTADA (spec t1817).
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const sql = (s: string) => s.replace(/--[^\n]*/g, "").replace(/\s+/g, " ").trim();
const ler = (p: string) => (existsSync(p) ? sql(readFileSync(p, "utf8")) : "");
const MIG = ler("supabase/migrations/0374_caucao_disputa_e1261.sql");
const APLICAR = ler("supabase/producao/aplicar-0374.sql");
const ROLLBACK = ler("supabase/producao/rollback/0374_rollback.sql");
const FUNCOES = [
  "public.propor_acordo_caucao(uuid, text, uuid, numeric, timestamptz, uuid)",
  "public.aceitar_acordo_caucao(uuid, uuid, text, uuid, timestamptz)",
  "public.registrar_resultado_caucao(uuid, text, numeric, text, text, uuid, timestamptz)",
  "public.arquivar_disputa_caucao(uuid, timestamptz)",
];
const TABELAS = ["caucao_propostas_acordo", "caucao_disputa_arquivamentos", "caucao_dossies"];

test("0374: as três tabelas, as colunas do fim da disputa, a leitura só pelas partes, na migração e no aplicar", () => {
  for (const [nome, s] of Object.entries({ "migração": MIG, "aplicar-0374": APLICAR })) {
    assert.ok(s, `${nome} existe`);
    for (const t of TABELAS) {
      assert.ok(s.includes(`create table if not exists public.${t} (`), `${nome}: ${t}`);
      assert.ok(s.includes(`alter table public.${t} enable row level security;`), `${nome}: RLS em ${t}`);
      assert.ok(s.includes(`revoke all on public.${t} from anon, authenticated;`), `${nome}: ninguém escreve em ${t}`);
      assert.ok(s.includes(`grant select on public.${t} to authenticated;`), `${nome}: lê-se ${t}`);
      assert.match(s, new RegExp(`create policy "${t}: as partes leem" on public\\.${t} for select to authenticated using \\(public\\.pode_ver_contrato\\(contrato_id\\)\\);`), `${nome}: só as partes leem ${t}`);
    }
    assert.match(s, /create unique index if not exists caucao_propostas_acordo_uma_aberta on public\.caucao_propostas_acordo \(contrato_id\) where status = 'aberta';/, `${nome}: uma proposta aberta de cada vez`);
    assert.match(s, /create unique index if not exists caucao_disputa_arquivamentos_um_aberto on public\.caucao_disputa_arquivamentos \(contrato_id\) where retomada_em is null;/, `${nome}: um arquivamento aberto de cada vez`);
    assert.ok(s.includes("unique (contrato_id, versao)") && s.includes("unique (contrato_id, marca_linha_do_tempo)"), `${nome}: versão e marca únicas por contrato`);
    for (const c of ["disputa_fim_em timestamptz", "disputa_saida text", "disputa_valor numeric(12, 2)", "disputa_documento_path text", "disputa_registrado_papel text", "disputa_movimento_em timestamptz", "aviso_arquivamento_em timestamptz"]) assert.ok(s.includes(`add column if not exists ${c}`), `${nome}: ${c}`);
    assert.ok(s.includes("disputa_saida in ('acordo', 'vistoriador', 'juizado')"), `${nome}: as três saídas`);
    assert.ok(s.includes("add column if not exists encerramento_contrato_id uuid references public.contratos (id) on delete set null"), `${nome}: o termo final sem devolução nova`);
    assert.ok(s.includes("when 'DOS' then 'DOS'"), `${nome}: o contador do dossiê`);
    assert.ok(s.includes("'VIS', 'DOS')"), `${nome}: o prefixo DOS no registo`);
  }
});

test("0374: as quatro funções — security definer, search_path fixo, só o serviço, nada engolido, a linha dos prazos presa", () => {
  for (const [nome, s] of Object.entries({ "migração": MIG, "aplicar-0374": APLICAR })) {
    for (const f of FUNCOES) {
      const n = f.slice(0, f.indexOf("("));
      assert.match(s, new RegExp(`create or replace function ${n.replace(".", "\\.")}\\([^)]*\\) returns jsonb language plpgsql security definer set search_path = public as \\$f\\$`), `${nome}: ${n}`);
      assert.ok(s.includes(`revoke all on function ${f} from public, anon, authenticated;`), `${nome}: ${n} fora do público`);
      assert.ok(s.includes(`grant execute on function ${f} to service_role;`), `${nome}: ${n} para o serviço`);
      const corpo = s.slice(s.indexOf(`create or replace function ${n}(`), s.indexOf("$f$;", s.indexOf(`create or replace function ${n}(`)) + 4);
      assert.match(corpo, /from public\.caucao_prazos where contrato_id = p_contrato for update/, `${nome}: ${n} prende a linha dos prazos`);
      assert.doesNotMatch(corpo, /exception when|commit|rollback/i, `${nome}: ${n} não engole erro`);
    }
    assert.match(s, /create trigger caucao_desconto_itens_retirada_na_disputa before update of status on public\.caucao_desconto_itens/, `${nome}: a guarda da retirada`);
  }
});

test("lote 35, ponto B: os limites conferidos de novo debaixo da trava; a retirada que sobe o piso deixa a proposta sem efeito", () => {
  const LIMITES = "public.limites_da_disputa_caucao(uuid, uuid)";
  for (const [nome, s] of Object.entries({ "migração": MIG, "aplicar-0374": APLICAR })) {
    const ini = s.indexOf("create or replace function public.limites_da_disputa_caucao(");
    assert.ok(ini > 0, `${nome}: a conta dos limites`);
    const conta = s.slice(ini, s.indexOf("$f$;", ini) + 4);
    assert.match(conta, /security definer set search_path = public/, `${nome}: security definer, search_path fixo`);
    assert.match(conta, /from public\.pagamentos_bloco where contrato_id = p_contrato and tipo = 'caucao' and confirmado_pelo_inquilino and anulado_em is null/, `${nome}: a caução é a de valorDaCaucaoRecebida`);
    assert.match(conta, /status <> 'retirado'/, `${nome}: o piso conta os descontos não retirados`);
    assert.ok(s.includes(`revoke all on function ${LIMITES} from public, anon, authenticated;`), `${nome}: a conta fora do público`);
    for (const f of ["propor_acordo_caucao", "aceitar_acordo_caucao", "registrar_resultado_caucao"]) {
      const i = s.indexOf(`create or replace function public.${f}(`);
      const corpo = s.slice(i, s.indexOf("$f$;", i) + 4);
      const trava = corpo.indexOf("for update");
      const conferencia = corpo.indexOf("public.limites_da_disputa_caucao(p_contrato)");
      assert.ok(conferencia > trava && trava > 0, `${nome}: ${f} confere os limites depois de prender a linha dos prazos`);
      assert.ok(corpo.includes("'motivo', 'fora_dos_limites'"), `${nome}: ${f} responde fora_dos_limites`);
    }
    const g = s.indexOf("create or replace function public.caucao_desconto_itens_retirada_na_disputa(");
    const guarda = s.slice(g, s.indexOf("$f$;", g) + 4);
    assert.match(guarda, /public\.limites_da_disputa_caucao\(new\.contrato_id, new\.id\)/, `${nome}: a guarda lê o piso novo, sem o item que sai`);
    assert.match(guarda, /set status = 'sem_efeito', respondida_em = now\(\) where contrato_id = new\.contrato_id and status = 'aberta' and valor < v_piso/, `${nome}: a proposta abaixo do piso novo fica sem efeito`);
  }
  assert.ok(ROLLBACK.indexOf(`drop function if exists ${LIMITES};`) > ROLLBACK.indexOf("raise exception"), "o rollback tira a conta dos limites");
});

test("aplicar-0374: transação curta e registo com o nome", () => {
  assert.match(APLICAR, /^begin; set local lock_timeout = '5s';[\s\S]*commit;$/);
  assert.match(APLICAR, /insert into supabase_migrations\.schema_migrations \(version, name\) select '20261129000374', '0374_caucao_disputa_e1261' where not exists/);
});

test("rollback da 0374: com dado novo levanta erro antes de mudar; senão tira tudo e repõe o que a 0074, a 0175 e a 0216 deixaram", () => {
  assert.match(ROLLBACK, /^begin; set local lock_timeout = '5s';[\s\S]*commit;$/);
  const erro = ROLLBACK.indexOf("raise exception");
  assert.ok(erro > 0, "levanta erro quando há dados");
  const antes = ROLLBACK.slice(0, erro);
  for (const c of [...TABELAS, "disputa_fim_em", "disputa_movimento_em", "aviso_arquivamento_em", "encerramento_contrato_id", "'DOS'"]) assert.ok(antes.includes(c), `confere ${c} antes`);
  for (const f of FUNCOES) assert.ok(ROLLBACK.indexOf(`drop function if exists ${f};`) > erro, `tira ${f}`);
  for (const t of TABELAS) assert.ok(ROLLBACK.indexOf(`drop table if exists public.${t};`) > erro, `tira ${t}`);
  assert.ok(ROLLBACK.includes("when 'VIS' then 'VIS' end;"), "repõe o contador da 0216");
  assert.ok(ROLLBACK.includes("'REG', 'NFSE', 'VIS') )"), "repõe os prefixos da 0216");
  assert.ok(ROLLBACK.includes("raise exception 'termo de devolução sem acerto' using errcode = '23514';"), "repõe a emissão da 0074");
  assert.ok(ROLLBACK.includes("check ((pagamento_id is null) <> (acerto_id is null))"), "repõe a origem da fila da 0175");
  assert.ok(ROLLBACK.indexOf("delete from supabase_migrations.schema_migrations where version = '20261129000374';") > erro);
});
