import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import {
  apagarConta,
  emailFinal,
  itemDaPendencia,
  MSG_CODIGO_INVALIDO,
  MSG_CONTA_DA_EQUIPE,
  MSG_PALAVRA,
  MSG_PENDENCIAS,
  PALAVRA_CONFIRMACAO,
  PRAZOS,
  type DepsApagar,
  type Pendencia,
} from "./apagar-conta.ts";

/*
  E1349 (ORDEM-DUET-1986; resposta-coordenador-05-12-apagar-conta.md §6) — as travas D1 a D12 do apagar a conta.
  O fluxo do servidor é puro (dependências injectadas); a ordem dos passos é gravada e conferida. O banco (D4, D5, D7, D10,
  D11 no banco) corre na prova executada t1841; a jornada inteira (D13) na t2284 do laboratório.
*/

const EU = { id: "00000000-0000-4000-8000-00000000000a", email: "ana@lab.test" };

function deps(over: Partial<DepsApagar> = {}, passos: string[] = []): DepsApagar {
  return {
    usuario: async () => (passos.push("usuario"), EU),
    codigoValido: async (email, codigo) => (passos.push(`codigo:${email}:${codigo}`), codigo === "123456" ? EU.id : null),
    ehEquipe: async () => (passos.push("equipe"), false),
    pendencias: async () => (passos.push("pendencias"), []),
    apagarNoBanco: async () => (passos.push("banco"), { arquivos: [{ bucket: "avatars", path: `${EU.id}/avatar.webp` }], fotos: ["u1"] }),
    enviarEmailFinal: async (email) => (passos.push(`email:${email}`), true),
    encerrarAcesso: async (id) => void passos.push(`acesso:${id}`),
    removerArquivos: async () => void passos.push("arquivos"),
    ...over,
  };
}

// ── D1: sem o código novo não se apaga; código errado ou vencido também falha ────────────────────────────────────────
test("D1 — sem a palavra APAGAR nada corre", async () => {
  const passos: string[] = [];
  for (const palavra of ["", "apagar", "APAGA", " APAGAR x"]) {
    const r = await apagarConta(deps({}, passos), { palavra, codigo: "123456" });
    assert.deepEqual(r, { ok: false, erro: MSG_PALAVRA });
  }
  assert.equal(PALAVRA_CONFIRMACAO, "APAGAR");
  assert.ok(!passos.includes("banco"));
});

test("D1 — sem código, código errado ou vencido: recusa e o banco não é tocado", async () => {
  for (const codigo of ["", "000000", "12345", "vencido"]) {
    const passos: string[] = [];
    const r = await apagarConta(deps({}, passos), { palavra: "APAGAR", codigo });
    assert.deepEqual(r, { ok: false, erro: MSG_CODIGO_INVALIDO }, codigo);
    assert.ok(!passos.includes("banco") && !passos.some((p) => p.startsWith("acesso")), codigo);
  }
});

test("D1 — o código de OUTRA conta não vale (o código confere a pessoa da sessão)", async () => {
  const passos: string[] = [];
  const r = await apagarConta(deps({ codigoValido: async () => "00000000-0000-4000-8000-0000000000bb" }, passos), { palavra: "APAGAR", codigo: "123456" });
  assert.deepEqual(r, { ok: false, erro: MSG_CODIGO_INVALIDO });
  assert.ok(!passos.includes("banco"));
});

test("D1 — o código é conferido com o e-mail da sessão, nunca com um e-mail vindo do formulário", async () => {
  const passos: string[] = [];
  await apagarConta(deps({}, passos), { palavra: "APAGAR", codigo: "123456" });
  assert.ok(passos.includes(`codigo:${EU.email}:123456`));
});

test("D1 — sem sessão, nada", async () => {
  const passos: string[] = [];
  const r = await apagarConta(deps({ usuario: async () => null }, passos), { palavra: "APAGAR", codigo: "123456" });
  assert.equal(r.ok, false);
  assert.ok(!passos.includes("banco"));
});

