/*
  E1387, vistoria guiada, F2 do servidor: a migração 0422 (contrato f2-servidor.2, #4887). O que conta:
   - as tabelas novas levam o prefixo vistoria_guiada_, com RLS e sem nenhuma gravação ou leitura direta (nem
     authenticated nem anon): tudo passa pelas funções, que conferem a conta (auth.uid()), a parte, a fase e o papel;
   - nenhuma coluna de coordenadas em tabela nenhuma da vistoria;
   - a mídia: origem só camera-do-app, vídeo sempre mudo, sha-256, um caminho por arquivo, prazo de confirmação;
   - o bucket privado, sem política nenhuma em storage.objects (nada se lista nem se lê sem link assinado);
   - a matriz fase × papel × ação do banco é a mesma do contrato (PERMISSOES);
   - o registro de estado do imóvel não se edita nem se apaga;
   - criar a vistoria e limpar só pelo servidor (service_role);
   - o aplicar leva a migração tal e qual; o rollback tira tudo.
  Roda: node --test tests/migracoes/vistoria-guiada-0422.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { ACOES, FASES, PERMISSOES } from "../../src/lib/vistoria-guiada/contrato-f2.ts";

const MIG = "supabase/migrations/0422_vistoria_guiada_f2.sql";
const APLICAR = "supabase/producao/aplicar-0422.sql";
const ROLLBACK = "supabase/producao/rollback/0422_rollback.sql";
const ler = (p: string) => {
  assert.ok(existsSync(p), `falta ${p}`);
  return readFileSync(p, "utf8");
};
const semComentarios = (t: string) => t.split("\n").filter((l) => !/^\s*--/.test(l)).join("\n").trim();
const TABELAS = [
  "vistoria_guiada_vistorias",
  "vistoria_guiada_comodos",
  "vistoria_guiada_itens",
  "vistoria_guiada_marcas",
  "vistoria_guiada_localizacoes",
  "vistoria_guiada_midias",
  "vistoria_guiada_sugestoes",
  "vistoria_guiada_conferencias",
  // ASSERÇÃO ALTERADA (f2-servidor.6, §63): mais uma tabela, a resposta da conferência ao cômodo marcado.
  "vistoria_guiada_conferencias_comodos",
  "vistoria_guiada_divergencias",
  "vistoria_guiada_registros",
  "vistoria_guiada_aceites",
  "vistoria_guiada_idempotencia",
];

test("as tabelas: prefixo vistoria_guiada_, RLS ligada, nenhuma leitura nem gravação direta de pessoa", () => {
  const sql = semComentarios(ler(MIG));
  const criadas = [...sql.matchAll(/create table if not exists public\.(\w+)/g)].map((m) => m[1]);
  assert.deepEqual(criadas.sort(), [...TABELAS].sort());
  for (const t of TABELAS) {
    assert.match(sql, new RegExp(`alter table public\\.${t} enable row level security;`), t);
    assert.match(sql, new RegExp(`revoke all on public\\.${t} from public, anon, authenticated;`), t);
  }
  assert.doesNotMatch(sql, /grant [^;]*on public\.vistoria_guiada_\w+ to [^;]*(authenticated|anon)/);
  assert.doesNotMatch(sql, /create policy [^;]*on public\.vistoria_guiada_/);
});

test("nenhuma coluna de coordenadas em tabela nenhuma da vistoria (cerca 4)", () => {
  const sql = semComentarios(ler(MIG));
  for (const m of sql.matchAll(/create table if not exists public\.(\w+) \(([\s\S]*?)\n\);/g)) {
    for (const linha of m[2].split("\n")) {
      const col = linha.trim().split(/\s+/)[0];
      assert.doesNotMatch(col, /^(lat|lng|lon|latitude|longitude|coord\w*|geo\w*|posicao\w*)$/i, `${m[1]}.${col}`);
    }
  }
});

test("a mídia: só camera-do-app, vídeo mudo, sha-256, um caminho por arquivo, prazo de confirmação", () => {
  const sql = semComentarios(ler(MIG));
  assert.match(sql, /origem text not null check \(origem = 'camera-do-app'\)/);
  assert.match(sql, /constraint vistoria_guiada_midias_som_chk check \(\(tipo = 'video'\) = \(som is not null\) and som is distinct from true\)/);
  assert.match(sql, /sha256 text not null check \(sha256 ~ '\^\[0-9a-f\]\{64\}\$'\)/);
  assert.match(sql, /caminho text not null unique/);
  assert.match(sql, /confirmar_ate timestamptz not null/);
  assert.match(sql, /mime text not null check \(mime in \('image\/jpeg', 'video\/mp4', 'video\/quicktime'\)\)/);
});

test("o bucket: privado, só os três tipos, até 100 MB, e nenhuma política em storage.objects", () => {
  const sql = semComentarios(ler(MIG));
  assert.match(sql, /insert into storage\.buckets \(id, name, public, file_size_limit, allowed_mime_types\)\s+values \('vistoria-guiada', 'vistoria-guiada', false, 104857600, array\['image\/jpeg', 'video\/mp4', 'video\/quicktime'\]\)/);
  assert.match(sql, /on conflict \(id\) do update set public = false/);
  assert.doesNotMatch(sql, /on storage\.objects/);
});

test("a matriz do banco (vistoria_guiada_permite) é a do contrato, ação a ação e fase a fase", () => {
  const sql = semComentarios(ler(MIG));
  const i = sql.indexOf("create or replace function public.vistoria_guiada_permite(");
  assert.ok(i >= 0);
  const corpo = sql.slice(i, sql.indexOf("$f$;", i));
  const linhas = [...corpo.matchAll(/when '(\w+)' then case p_fase((?:\s+when '\w+' then '\{[a-z,]*\}')+)/g)];
  const lidas: Record<string, Record<string, string[]>> = {};
  for (const l of linhas) {
    lidas[l[1]] = Object.fromEntries([...l[2].matchAll(/when '(\w+)' then '\{([a-z,]*)\}'/g)].map((x) => [x[1], x[2] ? x[2].split(",") : []]));
  }
  for (const a of ACOES) {
    for (const f of FASES) {
      assert.deepEqual([...(lidas[a]?.[f] ?? [])].sort(), [...PERMISSOES[a][f]].sort(), `${a}/${f}`);
    }
  }
});

test("as funções: das pessoas leem auth.uid() e conferem a matriz; criar e limpar só o servidor", () => {
  const sql = semComentarios(ler(MIG));
  const DAS_PESSOAS = [
    "vistoria_guiada_portao(uuid)",
    "vistoria_guiada_lista(text)",
    "vistoria_guiada_ler(uuid)",
    "vistoria_guiada_ponto(uuid)",
    "vistoria_guiada_localizacao(uuid, boolean, integer, timestamptz)",
    "vistoria_guiada_midia_pedir(uuid, jsonb)",
    "vistoria_guiada_midia_pendente(uuid, uuid)",
    "vistoria_guiada_midia_confirmar(uuid, uuid, numeric)",
    "vistoria_guiada_midia_recusar(uuid, uuid)",
    "vistoria_guiada_marca(uuid, text, text, text, text, timestamptz)",
    // ASSERÇÃO ALTERADA (f2-servidor.5, §61): mais uma função das pessoas, a marca do cômodo não vistoriado.
    "vistoria_guiada_nao_vistoriado(uuid, text, text)",
    // ASSERÇÃO ALTERADA (f2-servidor.6, §63): e a resposta da conferência ao cômodo marcado.
    "vistoria_guiada_responder_comodo(uuid, text, text, text, timestamptz)",
    "vistoria_guiada_sugestao(uuid, uuid, text, text, timestamptz)",
    "vistoria_guiada_enviar_captura(uuid)",
    "vistoria_guiada_conferir(uuid, text, text, text, uuid, timestamptz)",
    "vistoria_guiada_enviar_conferencia(uuid)",
    "vistoria_guiada_aceitar(uuid, integer)",
  ];
  const esc = (f: string) => f.replace(/[()]/g, "\\$&");
  for (const f of DAS_PESSOAS) {
    assert.match(sql, new RegExp(`revoke all on function public\\.${esc(f)} from public, anon;`), f);
    assert.match(sql, new RegExp(`grant execute on function public\\.${esc(f)} to authenticated;`), f);
  }
  for (const f of ["vistoria_guiada_criar(uuid, text, jsonb, integer)"]) {
    assert.match(sql, new RegExp(`revoke all on function public\\.${esc(f)} from public, anon, authenticated;`), f);
    assert.match(sql, new RegExp(`grant execute on function public\\.${esc(f)} to service_role;`), f);
  }
  // Toda função da vistoria é security definer com search_path fixo.
  for (const m of sql.matchAll(/create or replace function public\.(vistoria_guiada_\w+)\(([\s\S]*?)\$f\$/g)) {
    assert.match(m[2], /set search_path = public/, m[1]);
  }
  // Nenhuma função de pessoa recebe a conta de fora: a conta é sempre auth.uid().
  assert.doesNotMatch(sql, /p_conta/);
});

test("o registro de estado do imóvel não se edita nem se apaga; a captura só a escreve a conta da captura (trava 9.1)", () => {
  const sql = semComentarios(ler(MIG));
  assert.match(sql, /create trigger vistoria_guiada_registros_imutavel before update or delete on public\.vistoria_guiada_registros/);
  assert.match(sql, /create trigger vistoria_guiada_aceites_imutavel before update or delete on public\.vistoria_guiada_aceites/);
  // As escritas da captura passam por vistoria_guiada_exigir(..., 'marca'|...), que recusa quem não tem o papel.
  for (const a of ["localizacao", "midiaDaCaptura", "marca", "respostaDaSugestao", "enviarCaptura", "conferenciaDoItem", "enviarConferencia", "aceiteDoRegistro"]) {
    assert.match(sql, new RegExp(`vistoria_guiada_exigir\\(p_vistoria, '${a}'`), a);
  }
});

test("o aplicar leva a migração tal e qual e regista-se; o rollback tira tudo", () => {
  const mig = semComentarios(ler(MIG));
  const ap = semComentarios(ler(APLICAR));
  assert.match(ap, /^begin;/);
  assert.match(ap, /commit;$/);
  assert.ok(ap.includes(mig.replace(/^begin;\s*/, "").replace(/\s*commit;$/, "")), "o aplicar não leva a migração tal e qual");
  assert.match(ap, /insert into supabase_migrations\.schema_migrations \(version, name\)\s+select '20261221000422', '0422_vistoria_guiada_f2'\s+where not exists/);
  const rb = semComentarios(ler(ROLLBACK));
  for (const t of TABELAS) assert.match(rb, new RegExp(`drop table if exists public\\.${t}`), t);
  assert.match(rb, /delete from supabase_migrations\.schema_migrations where version = '20261221000422'/);
});

