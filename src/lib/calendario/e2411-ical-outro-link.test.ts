/*
  iCal (Airbnb, Booking, Vrbo), decisão do Daniel: a sincronização entra já. Cercas do coordenador, medidas aqui:
   1. o link de exportação é um SEGREDO: só o dono o vê e pode GERAR OUTRO (o antigo deixa de responder);
   2. os bloqueios importados entram na função ÚNICA de ocupação (E1298, lerOcupacao), nunca num calendário paralelo.
  Os links já colados (versão 0, o token de sempre) continuam a valer até o dono gerar outro.
  Roda: node --test src/lib/calendario/e2411-ical-outro-link.test.ts
*/
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { tokenCalendario, tokenCalendarioValido, urlExportacaoCalendario } from "./ical.ts";
import { lerOcupacao } from "../data/ocupacao.ts";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");
const ID = "11111111-2222-3333-4444-555555555555";

test("versão 0 = o token de sempre: os links já colados no Airbnb e no Vrbo não quebram com esta mudança", () => {
  // O token que os donos já colaram (antes do E2411): HMAC do imóvel com o segredo, calculado aqui à parte.
  const sempre = crypto.createHmac("sha256", "calendario:s1").update(ID).digest("hex").slice(0, 32);
  assert.equal(tokenCalendario(ID, "s1"), sempre);
  assert.equal(tokenCalendario(ID, "s1", 0), sempre);
  assert.equal(tokenCalendarioValido(ID, sempre, "s1", 0), true);
});

test("gerar outro link: a versão nova tem outro token, e o antigo deixa de valer", () => {
  const v0 = tokenCalendario(ID, "s1", 0)!;
  const v1 = tokenCalendario(ID, "s1", 1)!;
  const v2 = tokenCalendario(ID, "s1", 2)!;
  assert.equal(new Set([v0, v1, v2]).size, 3);
  assert.match(v1, /^[0-9a-f]{32}$/);
  assert.equal(tokenCalendarioValido(ID, v1, "s1", 1), true);
  assert.equal(tokenCalendarioValido(ID, v0, "s1", 1), false, "o link antigo morre");
  assert.equal(tokenCalendarioValido(ID, v1, "s1", 2), false);
  assert.equal(tokenCalendarioValido(ID, v2, "s1", 2), true);
  assert.equal(tokenCalendarioValido("22222222-2222-3333-4444-555555555555", v1, "s1", 1), false, "outro imóvel");
});

