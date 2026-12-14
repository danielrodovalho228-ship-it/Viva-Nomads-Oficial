/*
  E1470 F1 — a ligação dos chamados da estadia: o servidor confere as regras antes de abrir, as fotos só entram pela
  rota do servidor e só as partes as abrem, a porta da Estadia só aparece a decorrer, e a migração 0406.
  Roda: node --test --experimental-strip-types src/lib/chamados-estadia/e1470-f1-ligacao.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");
const acoes = ler("src/lib/data/chamados-estadia-actions.ts");
const fn = (src: string, nome: string) => {
  const i = src.indexOf(`export async function ${nome}(`);
  assert.ok(i >= 0, nome);
  const j = src.indexOf("\nexport ", i + 10);
  return src.slice(i, j < 0 ? undefined : j);
};

test("F1-1: abrir — valida, confere a porta (quem mora, estadia a decorrer) e SÓ então abre pela porta da Central", () => {
  const abrir = fn(acoes, "abrirChamadoDaEstadia");
  const iValida = abrir.indexOf("validarChamado(input)");
  const iContexto = abrir.indexOf("contextoDaEstadia(input.contratoId)");
  const iPorta = abrir.indexOf("if (!porta.podeAbrir)");
  const iAbre = abrir.indexOf("await abrirChamado({");
  assert.ok(iValida > 0 && iValida < iContexto && iContexto < iPorta && iPorta < iAbre, "valida → contexto → porta → abre");
  assert.match(abrir, /portaDosChamados\(\{ fase: topoDaEstadia\(periodoDoContrato\(c\), c\)\.fase, papel \}\)/);
  assert.match(abrir, /categoria: "manutencao",/);
  assert.match(abrir, /urgencia: v\.valor\.prioridade,/);
  assert.match(abrir, /categoriaManutencao: v\.valor\.categoria,/);
  assert.match(abrir, /mensagem: v\.valor\.descricao,/);
  assert.match(abrir, /\.eq\("numero_publico", r\.numero\)\.eq\("usuario_id", userId\)/, "a ordem pelo número, só do próprio morador");
});

test("F1-2: ler — só as partes (contextoDaEstadia), a fila do dono pelo prazo, número e fotos de cada chamado", () => {
  const ler_ = fn(acoes, "chamadosDaEstadia");
  assert.match(ler_, /const ctx = await contextoDaEstadia\(contratoId\);\n\s*if \("erro" in ctx\) return \{ ok: false, error: ctx\.erro \};/);
  assert.match(ler_, /\.from\("service_orders"\)\.select\(COLUNAS_CHAMADO\)\.eq\("contrato_id", c\.id\)/);
  assert.match(ler_, /papel === "proprietario" \? ordenarFilaDoProprietario\(ordens\) : ordens/);
  assert.match(ler_, /\.from\("chamados"\)\.select\("service_order_id, numero_publico"\)/);
  assert.match(ler_, /\.from\("service_order_fotos"\)\.select\("id, service_order_id"\)/);
});

test("F1-3: enviar foto — só quem abriu, só no chamado aberto, tipo real pelos bytes, até 4, bucket privado", () => {
  const r = ler("src/app/api/chamados/foto/route.ts");
  assert.match(r, /if \(!o \|\| o\.tenant_id !== user\.id\) return NextResponse\.json\(\{ error: "Chamado não encontrado\." \}, \{ status: 404 \}\);/);
  assert.match(r, /if \(o\.status === "resolvido" \|\| o\.status === "encerrado"\)/);
  assert.match(r, /const tipo = tipoDoAnexo\(bytes\);\n\s*const erro = erroDaFotoDoChamado\(bytes\.length, tipo, count \?\? 0\);/);
  assert.match(r, /storage\.from\(BUCKET_FOTOS_CHAMADO\)\.upload\(caminho, bytes, \{ contentType: tipo, upsert: false \}\)/);
  assert.match(r, /if \(eReg\) \{\n\s*await admin\.storage\.from\(BUCKET_FOTOS_CHAMADO\)\.remove\(\[caminho\]\);/, "falhou o registo: o arquivo sai");
  assert.match(r, /consumirLimite\(`chamado-foto:\$\{user\.id\}`, 40, DIA\)/);
});

test("F1-4: abrir foto — só o morador e o proprietário da ordem; URL assinada de 10 min, sem cache partilhado", () => {
  const r = ler("src/app/api/chamados/foto/[id]/route.ts");
  assert.match(r, /f\.service_orders\.tenant_id === user\.id \|\| f\.service_orders\.owner_id === user\.id/);
  assert.match(r, /if \(!f \|\| !parte\) return NextResponse\.json\(\{ error: "Foto não encontrada\." \}, \{ status: 404 \}\);/);
  assert.match(r, /createSignedUrl\(f\.caminho, 600\)/);
  assert.match(r, /"Cache-Control", "private, no-store"/);
});

test("F1-5: a porta da Estadia só a decorrer; o formulário só para quem pode abrir; emergência antes de tudo", () => {
  const est = ler("src/app/(dashboard)/dashboard/estadia/[contratoId]/page.tsx");
  assert.match(est, /\{portaDosChamados\(\{ fase: e\.topo\.fase, papel: e\.papel \}\)\.aberta && \(\n\s*<Panel title="Chamados" data-testid="estadia-chamados">/);
  assert.match(est, /\{e\.papel === "inquilino" && \(\n\s*<ButtonLink href=\{`\$\{HREF_CHAMADOS\(e\.id\)\}\/novo`\}/);
  const novo = ler("src/app/(dashboard)/dashboard/estadia/[contratoId]/chamados/novo/page.tsx");
  assert.match(novo, /\{porta\.podeAbrir \? \(\n\s*<FormChamado contratoId=\{e\.id\} \/>/);
  const form = ler("src/app/(dashboard)/dashboard/estadia/[contratoId]/chamados/novo/form-chamado.tsx");
  const iAviso = form.indexOf('data-testid="chamado-aviso-emergencia"');
  assert.ok(iAviso > 0 && iAviso < form.indexOf('data-testid="chamado-categorias"'), "o aviso de emergência vem antes do formulário");
  assert.ok(form.indexOf('data-testid="chamado-quem-paga"') < form.indexOf('data-testid="chamado-enviar"'), "quem paga, dito antes do envio");
  assert.match(form, /const v = validarChamado\(\{ categoria, urgencia, descricao, fotos: fotos\.length \}\);/);
});

test("F1-6: o cartão mostra número, fotos e o aviso de contato; a fila do dono em Solicitações pelo prazo", () => {
  const cartao = ler("src/components/manutencao/cartao-ordem.tsx");
  assert.match(cartao, /data-testid="ordem-numero"/);
  assert.match(cartao, /src=\{`\/api\/chamados\/foto\/\$\{id\}`\}/);
  assert.match(cartao, /\{MSG_CONTATO_NO_CHAMADO\}/);
  const sol = ler("src/app/(dashboard)/dashboard/solicitacoes/page.tsx");
  assert.match(sol, /const sorted = useMemo\(\(\) => ordenarFilaDoProprietario\(orders\), \[orders\]\);/);
  assert.match(sol, /SO_CATEGORIES\.filter\(\(c\) => c\.id !== "estrutura"\)/);
  assert.match(ler("src/lib/atendimento/servidor.ts"), /const CATEGORIAS_SO = \[[^\]]*"chaves_acesso", "limpeza"\] as const;/);
});

test("F1-7: a migração 0406 — enums, bucket privado, tabela só do servidor; aplicar idempotente e registado", () => {
  const m = ler("supabase/migrations/0406_chamados_estadia_e1470.sql");
  for (const v of ["so_category add value if not exists 'chaves_acesso'", "so_category add value if not exists 'limpeza'", "so_status add value if not exists 'encerrado'"]) {
    assert.ok(m.includes(v), v);
  }
  assert.match(m, /values \('chamados-fotos', 'chamados-fotos', false, 10485760, array\['image\/jpeg', 'image\/png', 'image\/webp'\]\)\non conflict \(id\) do nothing;/);
  assert.match(m, /revoke all on public\.service_order_fotos from anon, authenticated;/);
  assert.doesNotMatch(m, /grant select on public\.service_order_fotos to authenticated/);
  const a = ler("supabase/producao/aplicar-0406.sql");
  assert.match(a, /^-- [^\n]*\n(--[^\n]*\n)*begin;\n/);
  assert.match(a, /select '20261212000406', '0406_chamados_estadia_e1470'\nwhere not exists \(select 1 from supabase_migrations\.schema_migrations where version = '20261212000406'\);\ncommit;\n$/);
  assert.ok(a.includes(m.slice(m.indexOf("alter type")).trim()), "o aplicar leva a migração inteira");
  assert.match(ler("supabase/producao/rollback/0406_rollback.sql"), /delete from supabase_migrations\.schema_migrations where version = '20261212000406';/);
});
