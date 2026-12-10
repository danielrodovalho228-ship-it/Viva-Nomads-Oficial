/*
  E1362, perna do compartilhamento (ordem do Gerente, 10/12): a simulação pode ser compartilhada.
    (1) um LINK só de leitura com o retrato da simulação (os números e o resultado), sem dados da conta de quem simulou;
    (2) o PDF da simulação; (3) o botão de WhatsApp com esse link.
  O link leva a marca da Viva; a página pública mostra o retrato com a marca e o convite para simular também, sem pedir
  login para VER.
  Esta trava cobra: o retrato é a folha do PDF calculada NO SERVIDOR a partir da entrada (a folha pronta do navegador
  nunca é aceita); a entrada só passa campo a campo, nos limites da tela; o token tem 128 bits; a página pública não lê
  nem mostra nada da conta e some quando a conta é apagada; a tabela é fechada (só o servidor); o simulador usa a mesma
  folha no PDF e no link.
  Roda: node --test src/lib/e1362-compartilhar-simulacao.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { join } from "node:path";
import { fonteSemComentarios } from "./fonte-sem-comentarios.ts";
import { entradaDoExemplo } from "./exemplo-simulador.ts";
import { entradaVazia } from "./calculo-imovel.ts";
import { rotaProtegida } from "./auth/rota-protegida.ts";
import {
  TITULO_EXEMPLO,
  TITULO_IMOVEL,
  TOKEN_RE,
  entradaDoPedido,
  folhaDaSimulacao,
  folhaGuardada,
  hrefDaSimulacao,
  imoveisAtivosDoPedido,
  linkWhatsappDaSimulacao,
  novoToken,
} from "./simulador-compartilhar.ts";

const RAIZ = new URL("../../", import.meta.url).pathname;
const ler = (p: string) => fonteSemComentarios(readFileSync(join(RAIZ, p), "utf8"));
const lerCru = (p: string) => readFileSync(join(RAIZ, p), "utf8");

const SIMULADOR = "src/app/(dashboard)/dashboard/simulador/page.tsx";
const ROTA = "src/app/api/simulacoes/compartilhar/route.ts";
const PAGINA = "src/app/(public)/simulacoes/[token]/page.tsx";
const BOTOES = "src/components/simulador/compartilhar-simulacao.tsx";
const MIGRACAO = "supabase/migrations/0387_simulacoes_compartilhadas_e1362.sql";
const APLICAR = "supabase/producao/aplicar-0387.sql";
const ROLLBACK = "supabase/producao/rollback/0387_rollback.sql";

test("C1: a folha é a do PDF — título do exemplo ou do imóvel, os resultados, os cenários e o acumulado; sem conta, sem folha", () => {
  const f = folhaDaSimulacao(entradaDoExemplo(), 1, true)!;
  assert.equal(f.titulo, TITULO_EXEMPLO);
  assert.equal(folhaDaSimulacao(entradaDoExemplo(), 1, false)!.titulo, TITULO_IMOVEL);
  assert.deepEqual(
    f.resultados.map((l) => l.label),
    ["Receita bruta / ano", "Custos / ano", f.resultados[2].label, "Reposição e desgaste da mobília / ano", "Receita líquida / ano", "Média mensal no bolso", "Ganho líquido adicional / ano (× tradicional)", "Payback do investimento", "ROI anual"],
  );
  assert.match(f.resultados[2].label, /^Taxa de serviço \(.+ por contrato\)$/);
  assert.equal(f.cenarios?.length, 3);
  assert.deepEqual(f.acumulado?.cabecalho, ["Ano", "Mobiliado", "Tradicional", "Diferença"]);
  assert.equal(folhaDaSimulacao(entradaVazia(), 1, false), null);
});

test("C2: a folha não leva nada da pessoa — só os rótulos fixos da conta e números", () => {
  const f = folhaDaSimulacao(entradaDoExemplo(), 3, false)!;
  assert.deepEqual(Object.keys(f).sort(), ["acumulado", "cenarios", "entradas", "resultados", "subtitulo", "titulo"]);
  const json = JSON.stringify(f);
  assert.doesNotMatch(json, /@|e-?mail|nome|telefone|anúncio|cpf/i);
});

test("C3: a entrada do pedido passa campo a campo, nos limites da tela; chave a mais fica de fora; inválida → null", () => {
  const ok = entradaDoPedido({ ...entradaDoExemplo(), nome: "Fulano", email: "a@b.c", tradicional: { ...entradaDoExemplo().tradicional, extra: 1 } })!;
  assert.deepEqual(ok, entradaDoExemplo());
  assert.equal("nome" in ok, false);
  for (const ruim of [
    null,
    "x",
    { ...entradaDoExemplo(), valorMensal: -1 },
    { ...entradaDoExemplo(), valorMensal: 100_001 },
    { ...entradaDoExemplo(), valorMensal: Number.NaN },
    { ...entradaDoExemplo(), valorMensal: "3000" },
    { ...entradaDoExemplo(), mesesOcupados: 13 },
    { ...entradaDoExemplo(), prazoMedioMeses: 5 },
    { ...entradaDoExemplo(), condoCobranca: "outro" },
    { ...entradaDoExemplo(), reposicaoPct: 101 },
    { ...entradaDoExemplo(), tradicional: { ...entradaDoExemplo().tradicional, taxaAdmPct: 200 } },
    { ...entradaDoExemplo(), tradicional: undefined },
  ]) {
    assert.equal(entradaDoPedido(ruim), null, JSON.stringify(ruim));
  }
  assert.equal(imoveisAtivosDoPedido(1), 1);
  for (const n of [0, 1.5, "2", 10_000]) assert.equal(imoveisAtivosDoPedido(n), null);
});

test("C4: o token tem 128 bits em base64url; o link é /simulacoes/<token>; o WhatsApp leva só o link", () => {
  const a = novoToken(randomBytes);
  const b = novoToken(randomBytes);
  assert.match(a, TOKEN_RE);
  assert.notEqual(a, b);
  assert.equal(novoToken(() => new Uint8Array(16)), "AAAAAAAAAAAAAAAAAAAAAA");
  assert.equal(hrefDaSimulacao(a), `/simulacoes/${a}`);
  const w = linkWhatsappDaSimulacao(`https://vivanomads.com.br/simulacoes/${a}`);
  assert.match(w, /^https:\/\/wa\.me\/\?text=/);
  assert.ok(decodeURIComponent(w.split("text=")[1]).endsWith(`https://vivanomads.com.br/simulacoes/${a}`));
  assert.equal(rotaProtegida(hrefDaSimulacao(a)), false, "ver não pede login");
});

test("C5: a folha guardada volta só com a forma da folha; outra forma ou título → null", () => {
  const f = folhaDaSimulacao(entradaDoExemplo(), 1, false)!;
  assert.deepEqual(folhaGuardada(JSON.parse(JSON.stringify(f))), f);
  assert.deepEqual(folhaGuardada({ ...f, autor: "x", email: "a@b.c" }), f);
  assert.equal(folhaGuardada({ ...f, titulo: "Rendimento garantido" }), null);
  assert.equal(folhaGuardada({ ...f, resultados: [{ label: "x", valor: 3 }] }), null);
  assert.equal(folhaGuardada({ ...f, entradas: Array(21).fill({ label: "a", valor: "b" }) }), null);
  assert.equal(folhaGuardada(null), null);
});

test("C6: a rota de compartilhar — com sessão, com limite, recalcula no servidor e grava só token, folha e autor", () => {
  assert.ok(existsSync(join(RAIZ, ROTA)), ROTA);
  const r = ler(ROTA);
  assert.match(r, /export async function POST\(request: Request\)/);
  assert.match(r, /supabase\.auth\.getUser\(\)/);
  assert.match(r, /status: 401/);
  assert.match(r, /consumirLimite\(`simulacao-compartilhar:\$\{user\.id\}`/);
  assert.match(r, /entradaDoPedido\(body\.entrada\)/);
  assert.match(r, /imoveisAtivosDoPedido\(body\.imoveisAtivos\)/);
  assert.match(r, /const folha = folhaDaSimulacao\(entrada, imoveisAtivos, body\.exemplo === true\);/);
  assert.match(r, /const body = \(await request\.json\(\)\.catch\(\(\) => \(\{\}\)\)\) as \{ entrada\?: unknown; imoveisAtivos\?: unknown; exemplo\?: unknown \};/);
  assert.doesNotMatch(r, /\.folha\b|\["folha"\]/, "a folha pronta do navegador nunca entra");
  assert.match(r, /\.from\("simulacoes_compartilhadas"\)\s*\.insert\(\{ token, folha, autor_id: user\.id \}\)/);
  assert.match(r, /novoToken\(randomBytes\)/);
});

test("C7: a página pública — sem login, só a folha e a data, some com a conta apagada, marca, PDF e convite", () => {
  assert.ok(existsSync(join(RAIZ, PAGINA)), PAGINA);
  const p = ler(PAGINA);
  assert.match(p, /robots: \{ index: false, follow: false \}/);
  assert.match(p, /TOKEN_RE\.test\(token\)/);
  assert.match(p, /\.from\("simulacoes_compartilhadas"\)\s*\.select\("folha, criado_em, autor_id"\)/);
  assert.match(p, /\.from\("profiles"\)\s*\.select\("apagada_em"\)/);
  assert.match(p, /if \(!perfil \|\| perfil\.apagada_em\) return null;/);
  assert.match(p, /folhaGuardada\(/);
  assert.doesNotMatch(p, /full_name|email|avatar|phone/, "nada da conta");
  assert.equal((p.match(/autor_id/g) ?? []).length, 2, "o autor só serve para conferir a conta (select + eq), nunca aparece");
  assert.match(p, /data-testid="simulacao-compartilhada"/);
  assert.match(p, /data-testid="simulacao-marca"/);
  assert.match(p, /<BaixarPdfDaFolha folha=\{folha\} \/>/);
  assert.match(p, /data-testid="simulacao-convite"[\s\S]*?href="\/dashboard\/simulador"/);
  assert.match(p, /notFound\(\)/);
  assert.doesNotMatch(p, /redirect\(/);
});

test("C8: o simulador — a mesma folha no PDF e no link; compartilhar com copiar e WhatsApp", () => {
  const s = ler(SIMULADOR);
  assert.match(s, /const folha = useMemo\(\(\) => folhaDaSimulacao\(e, imoveisAtivos, exemplo\), \[e, imoveisAtivos, exemplo\]\);/);
  assert.match(s, /onClick=\{\(\) => folha && imprimirSimulacao\(folha\)\}/);
  assert.match(s, /<CompartilharSimulacao entrada=\{e\} imoveisAtivos=\{imoveisAtivos\} exemplo=\{exemplo\} \/>/);
  assert.doesNotMatch(s, /imprimirSimulacao\(\{/, "a folha não se monta de novo na tela");
  assert.ok(existsSync(join(RAIZ, BOTOES)), BOTOES);
  const b = ler(BOTOES);
  assert.match(b, /fetch\("\/api\/simulacoes\/compartilhar", \{\s*method: "POST"/);
  assert.match(b, /JSON\.stringify\(\{ entrada, imoveisAtivos, exemplo \}\)/);
  assert.match(b, /data-testid="sim-compartilhar"/);
  assert.match(b, /data-testid="sim-compartilhar-link"/);
  assert.match(b, /data-testid="sim-compartilhar-copiar"/);
  assert.match(b, /data-testid="sim-compartilhar-whatsapp"[\s\S]*?href=\{linkWhatsappDaSimulacao\(url\)\}/);
});

test("C9: a migração — tabela fechada (só o servidor), token único, autor ligado ao perfil; aplicar idempotente e rollback", () => {
  for (const f of [MIGRACAO, APLICAR, ROLLBACK]) assert.ok(existsSync(join(RAIZ, f)), f);
  const corpo = (s: string) => s.replace(/^\s*begin;\s*|\s*commit;\s*$/g, "");
  for (const f of [MIGRACAO, APLICAR]) {
    const m = lerCru(f);
    assert.match(m, /create table if not exists public\.simulacoes_compartilhadas \(/);
    assert.match(m, /token text not null unique check \(token ~ '\^\[A-Za-z0-9_-\]\{22\}\$'\)/);
    assert.match(m, /folha jsonb not null/);
    assert.match(m, /autor_id uuid not null references public\.profiles\(id\) on delete cascade/);
    assert.match(m, /alter table public\.simulacoes_compartilhadas enable row level security;/);
    assert.match(m, /revoke all on table public\.simulacoes_compartilhadas from public, anon, authenticated;/);
    assert.match(m, /grant select, insert, delete on table public\.simulacoes_compartilhadas to service_role;/);
    assert.doesNotMatch(m, /create policy/);
    assert.ok(corpo(m).length > 0);
  }
  const a = lerCru(APLICAR);
  assert.match(a, /^(--.*\n)*begin;\n/);
  assert.match(a, /\ncommit;\n?$/);
  assert.match(a, /insert into supabase_migrations\.schema_migrations \(version, name\)\nselect '20261210000387', '0387_simulacoes_compartilhadas_e1362'\nwhere not exists \(select 1 from supabase_migrations\.schema_migrations where version = '20261210000387'\);/);
  assert.match(lerCru(ROLLBACK), /drop table if exists public\.simulacoes_compartilhadas;/);
});