// ── D2: cada situação da §2 impede e mostra o item certo ─────────────────────────────────────────────────────────────
test("D2 — cada pendência impede, com o item e o link certos", async () => {
  const casos: [Pendencia, RegExp, RegExp][] = [
    [{ tipo: "contrato", refId: "c1" }, /contrato/i, /^\/dashboard\/contratos\/c1$/],
    [{ tipo: "caucao", refId: "c2" }, /caução/i, /^\/dashboard\/contratos\/c2$/],
    [{ tipo: "pagamento", refId: "c3" }, /pagamento|taxa/i, /^\/dashboard\/(contratos\/c3|fechamento\?c=c3)$/],
    [{ tipo: "encerramento", refId: "c4" }, /encerramento/i, /^\/dashboard\/contratos\/c4$/],
    [{ tipo: "chamado", refId: "h1" }, /chamado/i, /^\/dashboard\/conta\/ajuda/],
  ];
  for (const [p, texto, href] of casos) {
    const passos: string[] = [];
    const r = await apagarConta(deps({ pendencias: async () => [p] }, passos), { palavra: "APAGAR", codigo: "123456" });
    assert.equal(r.ok, false, p.tipo);
    if (r.ok) continue;
    assert.equal(r.erro, MSG_PENDENCIAS);
    assert.equal(r.pendencias?.length, 1, p.tipo);
    assert.match(r.pendencias![0].texto, texto, p.tipo);
    assert.match(r.pendencias![0].href, href, p.tipo);
    assert.ok(!passos.includes("banco"), p.tipo);
    assert.deepEqual(itemDaPendencia(p), r.pendencias![0]);
  }
  assert.equal(MSG_PENDENCIAS, "Ainda não é possível apagar a sua conta: há coisas em andamento que precisam de ser fechadas primeiro.");
});

// ── D9: a conta da equipe é recusada ─────────────────────────────────────────────────────────────────────────────────
test("D9 — conta da equipe: recusa e explica que o Daniel remove", async () => {
  const passos: string[] = [];
  const r = await apagarConta(deps({ ehEquipe: async () => true }, passos), { palavra: "APAGAR", codigo: "123456" });
  assert.deepEqual(r, { ok: false, erro: MSG_CONTA_DA_EQUIPE, equipe: true });
  assert.match(MSG_CONTA_DA_EQUIPE, /Daniel/);
  assert.ok(!passos.includes("banco"));
});

// ── D8 / D3 / D11: a ordem — banco numa chamada, e-mail final ANTES de o e-mail sair, depois o acesso, depois os arquivos
test("D8 — o e-mail final sai depois do banco e ANTES de o acesso (e o e-mail) acabar; os arquivos no fim", async () => {
  const passos: string[] = [];
  const r = await apagarConta(deps({}, passos), { palavra: "APAGAR", codigo: "123456" });
  assert.deepEqual(r, { ok: true });
  const i = (s: string) => passos.findIndex((p) => p.startsWith(s));
  assert.ok(i("banco") > i("codigo") && i("banco") > i("pendencias") && i("banco") > i("equipe"));
  assert.ok(i("email:") > i("banco"), "o e-mail final depois do banco");
  assert.ok(i("acesso:") > i("email:"), "D8: o e-mail final antes de o e-mail sair");
  assert.ok(i("arquivos") > i("acesso:"));
  assert.equal(passos.filter((p) => p === "banco").length, 1, "D11: o banco numa chamada só");
});

test("D11 — o banco falha: nada mais corre (nem e-mail, nem acesso, nem arquivos)", async () => {
  const passos: string[] = [];
  const r = await apagarConta(
    deps({ apagarNoBanco: async () => (passos.push("banco"), Promise.reject(new Error("falha no meio"))) }, passos),
    { palavra: "APAGAR", codigo: "123456" },
  );
  assert.equal(r.ok, false);
  assert.deepEqual(passos.filter((p) => /^(email|acesso|arquivos)/.test(p)), []);
});

test("D8 — o e-mail final diz o que ficou guardado, porquê e por quanto tempo", () => {
  const e = emailFinal();
  assert.equal(e.assunto, "A sua conta foi apagada");
  assert.match(e.texto, /contratos/i);
  assert.match(e.texto, /recibos|fiscais/i);
  assert.match(e.texto, /pagamentos/i);
  assert.match(e.texto, /caução/i);
  assert.match(e.texto, /5 anos/);
  assert.match(e.texto, /6 meses/);
  assert.match(e.texto, /lei|legal/i);
  assert.deepEqual(PRAZOS, { anosDepoisDoContrato: 5, mesesDosAcessos: 6 });
});