test("f2-servidor.3: a sugestão guarda a foto lida, e a leitura só a devolve se for uma mídia confirmada desta vistoria", () => {
  const sql = semComentarios(ler(MIG));
  assert.match(sql, /midia_id uuid references public\.vistoria_guiada_midias\(id\) on delete set null/);
  assert.match(sql, /'midiaId', \(select x\.id from public\.vistoria_guiada_midias x\s+where x\.id = s\.midia_id and x\.vistoria_id = v\.id and x\.confirmada_em is not null and x\.substituida_em is null\)/);
});

// ── f2-servidor.4 (§57): o coordenador confere dentroDoRaio (regra 2) e as pessoas/papéis entre entrada e saída ──

test(".4 regra 2: a localização guarda só o resultado (dentro/fora), a precisão e as horas; nunca coordenadas", () => {
  const sql = semComentarios(ler(MIG));
  const t = /create table if not exists public\.vistoria_guiada_localizacoes \(([\s\S]*?)\n\);/.exec(sql);
  assert.ok(t, "tabela das localizações");
  const colunas = t[1].split("\n").map((l) => l.trim().split(/\s+/)[0]).filter(Boolean);
  assert.deepEqual(colunas, ["id", "vistoria_id", "conta", "dentro_do_raio", "precisao_m", "medida_em", "recebida_em"]);
  assert.match(sql, /create or replace function public\.vistoria_guiada_localizacao\(p_vistoria uuid, p_dentro boolean, p_precisao integer, p_medida timestamptz\)/);
});

