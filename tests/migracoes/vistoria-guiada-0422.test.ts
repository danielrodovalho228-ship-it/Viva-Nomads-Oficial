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
  assert.match(sql, /'pessoas', jsonb_build_object\(\s*'captura', jsonb_build_object\('nome', \(select pr\.full_name from public\.profiles pr where pr\.id = v\.conta_captura\)\),\s*'conferencia', jsonb_build_object\('nome', \(select pr\.full_name from public\.profiles pr where pr\.id = v\.conta_conferencia\)\)\)/);
  assert.match(sql, /case when p_momento = 'entrada' then c\.tenant_id else v_dono end,\s*case when p_momento = 'entrada' then v_dono else c\.tenant_id end,/);
});

test(".4 contestadoEm: a hora do servidor quando o item passa a contestado; fica enquanto contestado; sai noutro estado", () => {
  const sql = semComentarios(ler(MIG));
  assert.match(sql, /\n  contestado_em timestamptz,\n/);
  assert.match(sql, /constraint vistoria_guiada_conferencias_contestado_chk check \(\(estado = 'contestado'\) = \(contestado_em is not null\)\)/);
  assert.match(sql, /contestado_em = case when excluded\.estado <> 'contestado' then null\s*when vistoria_guiada_conferencias\.estado = 'contestado' then vistoria_guiada_conferencias\.contestado_em\s*else now\(\) end/);
  assert.match(sql, /jsonb_build_object\('estado', f\.estado, 'nota', f\.nota, 'fotoMidiaId', f\.foto_midia_id, 'contestadoEm', f\.contestado_em\)/);
});