// ── D3: o acesso acaba pelo soft delete do Auth (e-mail livre; código e Google não chegam à conta antiga) ──────────
const SERVIDOR = "src/lib/data/apagar-conta-actions.ts";
const ler = (f: string) => (existsSync(f) ? readFileSync(f, "utf8") : "");

test("D3 — encerrar o acesso: deleteUser(id, true) (soft delete) e o e-mail do perfil fica vazio; nunca ban, nunca hard delete", () => {
  const s = ler(SERVIDOR);
  assert.ok(s, `falta ${SERVIDOR}`);
  assert.match(s, /auth\.admin\.deleteUser\(\s*\w+\s*,\s*true\s*\)/);
  assert.doesNotMatch(s, /ban_duration|deleteUser\(\s*\w+\s*\)/);
  assert.match(s, /from\("profiles"\)\s*\.update\(\{\s*email:\s*null\s*\}\)/);
});

// ── D11: tudo numa transação — o servidor chama UMA função do banco e não apaga nada por fora antes dela ──────────────
test("D11 — o servidor apaga só pela função apagar_conta (uma transação); nenhum delete por fora", () => {
  const s = ler(SERVIDOR);
  assert.equal((s.match(/rpc\("apagar_conta"/g) ?? []).length, 1);
  assert.doesNotMatch(s, /\.delete\(\)/);
  assert.match(s, /rpc\("pendencias_para_apagar_conta"/);
});

test("D1 — o código vem do mesmo envio do E1309 e é conferido no servidor por verifyOtp num cliente sem cookies", () => {
  const s = ler(SERVIDOR);
  assert.match(s, /avaliarEnvioCodigo\(/, "o mesmo limite de envios");
  assert.match(s, /enviarCodigoPorEmail\(/, "o mesmo envio no laboratório");
  assert.match(s, /signInWithOtp\(\{[\s\S]*?shouldCreateUser:\s*false/, "o mesmo envio em produção, sem criar conta");
  assert.match(s, /verifyOtp\(\{\s*email[\s\S]*?type:\s*"email"\s*\}\)/);
  assert.match(s, /persistSession:\s*false/);
});

// ── D6: o perfil público some ────────────────────────────────────────────────────────────────────────────────────────
test("D6 — o perfil público do dono com a conta apagada é null (a página dá 404)", () => {
  const s = ler("src/lib/data/perfil-proprietario.ts");
  assert.match(s, /select\("full_name, is_teste, apagada_em"\)/);
  assert.match(s, /apagada_em\)\s*return null/);
});

// ── D12: a mesma página e o mesmo fluxo no app ───────────────────────────────────────────────────────────────────────
test("D12 — Conta › Privacidade › Apagar minha conta: uma página só, a mesma no site e no app", async () => {
  const pagina = ler("src/app/(dashboard)/dashboard/conta/apagar/page.tsx");
  assert.ok(pagina, "falta a página /dashboard/conta/apagar");
  assert.match(pagina, /<ApagarConta\b/);
  assert.doesNotMatch(pagina, /useModoApp|modoApp|ehApp/, "sem ramo do app: o mesmo fluxo");
  const priv = ler("src/components/account/tela-privacidade.tsx");
  assert.match(priv, /href="\/dashboard\/conta\/apagar"[\s\S]{0,200}Apagar minha conta/);
  const { destinoDaRota } = await import("../../config/rotas-app.ts");
  assert.equal(destinoDaRota("/dashboard/conta/apagar"), "app");
  assert.equal(destinoDaRota("/privacidade/apagar-conta"), "app");
  const publica = ler("src/app/(public)/privacidade/apagar-conta/page.tsx");
  assert.ok(publica, "falta a página pública /privacidade/apagar-conta");
  assert.match(publica, /\/dashboard\/conta\/apagar/);
});

test("D12 — a porta antiga sai da tela: nenhum rpc delete_user_account no src", () => {
  assert.doesNotMatch(ler("src/components/account/conta-secoes.tsx"), /delete_user_account/);
  assert.doesNotMatch(ler("src/components/account/sair-da-viva.tsx"), /DangerZone/);
});