test(".4 pessoas: a leitura dá o nome das CONTAS da captura e da conferência; a criação troca-as entre entrada e saída", () => {
  const sql = semComentarios(ler(MIG));
  // ASSERÇÃO ALTERADA (f2-servidor.7, §70): cada parte leva também o papel, por isso o objeto já não fecha logo a seguir ao nome.
  assert.match(sql, /'pessoas', jsonb_build_object\(\s*'captura', jsonb_build_object\('nome', \(select pr\.full_name from public\.profiles pr where pr\.id = v\.conta_captura\),/);
  assert.match(sql, /'conferencia', jsonb_build_object\('nome', \(select pr\.full_name from public\.profiles pr where pr\.id = v\.conta_conferencia\),/);
  assert.match(sql, /case when p_momento = 'entrada' then c\.tenant_id else v_dono end,\s*case when p_momento = 'entrada' then v_dono else c\.tenant_id end,/);
});

test(".4 contestadoEm: a hora do servidor quando o item passa a contestado; fica enquanto contestado; sai noutro estado", () => {
  const sql = semComentarios(ler(MIG));
  assert.match(sql, /\n  contestado_em timestamptz,\n/);
  assert.match(sql, /constraint vistoria_guiada_conferencias_contestado_chk check \(\(estado = 'contestado'\) = \(contestado_em is not null\)\)/);
  assert.match(sql, /contestado_em = case when excluded\.estado <> 'contestado' then null\s*when vistoria_guiada_conferencias\.estado = 'contestado' then vistoria_guiada_conferencias\.contestado_em\s*else now\(\) end/);
  assert.match(sql, /jsonb_build_object\('estado', f\.estado, 'nota', f\.nota, 'fotoMidiaId', f\.foto_midia_id, 'contestadoEm', f\.contestado_em\)/);
});

// ── §61 do coordenador: B1 (o rollback não apaga a prova), B2 (prazo da localização) e a f2-servidor.5 ──

test("§61 B1: o rollback recusa-se a correr se houver registro de estado ou mídia confirmada; sem dados, corre", () => {
  const rb = semComentarios(ler(ROLLBACK));
  const guarda = rb.indexOf("do $$");
  assert.ok(guarda > 0, "falta a guarda");
  const primeiroDrop = rb.indexOf("drop ");
  assert.ok(guarda < primeiroDrop, "a guarda vem antes de qualquer drop");
  const corpo = rb.slice(guarda, rb.indexOf("end $$;", guarda));
  // Tabela ausente (rollback repetido): a guarda não falha; os exists ficam dentro do if da tabela.
  assert.match(corpo, /if to_regclass\('public\.vistoria_guiada_registros'\) is not null then\s+if exists \(select 1 from public\.vistoria_guiada_registros\)/);
  assert.match(corpo, /if to_regclass\('public\.vistoria_guiada_midias'\) is not null then\s+if exists \(select 1 from public\.vistoria_guiada_midias where confirmada_em is not null\)/);
  assert.equal(corpo.match(/raise exception 'há vistorias guiadas registadas: exportar antes'/g)?.length, 2);
  assert.match(rb, /drop function if exists public\.vistoria_guiada_nao_vistoriado\(uuid, text, text\);/);
});

test("§61 B2: a localização e os cômodos (com o motivo de não vistoriado) entram no inventário com o prazo da disputa", async () => {
  const { INVENTARIO, SEM_DADO_PESSOAL } = await import("../../src/config/retencao.ts");
  const midias = INVENTARIO.find((x) => x.id === "vistoria_guiada_midias");
  assert.ok(midias);
  for (const id of ["vistoria_guiada_localizacoes", "vistoria_guiada_comodos"]) {
    const x = INVENTARIO.find((y) => y.id === id);
    assert.ok(x, id);
    assert.equal(x.origem, `public.${id}`);
    for (const k of ["prazoDias", "gatilho", "modo", "base", "fase"] as const) assert.equal(x[k], midias[k], `${id}.${k}`);
  }
  assert.equal("vistoria_guiada_comodos" in SEM_DADO_PESSOAL, false, "o motivo é texto da pessoa: os cômodos saem da lista sem dado pessoal");
});

test(".5 o cômodo não vistoriado: a marca, a porta, a regra do envio, a marca que sai com a foto e o registro derivado", () => {
  const sql = semComentarios(ler(MIG));
  assert.match(sql, /\n  nao_vistoriado_motivo text check \(nao_vistoriado_motivo is null or char_length\(nao_vistoriado_motivo\) between 1 and 280\),\n  nao_vistoriado_em timestamptz,/);
  assert.match(sql, /constraint vistoria_guiada_comodos_nao_vistoriado_chk check \(\(nao_vistoriado_motivo is null\) = \(nao_vistoriado_em is null\)\)/);
  const f = sql.slice(sql.indexOf("create or replace function public.vistoria_guiada_nao_vistoriado("));
  const fn = f.slice(0, f.indexOf("$f$;", f.indexOf("$f$") + 3));
  assert.match(fn, /vistoria_guiada_exigir\(p_vistoria, 'naoVistoriado', true\)/);
  assert.match(fn, /if exists \(select 1 from public\.vistoria_guiada_midias x where x\.vistoria_id = v\.id and x\.comodo_id = p_comodo\s+and x\.finalidade = 'captura' and x\.confirmada_em is not null and x\.substituida_em is null\) then\s+perform public\.vistoria_guiada_erro\('fase_nao_permite'\);/);
  // enviar-captura: as vagas e as marcas dos itens só se pedem num cômodo não marcado.
  const e = sql.slice(sql.indexOf("create or replace function public.vistoria_guiada_enviar_captura("));
  const env = e.slice(0, e.indexOf("$f$;", e.indexOf("$f$") + 3));
  assert.match(env, /where c\.vistoria_id = v\.id and c\.nao_vistoriado_motivo is null and not exists/);
  assert.match(env, /where i\.vistoria_id = v\.id and m\.estado is null and k\.nao_vistoriado_motivo is null/);
  // A mídia da captura confirmada tira a marca do cômodo.
  const c = sql.slice(sql.indexOf("create or replace function public.vistoria_guiada_midia_confirmar("));
  const conf = c.slice(0, c.indexOf("$f$;", c.indexOf("$f$") + 3));
  assert.match(conf, /if m\.finalidade = 'captura' then\s+update public\.vistoria_guiada_comodos set nao_vistoriado_motivo = null, nao_vistoriado_em = null\s+where vistoria_id = v\.id and id = m\.comodo_id and nao_vistoriado_motivo is not null;/);
  // O registro: os itens de um cômodo marcado ficam «Não verificado», por derivação (a decisão da divergência vem antes).
  assert.match(sql, /'estado', coalesce\(d\.estado_final, case when c\.nao_vistoriado_motivo is not null then 'Não verificado' end, m\.estado\)/);
  // A leitura dá a marca do cômodo.
  assert.match(sql, /'naoVistoriado', case when c\.nao_vistoriado_motivo is null then null else jsonb_build_object\('motivo', c\.nao_vistoriado_motivo\) end/);
});

// ── f2-servidor.6 (§63): a resposta da conferência por cômodo marcado ──

const corpoDe = (sql: string, nome: string) => {
  const i = sql.indexOf(`create or replace function public.${nome}(`);
  assert.ok(i >= 0, nome);
  return sql.slice(i, sql.indexOf("$f$;", sql.indexOf("$f$", i) + 3));
};

test(".6 a resposta guarda-se ligada ao cômodo, nunca como item; contestado exige motivo e a hora do servidor", () => {
  const sql = semComentarios(ler(MIG));
  const t = /create table if not exists public\.vistoria_guiada_conferencias_comodos \(([\s\S]*?)\n\);/.exec(sql);
  assert.ok(t, "tabela da resposta por cômodo");
  assert.match(t[1], /comodo_id text not null/);
  assert.doesNotMatch(t[1], /item_id/);
  assert.match(t[1], /estado text not null check \(estado in \('aceito', 'contestado'\)\)/);
  assert.match(t[1], /motivo text check \(motivo is null or char_length\(motivo\) between 1 and 280\)/);
  assert.match(t[1], /check \(\(estado = 'contestado'\) = \(motivo is not null\)\)/);
  assert.match(t[1], /check \(\(estado = 'contestado'\) = \(contestado_em is not null\)\)/);
  assert.match(t[1], /foreign key \(vistoria_id, comodo_id\) references public\.vistoria_guiada_comodos\(vistoria_id, id\) on delete cascade/);
  assert.match(sql, /alter table public\.vistoria_guiada_conferencias_comodos enable row level security;/);
  // A divergência do cômodo: item ou cômodo, nunca os dois.
  assert.match(sql, /constraint vistoria_guiada_divergencias_alvo_chk check \(\(item_id is null\) <> \(comodo_id is null\)\)/);
  assert.match(sql, /unique \(vistoria_id, comodo_id\)/);
});

test(".6 responder ao cômodo: só a conferência na conferência, só um cômodo marcado; item a item num cômodo marcado é recusado", () => {
  const sql = semComentarios(ler(MIG));
  const f = corpoDe(sql, "vistoria_guiada_responder_comodo");
  assert.match(f, /vistoria_guiada_exigir\(p_vistoria, 'respostaDoComodo', true\)/);
  assert.match(f, /and nao_vistoriado_motivo is not null/);
  assert.match(f, /p_estado = 'contestado' and v_motivo is null/);
  const c = corpoDe(sql, "vistoria_guiada_conferir");
  assert.match(c, /k\.nao_vistoriado_motivo is not null\) then\s+perform public\.vistoria_guiada_erro\('fase_nao_permite'\);/);
});

test(".6 envios: a captura não abre conferência de item num cômodo marcado; a conferência exige a resposta de cada cômodo marcado e abre a divergência pendente", () => {
  const sql = semComentarios(ler(MIG));
  const cap = corpoDe(sql, "vistoria_guiada_enviar_captura");
  assert.match(cap, /insert into public\.vistoria_guiada_conferencias \(vistoria_id, item_id\)\s+select v\.id, i\.id from public\.vistoria_guiada_itens i\s+join public\.vistoria_guiada_comodos k on k\.vistoria_id = i\.vistoria_id and k\.id = i\.comodo_id\s+where i\.vistoria_id = v\.id and k\.nao_vistoriado_motivo is null/);
  const conf = corpoDe(sql, "vistoria_guiada_enviar_conferencia");
  assert.match(conf, /coalesce\(f\.estado, 'aberto'\) = 'aberto' and k\.nao_vistoriado_motivo is null/);
  assert.match(conf, /jsonb_build_object\('tipo', 'comodo', 'comodoId', k\.id\)/);
  assert.match(conf, /insert into public\.vistoria_guiada_divergencias \(vistoria_id, comodo_id, tipo\)\s+select v\.id, r\.comodo_id, 'pendente' from public\.vistoria_guiada_conferencias_comodos r/);
});

test(".6 a leitura dá conferenciaDosComodos e o comodoId da divergência; o retrato leva a resposta do cômodo", () => {
  const sql = semComentarios(ler(MIG));
  assert.match(sql, /'conferenciaDosComodos', coalesce\(\(select jsonb_object_agg\(r\.comodo_id, jsonb_build_object\('estado', r\.estado, 'motivo', r\.motivo, 'contestadoEm', r\.contestado_em\)\)/);
  assert.match(sql, /'divergencias', coalesce\(\(select jsonb_agg\(jsonb_build_object\('id', d\.id, 'itemId', d\.item_id, 'comodoId', d\.comodo_id,/);
  assert.match(sql, /'conferencia', \(select r\.estado from public\.vistoria_guiada_conferencias_comodos r where r\.vistoria_id = p_vistoria and r\.comodo_id = k\.id\)/);
  const rb = semComentarios(ler(ROLLBACK));
  assert.match(rb, /drop function if exists public\.vistoria_guiada_responder_comodo\(uuid, text, text, text, timestamptz\);/);
});

test(".6 retenção: a resposta por cômodo (com o motivo) tem o prazo da disputa", async () => {
  const { INVENTARIO } = await import("../../src/config/retencao.ts");
  const midias = INVENTARIO.find((x) => x.id === "vistoria_guiada_midias");
  const x = INVENTARIO.find((y) => y.id === "vistoria_guiada_conferencias_comodos");
  assert.ok(midias && x);
  for (const k of ["prazoDias", "gatilho", "modo", "base", "fase"] as const) assert.equal(x[k], midias[k], k);
});

// ── §68, cura B: os filtros de texto também na base (a chamada direta à função, sem a rota) ──

test("§68 B: vistoria_guiada_texto_ok recusa telefone, e-mail, CPF e RG, pelas regras das mensagens (contem_documento e os padrões do mask_contact)", () => {
  const sql = semComentarios(ler(MIG));
  const f = corpoDe(sql, "vistoria_guiada_texto_ok");
  assert.match(f, /^create or replace function public\.vistoria_guiada_texto_ok\(t text\) returns boolean\s+language plpgsql immutable set search_path = public/);
  // Os ids e o número de um documento da plataforma (6 dígitos) não são contato, como no contact-guard.ts.
  assert.match(f, /\[0-9a-f\]\{8\}-\[0-9a-f\]\{4\}-\[0-9a-f\]\{4\}-\[0-9a-f\]\{4\}-\[0-9a-f\]\{12\}/);
  assert.match(f, /\(REC\|CAU\|DEV\|PRV\|CND\|PRT\|ENC\|INF\|RPG\|RSV\|REG\|VIS\|DOS\)-\(20\\d\{2\}\)-/);
  assert.match(f, /if public\.contem_documento\(r\) then return false; end if;/);
  assert.match(f, /\[\[:alnum:\]_\.\+-\]\+@\[\[:alnum:\]_-\]\+\\\.\[\[:alnum:\]_\.-\]\{2,\}/);
  assert.match(f, /\\\+\?\\d\[\[:digit:\]\[:space:\]\(\)\.-\]\{7,\}\\d/);
  assert.match(f, /between 10 and 13 then return false;/);
  // Recusa, nunca mascara: devolve só verdadeiro ou falso, e nenhuma pessoa a chama de fora.
  assert.doesNotMatch(f, /protegido/);
  assert.match(sql, /revoke all on function public\.vistoria_guiada_texto_ok\(text\) from public, anon, authenticated;/);
});

test("§68 B: as cinco funções que gravam texto livre chamam vistoria_guiada_texto_ok antes de gravar (pedido_invalido)", () => {
  const sql = semComentarios(ler(MIG));
  for (const [fn, campo] of [
    ["vistoria_guiada_marca", "p_nota"],
    ["vistoria_guiada_conferir", "p_nota"],
    ["vistoria_guiada_sugestao", "p_correcao"],
    ["vistoria_guiada_nao_vistoriado", "v_motivo"],
    ["vistoria_guiada_responder_comodo", "v_motivo"],
  ]) {
    const f = corpoDe(sql, fn);
    const guarda = `if not public.vistoria_guiada_texto_ok(${campo}) then perform public.vistoria_guiada_erro('pedido_invalido'); end if;`;
    const i = f.indexOf(guarda);
    assert.ok(i > 0, `${fn}: falta a guarda de ${campo}`);
    const escrita = f.search(/\b(insert into|update) public\.vistoria_guiada_/);
    assert.ok(escrita > i, `${fn}: a guarda vem depois da escrita`);
  }
  const rb = semComentarios(ler(ROLLBACK));
  assert.match(rb, /drop function if exists public\.vistoria_guiada_texto_ok\(text\);/);
});

// ── f2-servidor.7 (§70): o papel de cada parte, lido das contas ──

test(".7 a leitura dá o papel de cada parte comparando a conta com o contrato (morador = tenant_id; proprietario = owner_id), nunca pelo momento", () => {
  const sql = semComentarios(ler(MIG));
  const f = corpoDe(sql, "vistoria_guiada_ler");
  const i = f.indexOf("'pessoas', jsonb_build_object(");
  const bloco = f.slice(i, f.indexOf("'comodos'", i));
  for (const conta of ["conta_captura", "conta_conferencia"]) {
    assert.match(bloco, new RegExp(`'papel', \\(select case when v\\.${conta} = c\\.tenant_id then 'morador' when v\\.${conta} = p\\.owner_id then 'proprietario' end\\s+from public\\.contratos c join public\\.properties p on p\\.id = c\\.property_id where c\\.id = v\\.contrato_id\\)`), conta);
  }
  assert.doesNotMatch(bloco, /momento/, "o servidor não deduz o papel pelo momento");
});
