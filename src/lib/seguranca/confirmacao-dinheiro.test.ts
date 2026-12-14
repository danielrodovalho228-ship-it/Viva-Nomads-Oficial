/*
  Segurança F2a — a confirmação extra nas ações de dinheiro: a primeira é mudar os dados de recebimento (a chave Pix).
  Antes de gravar ou remover, um código novo vai ao e-mail da sessão; só o código certo, da MESMA pessoa, deixa seguir.
  Cerca: confirmação extra só nas ações de dinheiro (entrar continua sem código extra); o limitador é o que já existe.
  Roda: node --test --experimental-strip-types src/lib/seguranca/confirmacao-dinheiro.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MSG_CODIGO_DINHEIRO, TEXTOS_CONFIRMAR_DINHEIRO, confirmarCodigoDaPessoa, type ClienteDoCodigoDinheiro } from "./confirmacao-dinheiro.ts";
import { TEXTO_VALIDADE_CODIGO } from "./codigo-acesso.ts";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");
const EU = { id: "u-1", email: "ana@exemplo.com" };

function cliente(r: { userId: string | null; erro?: string }, log: string[] = []): () => ClienteDoCodigoDinheiro {
  return () => ({
    auth: {
      async verifyOtp(a) {
        log.push(`verify:${a.email}:${a.token}`);
        return { data: { user: r.userId ? { id: r.userId } : null, session: r.userId ? {} : null }, error: r.erro ? { message: r.erro } : null };
      },
      async signOut() {
        log.push("signOut");
        return {};
      },
    },
  });
}

test("CD-1 o código certo da mesma pessoa deixa seguir; a sessão que ele abriu sai já", async () => {
  const log: string[] = [];
  assert.equal(await confirmarCodigoDaPessoa(cliente({ userId: "u-1" }, log), EU, " 123 456 "), true);
  assert.deepEqual(log, ["verify:ana@exemplo.com:123456", "signOut"]);
});

test("CD-2 recusa: código de outra pessoa, código errado, incompleto, sem cliente", async () => {
  assert.equal(await confirmarCodigoDaPessoa(cliente({ userId: "u-2" }), EU, "123456"), false);
  assert.equal(await confirmarCodigoDaPessoa(cliente({ userId: null, erro: "Token has expired or is invalid" }), EU, "123456"), false);
  const log: string[] = [];
  assert.equal(await confirmarCodigoDaPessoa(cliente({ userId: "u-1" }, log), EU, "12345"), false);
  assert.deepEqual(log, [], "incompleto nem chega ao Auth");
  assert.equal(await confirmarCodigoDaPessoa(() => null, EU, "123456"), false);
  // Erro do Auth vence, mesmo que venha um usuário.
  assert.equal(await confirmarCodigoDaPessoa(cliente({ userId: "u-1", erro: "Token has expired or is invalid" }), EU, "123456"), false);
});

test("CD-3 os textos: por que pedimos e por quanto tempo vale", () => {
  assert.equal(TEXTOS_CONFIRMAR_DINHEIRO.titulo, "Confirme que é você");
  assert.match(TEXTOS_CONFIRMAR_DINHEIRO.explicacao, /dinheiro/);
  assert.match(TEXTOS_CONFIRMAR_DINHEIRO.explicacao, new RegExp(TEXTO_VALIDADE_CODIGO));
  assert.match(MSG_CODIGO_DINHEIRO, /Nada foi mudado/);
});

test("CD-4 a ação da chave Pix: código conferido antes; escrita pelo admin só na linha da própria pessoa", () => {
  const a = ler("src/lib/data/recebimento-actions.ts");
  for (const nome of ["salvarChavePix", "removerChavePix"]) {
    const f = a.slice(a.indexOf(`export async function ${nome}(`));
    const corpo = f.slice(0, f.indexOf("\n}\n"));
    // Cura da Pista 3 (#4719): a guarda única; a recusa é provada por comportamento em codigo-guarda-acoes.test.ts.
    const iCod = corpo.indexOf("await exigirCodigoDinheiro(");
    const iAdm = corpo.indexOf("createAdminClient()");
    assert.ok(iCod > 0 && iAdm > iCod, `${nome}: o código antes do admin`);
    assert.match(corpo, /return \{ ok: false, error: MSG_CODIGO_DINHEIRO \}/, nome);
    assert.match(corpo, /user\.id/, nome);
  }
  assert.match(a, /export async function salvarChavePix\(tipo: string, chave: string, codigo: string\)/);
  assert.match(a, /export async function removerChavePix\(codigo: string\)/);
  // A chave inválida é recusada antes de gastar o código.
  const s = a.slice(a.indexOf("export async function salvarChavePix("));
  assert.ok(s.indexOf("normalizarChavePix(") < s.indexOf("exigirCodigoDinheiro("));
});

test("CD-5 o envio do código: pela sessão, com o limitador que já existe (avaliarEnvioCodigo)", () => {
  const a = ler("src/lib/data/confirmacao-dinheiro-actions.ts");
  assert.match(a, /^"use server";/);
  assert.match(a, /export async function enviarCodigoDeDinheiro\(\)/);
  assert.match(a, /avaliarEnvioCodigo\(emailHash, ip, situacaoLimite\)/);
  assert.match(a, /signInWithOtp\(\{ email: eu\.email, options: \{ shouldCreateUser: false \} \}\)/);
  assert.doesNotMatch(a, /criarLimitador|new Map\(/, "nenhum limitador novo");
});

test("CD-6 a migração 0418: a sessão só lê a chave Pix; escrever, só pela ação (admin)", () => {
  for (const f of ["supabase/migrations/0418_chave_pix_com_codigo.sql", "supabase/producao/aplicar-0418.sql"]) {
    const m = ler(f);
    assert.match(m, /revoke insert, update, delete on public\.recebimento_pix from authenticated;/, f);
    for (const p of ["recebimento_pix_dono_cria", "recebimento_pix_dono_muda", "recebimento_pix_dono_apaga"])
      assert.match(m, new RegExp(`drop policy if exists ${p} on public\\.recebimento_pix;`), f);
    assert.doesNotMatch(m, /drop policy if exists recebimento_pix_dono_le/, f);
  }
  const a = ler("supabase/producao/aplicar-0418.sql");
  assert.match(a, /\nbegin;\n[\s\S]*\ncommit;\n$/);
  assert.match(a, /select '20261212000418', '0418_chave_pix_com_codigo'\nwhere not exists \(select 1 from supabase_migrations\.schema_migrations where version = '20261212000418'\);/);
  const r = ler("supabase/producao/rollback/0418_rollback.sql");
  assert.match(r, /grant select, insert, update, delete on public\.recebimento_pix to authenticated;/);
  assert.match(r, /create policy recebimento_pix_dono_muda on public\.recebimento_pix/);
  assert.match(r, /delete from supabase_migrations\.schema_migrations where version = '20261212000418';/);
});

test("CD-7 a tela: Salvar e Remover pedem o código antes; o código vai junto", () => {
  const c = ler("src/components/account/pagamentos-conta.tsx");
  assert.match(c, /enviarCodigoDeDinheiro\(\)/);
  assert.match(c, /salvarChavePix\(tipo, chave, codigo\)/);
  assert.match(c, /removerChavePix\(codigo\)/);
  assert.match(c, /data-testid="conta-pix-codigo"/);
  assert.match(c, /data-testid="conta-pix-confirmar"/);
  assert.match(c, /\{TEXTOS_CONFIRMAR_DINHEIRO\.explicacao\}/);
  // A chave inválida é dita antes de pedir o código.
  const s = c.slice(c.indexOf("const salvar = "), c.indexOf("const remover = "));
  assert.ok(s.indexOf("if (!v.ok) return setErro(v.erro);") > 0 && s.indexOf("if (!v.ok) return setErro(v.erro);") < s.indexOf('pedirCodigo("salvar")'));
  assert.match(c, /const remover = \(\) => pedirCodigo\("remover"\);/);
  const p = c.slice(c.indexOf("const pedirCodigo = "), c.indexOf("const salvar = "));
  assert.match(p, /enviarCodigoDeDinheiro\(\)/);
});
