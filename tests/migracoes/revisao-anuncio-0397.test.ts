/*
  Central da equipe, fatia 1b: a migração 0397 cria a revisão de anúncios. O que conta:
   - a tabela revisoes_anuncio com os estados de src/lib/central/revisao-anuncio.ts, uma revisão à espera por anúncio,
     devolvido só com motivo, e decidido com quem e quando;
   - o dono lê só as revisões dos anúncios dele; o admin lê todas; ninguém grava direto (só as duas funções, que só o
     servidor executa);
   - O BANCO impede o anúncio novo de ir ao ar sem a Central: rascunho → active só pela função que decide (que confere o
     documento aprovado e escreve no registo de acções na mesma transação); nenhuma sessão de pessoa publica um
     rascunho. O gatilho corre depois do das 8 fotos;
   - o aplicar leva a migração tal e qual; o rollback tira tudo (os anúncios à espera continuam rascunho).
  Roda: node --test tests/migracoes/revisao-anuncio-0397.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { ESTADOS_REVISAO } from "../../src/lib/central/revisao-anuncio.ts";

const MIG = "supabase/migrations/0397_revisao_anuncios.sql";
const APLICAR = "supabase/producao/aplicar-0397.sql";
const ROLLBACK = "supabase/producao/rollback/0397_rollback.sql";
const ler = (p: string) => {
  assert.ok(existsSync(p), `falta ${p}`);
  return readFileSync(p, "utf8");
};
const semComentarios = (t: string) => t.split("\n").filter((l) => !/^\s*--/.test(l)).join("\n").trim();
const corpoDaFuncao = (sql: string, nome: string) => {
  const i = sql.indexOf(`create or replace function public.${nome}(`);
  assert.ok(i >= 0, `achei a função ${nome}`);
  const abre = sql.indexOf("$f$", i);
  const fecha = sql.indexOf("$f$", abre + 3);
  return { cabeca: sql.slice(i, abre), corpo: sql.slice(abre + 3, fecha) };
};

test("a tabela: os estados do código, uma à espera por anúncio, devolvido só com motivo, decisão com quem e quando", () => {
  const sql = semComentarios(ler(MIG));
  const m = sql.match(/revisoes_anuncio_estado_chk check \(estado in \(([^)]*)\)\)/);
  assert.ok(m, "achei a lista de estados");
  assert.deepEqual(m[1].split(",").map((s) => s.trim().replace(/^'|'$/g, "")), [...ESTADOS_REVISAO]);
  assert.match(sql, /property_id uuid not null references public\.properties\(id\) on delete cascade/);
  assert.match(sql, /create unique index if not exists revisoes_anuncio_uma_a_espera\s+on public\.revisoes_anuncio \(property_id\) where estado = 'aguardando'/);
  assert.match(sql, /constraint revisoes_anuncio_motivo_chk check \(\(estado = 'devolvido'\) = \(motivo is not null\)\)/);
  assert.match(sql, /motivo text check \(motivo is null or char_length\(motivo\) between 3 and 500\)/);
  assert.match(sql, /constraint revisoes_anuncio_decisao_chk check \(\(estado = 'aguardando'\) = \(decidido_em is null and decidido_por is null\)\)/);
});

test("quem lê e quem grava: o dono o seu, o admin tudo; gravar só pelas funções do servidor", () => {
  const sql = semComentarios(ler(MIG));
  assert.match(sql, /alter table public\.revisoes_anuncio enable row level security;/);
  assert.match(sql, /revoke all on public\.revisoes_anuncio from public, anon, authenticated, service_role;/);
  assert.match(sql, /grant select on public\.revisoes_anuncio to authenticated, service_role;/);
  assert.match(sql, /create policy "revisoes_anuncio: dono le as suas" on public\.revisoes_anuncio\s+for select to authenticated using \(owner_id = auth\.uid\(\)\);/);
  assert.match(sql, /create policy "revisoes_anuncio: admin le" on public\.revisoes_anuncio\s+for select to authenticated using \(public\.is_admin\(\)\);/);
  assert.doesNotMatch(sql, /grant (insert|update|delete|all)[^;]*revisoes_anuncio/);
  for (const f of ["enviar_anuncio_para_revisao(uuid, uuid)", "decidir_revisao_anuncio(uuid, uuid, text, text)"]) {
    assert.match(sql, new RegExp(`revoke all on function public\\.${f.replace(/[()]/g, "\\$&")} from public, anon, authenticated;`));
    assert.match(sql, new RegExp(`grant execute on function public\\.${f.replace(/[()]/g, "\\$&")} to service_role;`));
  }
});

test("enviar: só o dono, só rascunho, uma à espera (reenviar não duplica)", () => {
  const { cabeca, corpo } = corpoDaFuncao(semComentarios(ler(MIG)), "enviar_anuncio_para_revisao");
  assert.match(cabeca, /security definer/);
  assert.match(cabeca, /set search_path = public/);
  assert.match(corpo, /where id = p_property and owner_id = p_owner/);
  assert.match(corpo, /status::text <> 'draft'/);
  assert.match(corpo, /where property_id = p_property and estado = 'aguardando'/);
  // Reenviar com uma revisão já à espera devolve a mesma, antes de inserir (Pista 3, #4617, M9: sem isto, o reenvio bate
  // no índice único e falha).
  assert.match(corpo, /estado = 'aguardando';\s*if found then\s*return v_id;\s*end if;\s*insert into public\.revisoes_anuncio/);
});

test("decidir: admin no registo, documento aprovado, anúncio no ar e revisão decidida, tudo na mesma transação", () => {
  const { cabeca, corpo } = corpoDaFuncao(semComentarios(ler(MIG)), "decidir_revisao_anuncio");
  assert.match(cabeca, /security definer/);
  assert.match(corpo, /p_decisao not in \('aprovar', 'devolver'\)/);
  assert.match(corpo, /where property_id = p_property and estado = 'aguardando'\s+for update/);
  // Aprovar: o documento vigente aprovado, o registo, o anúncio no ar (e o rascunho limpo), a revisão aprovada.
  const aprovar = corpo.slice(corpo.indexOf("if p_decisao = 'aprovar' then"), corpo.indexOf("else"));
  assert.match(aprovar, /public\.documento_vigente_status\(p_property, r\.owner_id\) <> 'approved'/);
  assert.match(aprovar, /public\.registar_acao_equipe\(p_autor, 'anuncio_aprovado', 'anuncio', p_property::text, v_titulo, null\)/);
  assert.match(aprovar, /update public\.properties set status = 'active', draft_data = null where id = p_property and status::text = 'draft'/);
  assert.match(aprovar, /set estado = 'aprovado', decidido_por = p_autor, decidido_em = now\(\)/);
  assert.ok(aprovar.indexOf("registar_acao_equipe") < aprovar.indexOf("update public.properties"), "escreve no registo antes de pôr no ar");
  // Devolver: o registo com o motivo (o registo recusa devolver sem motivo) e a revisão devolvida com o motivo.
  const devolver = corpo.slice(corpo.indexOf("else"));
  assert.match(devolver, /public\.registar_acao_equipe\(p_autor, 'anuncio_devolvido', 'anuncio', p_property::text, v_titulo, p_motivo\)/);
  assert.match(devolver, /set estado = 'devolvido', motivo = btrim\(p_motivo\), decidido_por = p_autor, decidido_em = now\(\)/);
  assert.doesNotMatch(devolver, /update public\.properties/);
});

test("o banco impede o anúncio novo de ir ao ar sem a Central (e corre depois do gatilho das 8 fotos)", () => {
  const sql = semComentarios(ler(MIG));
  const { corpo } = corpoDaFuncao(sql, "properties_exige_revisao_central");
  // Pista 3 (#4617, defeito 1): inserir já pausado "pelo dono" e reativar depois contornava a Central. A sessão de pessoa
  // só insere rascunho; e o rascunho só vai a active pela função que decide.
  assert.match(corpo, /tg_op = 'INSERT' and new\.status::text <> 'draft'/);
  assert.match(corpo, /tg_op = 'UPDATE' and old\.status::text = 'draft' and new\.status::text = 'active'/);
  assert.match(corpo, /current_user not in \('postgres', 'supabase_admin', 'service_role'\)/);
  assert.match(corpo, /raise exception 'O anúncio novo vai ao ar com a aprovação da Central da Viva\.' using errcode = '42501'/);
  assert.match(sql, /create trigger trg_properties_zz_revisao_central\s+before insert or update of status on public\.properties\s+for each row execute function public\.properties_exige_revisao_central\(\);/);
  // Os gatilhos "before" correm por ordem do nome: este depois do trg_properties_z_min_photos (a recusa das 8 fotos fica a mesma).
  assert.ok("trg_properties_zz_revisao_central" > "trg_properties_z_min_photos");
  // Nenhuma sessão de pessoa passa: nem o dono, nem o admin pela API (sem exceção por is_admin()).
  assert.doesNotMatch(corpo, /is_admin|authenticated/);
});

test("aplicar leva a migração e marca a versão; o rollback tira tudo", () => {
  const mig = semComentarios(ler(MIG));
  const aplicar = ler(APLICAR);
  assert.ok(aplicar.includes(mig), "o aplicar contém a migração tal e qual");
  assert.match(aplicar, /select '20261212000397', '0397_revisao_anuncios'\s+where not exists/);
  const rb = semComentarios(ler(ROLLBACK));
  assert.match(rb, /drop trigger if exists trg_properties_zz_revisao_central on public\.properties;/);
  assert.match(rb, /drop function if exists public\.properties_exige_revisao_central\(\);/);
  assert.match(rb, /drop function if exists public\.decidir_revisao_anuncio\(uuid, uuid, text, text\);/);
  assert.match(rb, /drop function if exists public\.enviar_anuncio_para_revisao\(uuid, uuid\);/);
  assert.match(rb, /drop table if exists public\.revisoes_anuncio;/);
  assert.match(rb, /delete from supabase_migrations\.schema_migrations where version = '20261212000397';/);
});