test("versão inválida não gera token nem valida (nunca cai no token de sempre)", () => {
  for (const v of [-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.equal(tokenCalendario(ID, "s1", v), null, String(v));
    assert.equal(tokenCalendarioValido(ID, tokenCalendario(ID, "s1", 0), "s1", v), false, String(v));
  }
});

test("o link mostrado ao dono leva o token da versão atual", () => {
  assert.equal(urlExportacaoCalendario("https://vivanomads.com.br", ID, "s1", 3), `https://vivanomads.com.br/api/calendario/${ID}/${tokenCalendario(ID, "s1", 3)}.ics`);
});

test("rota do .ics: confere o token contra a versão ATUAL do imóvel; leitura falhada não serve nada", () => {
  const r = ler("src/app/api/calendario/[id]/[token]/route.ts");
  const ver = r.indexOf("const versao = await versaoDoLinkCalendario(admin, id);");
  const valida = r.indexOf("tokenCalendarioValido(id, limpo, segredoCalendario(), versao)");
  // ASSERÇÃO ALTERADA (iCal pela ocupação única, Gerente 14/12): antes os dados eram `.from("contracts")` na rota.
  const dados = r.indexOf("await lerOcupacao([id]");
  assert.ok(ver > 0 && valida > ver && dados > valida, "versão → token → dados");
  assert.match(r, /if \(versao === null\) return new NextResponse\("Serviço indisponível\.", \{ status: 503 \}\);/);
  assert.doesNotMatch(r.slice(0, valida), /\.from\("(contracts|contratos|property_blocks)"\)|lerOcupacao\(/, "nenhum dado antes do token");
});

test("só o dono vê o link e só o dono gera outro: a sessão é conferida antes do serviço", () => {
  const a = ler("src/lib/data/blocks-actions.ts");
  const ini = a.indexOf("export async function gerarOutroLinkCalendario(");
  assert.ok(ini > 0);
  const corpo = a.slice(ini, a.indexOf("\nexport ", ini + 10) < 0 ? undefined : a.indexOf("\nexport ", ini + 10));
  const dono = corpo.indexOf('.eq("owner_id", user.id)');
  const limite = corpo.indexOf("consumirLimite(`ical-novo:${user.id}`");
  const rpc = corpo.indexOf('.rpc("calendario_novo_link", { p_property_id: propertyId })');
  assert.ok(dono > 0 && limite > dono && rpc > limite, "dono → limite → serviço");
  assert.match(corpo, /if \(!imovel\) return \{ ok: false, error: "Só o dono do imóvel gera outro link do calendário\." \};/);
  const link = a.slice(a.indexOf("export async function linkExportacaoCalendario("), ini);
  assert.ok(link.indexOf('.eq("owner_id", user.id)') < link.indexOf("versaoDoLinkCalendario("), "o dono antes da versão");
  assert.match(link, /urlExportacaoCalendario\(SITE_URL, propertyId, segredoCalendario\(\), versao\)/);
});

test("a versão lê-se só com o serviço; falha de leitura = null (nunca o token de sempre por palpite)", () => {
  const s = ler("src/lib/calendario/exportacao-servidor.ts");
  assert.match(s, /^import "server-only";/m);
  assert.match(s, /\.from\("calendario_exportacao"\)\.select\("versao"\)\.eq\("property_id", propertyId\)\.maybeSingle\(\)/);
  assert.match(s, /if \(error\) return null;/);
});

test("migração 0392: só o serviço lê e escreve a versão; a função sobe a versão de forma atómica", () => {
  const m = ler("supabase/migrations/0392_calendario_outro_link.sql");
  const ap = ler("supabase/producao/aplicar-0392.sql");
  const rb = ler("supabase/producao/rollback/0392_rollback.sql");
  for (const sql of [m, ap]) {
    assert.match(sql, /create table if not exists public\.calendario_exportacao \(/);
    assert.match(sql, /property_id uuid primary key references public\.properties\(id\) on delete cascade/);
    assert.match(sql, /versao integer not null check \(versao >= 1\)/);
    assert.match(sql, /alter table public\.calendario_exportacao enable row level security;/);
    assert.match(sql, /revoke all on public\.calendario_exportacao from public, anon, authenticated;/);
    assert.doesNotMatch(sql, /grant [^;]* on public\.calendario_exportacao to (anon|authenticated)/);
    assert.match(sql, /on conflict \(property_id\) do update set versao = c\.versao \+ 1/);
    assert.match(sql, /security definer\s+set search_path = ''/);
    assert.match(sql, /revoke all on function public\.calendario_novo_link\(uuid\) from public, anon, authenticated;/);
    assert.match(sql, /grant execute on function public\.calendario_novo_link\(uuid\) to service_role;/);
  }
  assert.match(ap, /^begin;/m);
  assert.match(ap, /^commit;/m);
  assert.match(ap, /'0392_calendario_outro_link'/);
  assert.match(ap, /where not exists \(select 1 from supabase_migrations\.schema_migrations where version = '20261211000392'\)/);
  assert.match(rb, /drop function if exists public\.calendario_novo_link\(uuid\);/);
  assert.match(rb, /drop table if exists public\.calendario_exportacao;/);
});

test("ecrã do dono: 'Gerar outro link' avisa que o antigo deixa de funcionar e mostra o novo", () => {
  const c = ler("src/components/property/exportar-calendario.tsx");
  assert.match(c, /data-testid="exportar-calendario-outro"/);
  // ASSERÇÃO ALTERADA (achado da ronda das 22h): o aviso vem agora do módulo outro-link.ts (antes e depois de gerar).
  assert.match(c, /\{AVISO_ANTES_DE_GERAR\}/);
  assert.match(ler("src/lib/calendario/outro-link.ts"), /O link antigo deixa de funcionar/);
  assert.match(c, /const r = await gerarOutroLinkCalendario\(propertyId\);/);
  assert.match(c, /if \(r\.ok && r\.url\) setEstado\(\{ url: r\.url, carregando: false \}\);/);
});

test("E1298: o bloqueio importado entra na função única de ocupação como 'ocupado'", async () => {
  const cliente = {
    from: () => {
      const q = { select: () => q, in: () => q, gte: () => q, order: async () => ({ data: [{ property_id: ID, inicio: "2027-01-10", fim: "2027-01-12", origem: "importado" }], error: null }) };
      return q;
    },
  };
  const m = await lerOcupacao([ID], { blocos: cliente, contratos: null });
  assert.deepEqual(m.get(ID), [{ inicio: "2027-01-10", fim: "2027-01-12", tipo: "ocupado" }]);
  const imp = ler("src/lib/calendario/importar-servidor.ts");
  assert.match(imp, /origem: "importado"/, "a importação grava em property_blocks, a tabela que a E1298 lê");
  assert.doesNotMatch(imp, /\.from\("(calendario_bloqueios|datas_importadas|ocupacao_externa)"\)/, "nenhum calendário paralelo");
});
