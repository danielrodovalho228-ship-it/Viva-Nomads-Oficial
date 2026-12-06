/* Roda: node --test src/lib/conta/e1349-ordem-2002.test.ts
  E1349 / ORDEM-DUET-2002 — delta 3 do 4414: os fugitivos da re-mordida (a estrutura da ORDEM-1997 abriu caminhos sem trava).
  Com o mesmo administrador falso da ORDEM-1997, as dependências do servidor (apagar-conta-servidor.ts):
    V14c a verificação de equipa no banco recusa a marca de administrador de QA (qa_admin);
    V14d recusa o papel de administrador (role = admin);
    V25  o erro ao ler as pendências não deixa apagar (a conta nunca apaga sem as conhecer);
    V26  o erro ao apagar no banco pára o fluxo: nem perfil nem Auth (o mais grave);
    V27  conta já inexistente no Auth ("not found") conclui a repetição;
    V27b outro erro do Auth dá "falta terminar uma etapa" (a tela nunca diz apagada com a sessão viva);
    V30  o HTML do e-mail final escapa o sinal de menor (e o &).
  E as três ligações que viviam na ação ("use server", fora do alcance da unitária), agora no módulo do servidor:
    W1 a remoção das fotos devolve o erro de removerFotosDoAnuncio (não sempre vazio);
    W2 a falha do envio do e-mail final conta como falha (o sendEmail devolve { error }, não lança);
    W3 a sessão que o código abriu sai já (signOut local), e o código só vale para o dono.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { apagarConta, emailFinal, MSG_CONTA_DA_EQUIPE, MSG_FALHA, MSG_FALTA_ETAPA } from "./apagar-conta.ts";
import {
  codigoValidoPeloCliente,
  depsDoServidor,
  enviarEmailFinalPor,
  htmlDoTexto,
  mensagemFinal,
  removerFotosPeloAdmin,
} from "./apagar-conta-servidor.ts";

const EU = { id: "00000000-0000-4000-8000-00000000000a", email: "ana@lab.test" };
const PEDIDO = { palavra: "APAGAR", codigo: "123456" };
const FOTO = "https://x.supabase.co/storage/v1/object/public/property-photos/a/1.webp";

type Rpc = { data?: unknown; error?: { message: string } | null };
/** O administrador falso da ORDEM-1997, com o perfil, as pendências e o Auth configuráveis. */
function adminFalso(o: {
  perfil?: { role?: string | null; qa_admin?: boolean | null };
  pendencias?: Rpc;
  apagar?: Rpc;
  authErro?: string;
  fotosRemoveErro?: string;
} = {}) {
  const chamadas: string[] = [];
  const consultaFotos = { like: () => consultaFotos, contains: () => consultaFotos, limit: async () => ({ data: [], error: null }) };
  const admin = {
    rpc: async (nome: string) => {
      chamadas.push(`rpc:${nome}`);
      if (nome === "pendencias_para_apagar_conta") return { data: o.pendencias?.data ?? [], error: o.pendencias?.error ?? null };
      if (nome === "apagar_conta") return { data: o.apagar?.data ?? { arquivos: [], fotos_anuncio: [] }, error: o.apagar?.error ?? null };
      return { data: null, error: null };
    },
    from: (tabela: string) => ({
      select: () =>
        tabela === "profiles"
          ? { eq: () => ({ maybeSingle: async () => ({ data: o.perfil ?? { role: "tenant", qa_admin: false }, error: null }) }) }
          : consultaFotos,
      update: (v: Record<string, unknown>) => ({
        eq: async () => {
          chamadas.push(`update:${tabela}:${Object.keys(v).join(",")}`);
          return { error: null };
        },
      }),
      insert: async () => ({ error: null }),
    }),
    auth: {
      admin: {
        deleteUser: async (id: string, soft: boolean) => {
          chamadas.push(`auth:deleteUser:${id}:${soft}`);
          return { error: o.authErro ? { message: o.authErro } : null };
        },
      },
    },
    storage: {
      from: (bucket: string) => ({
        remove: async (caminhos: string[]) => {
          chamadas.push(`storage:${bucket}:${caminhos.length}`);
          return { error: bucket === "property-photos" && o.fotosRemoveErro ? { message: o.fotosRemoveErro } : null };
        },
      }),
    },
  };
  return { admin, chamadas };
}

/** O cliente do código falso: verifyOtp responde o dono pedido e uma sessão; regista o signOut. */
function clienteFalso(o: { dono?: string | null; erro?: string; sessao?: boolean; saidaFalha?: boolean } = {}) {
  const saidas: unknown[] = [];
  const cliente = {
    auth: {
      verifyOtp: async (_a: { email: string; token: string; type: "email" }) => ({
        data: { user: o.dono ? { id: o.dono } : null, session: o.sessao === false ? null : { access_token: "t" } },
        error: o.erro ? { message: o.erro } : null,
      }),
      signOut: async (opts: { scope: "local" }) => {
        saidas.push(opts);
        if (o.saidaFalha) throw new Error("falha local ao sair");
        return { error: null };
      },
    },
  };
  return { cliente, saidas };
}

function servidor(o: Parameters<typeof adminFalso>[0] = {}, envio: { error?: string } = {}) {
  const f = adminFalso(o);
  const emails: { to: string; subject: string; html: string; text: string }[] = [];
  const linhas: string[] = [];
  const deps = depsDoServidor(f.admin as never, {
    usuario: async () => EU,
    clienteDoCodigo: () => clienteFalso({ dono: EU.id }).cliente,
    enviarEmail: async (m) => {
      emails.push(m);
      return envio.error ? { error: envio.error } : {};
    },
    log: (l) => linhas.push(l),
  });
  return { ...f, deps, emails, linhas };
}

const tocouNoApagar = (c: string[]) => c.some((x) => x === "rpc:apagar_conta" || x.startsWith("auth:") || x.startsWith("update:profiles"));

test("V14c — conta com a marca de administrador de QA (qa_admin) é da equipe: recusa e nada se apaga", async () => {
  const s = servidor({ perfil: { role: "tenant", qa_admin: true } });
  const r = await apagarConta(s.deps, PEDIDO);
  assert.equal(!r.ok && r.erro, MSG_CONTA_DA_EQUIPE);
  assert.ok(!tocouNoApagar(s.chamadas), s.chamadas.join(" | "));
});

test("V14d — conta com o papel de administrador (role = admin) é da equipe: recusa e nada se apaga", async () => {
  const s = servidor({ perfil: { role: "admin", qa_admin: false } });
  const r = await apagarConta(s.deps, PEDIDO);
  assert.equal(!r.ok && r.erro, MSG_CONTA_DA_EQUIPE);
  assert.ok(!tocouNoApagar(s.chamadas), s.chamadas.join(" | "));
  // Controle: sem nenhuma das duas marcas, a mesma conta apaga.
  assert.deepEqual(await apagarConta(servidor({ perfil: { role: "tenant", qa_admin: null } }).deps, PEDIDO), { ok: true });
});

test("V25 — o erro ao ler as pendências não deixa apagar: o apagar_conta nunca é chamado", async () => {
  const s = servidor({ pendencias: { error: { message: "rpc fora do ar" } } });
  const r = await apagarConta(s.deps, PEDIDO).catch(() => ({ ok: false as const, erro: "rejeitou" }));
  assert.equal(r.ok, false);
  assert.ok(!tocouNoApagar(s.chamadas), s.chamadas.join(" | "));
});

test("V26 — o erro ao apagar no banco pára o fluxo: \"não foi possível\", sem tocar no perfil nem no Auth, sem e-mail", async () => {
  const s = servidor({ apagar: { error: { message: "apagar_conta falhou" } } });
  assert.deepEqual(await apagarConta(s.deps, PEDIDO), { ok: false, erro: MSG_FALHA });
  assert.ok(!s.chamadas.some((c) => c.startsWith("auth:") || c.startsWith("update:profiles")), s.chamadas.join(" | "));
  assert.deepEqual(s.emails, [], "o e-mail final não sai com a conta por apagar");
});

test("V27 — a conta já inexistente no Auth (not found) conclui a repetição", async () => {
  for (const msg of ["User not found", "user_not_found", "Not Found"]) {
    const s = servidor({ apagar: { data: { ja_apagada: true, email_final: false, arquivos: [], fotos_anuncio: [] } }, authErro: msg });
    assert.deepEqual(await apagarConta(s.deps, PEDIDO), { ok: true }, msg);
  }
});

test("V27b — outro erro do Auth dá \"falta terminar uma etapa\": a tela nunca diz apagada com a sessão viva", async () => {
  const s = servidor({ authErro: "Auth fora do ar" });
  assert.deepEqual(await apagarConta(s.deps, PEDIDO), { ok: false, erro: MSG_FALTA_ETAPA });
  assert.ok(s.chamadas.some((c) => c.startsWith("auth:deleteUser:")), "o Auth foi chamado");
});

test("V30 — o HTML do e-mail final escapa o sinal de menor e o &, em parágrafos", () => {
  assert.equal(htmlDoTexto("a < b & c\nd\n\n<script>"), "<p>a &lt; b &amp; c<br>d</p><p>&lt;script></p>");
  const m = mensagemFinal();
  assert.equal(m.html, htmlDoTexto(emailFinal().texto));
  assert.equal(m.texto, emailFinal().texto);
  assert.equal(m.assunto, emailFinal().assunto);
});

test("W1 — a remoção das fotos devolve o erro do armazenamento (não sempre vazio), e null quando sai", async () => {
  const falha = adminFalso({ fotosRemoveErro: "bucket fora do ar" });
  assert.equal(await removerFotosPeloAdmin(falha.admin as never)([FOTO]), "bucket fora do ar");
  const ok = adminFalso();
  assert.equal(await removerFotosPeloAdmin(ok.admin as never)([FOTO]), null);
  assert.ok(ok.chamadas.includes("storage:property-photos:1"), ok.chamadas.join(" | "));
  // Pelo fluxo inteiro: a foto que não sai fica gravada e o acesso não acaba.
  const s = servidor({ apagar: { data: { arquivos: [], fotos_anuncio: [FOTO] } }, fotosRemoveErro: "bucket fora do ar" });
  assert.deepEqual(await apagarConta(s.deps, PEDIDO), { ok: false, erro: MSG_FALTA_ETAPA });
  assert.ok(!s.chamadas.some((c) => c.startsWith("auth:")), s.chamadas.join(" | "));
});

test("W2 — a falha do envio do e-mail final conta como falha (sendEmail devolve { error }); o sucesso conta como enviado", async () => {
  const enviados: string[] = [];
  const falha = enviarEmailFinalPor(async (m) => (enviados.push(m.to), { error: "Resend 500" }));
  assert.equal(await falha(EU.email), false);
  const ok = enviarEmailFinalPor(async (m) => (enviados.push(m.to), { id: "re_1" }));
  assert.equal(await ok(EU.email), true);
  const lanca = enviarEmailFinalPor(async () => {
    throw new Error("rede");
  });
  assert.equal(await lanca(EU.email), false);
  assert.deepEqual(enviados, [EU.email, EU.email]);
  // Pelo fluxo inteiro: o e-mail que falha fica por enviar e o acesso não acaba.
  const s = servidor({}, { error: "Resend 500" });
  assert.deepEqual(await apagarConta(s.deps, PEDIDO), { ok: false, erro: MSG_FALTA_ETAPA });
  assert.equal(s.emails.length, 1);
  assert.equal(s.emails[0].html, mensagemFinal().html);
  assert.ok(!s.chamadas.some((c) => c.startsWith("auth:")), s.chamadas.join(" | "));
});

test("W3 — a sessão que o código abriu sai já (signOut local); o código só vale para o dono", async () => {
  const c = clienteFalso({ dono: EU.id });
  assert.equal(await codigoValidoPeloCliente(() => c.cliente)(EU.email, "123456"), EU.id);
  assert.deepEqual(c.saidas, [{ scope: "local" }]);
  const errado = clienteFalso({ dono: EU.id, erro: "Token has expired" });
  assert.equal(await codigoValidoPeloCliente(() => errado.cliente)(EU.email, "123456"), null);
  assert.deepEqual(errado.saidas, [{ scope: "local" }], "mesmo com erro, uma sessão que veio sai");
  const semSessao = clienteFalso({ dono: EU.id, sessao: false });
  assert.equal(await codigoValidoPeloCliente(() => semSessao.cliente)(EU.email, "123456"), EU.id);
  assert.deepEqual(semSessao.saidas, []);
  assert.equal(await codigoValidoPeloCliente(() => null)(EU.email, "123456"), null, "sem cliente, nenhum código vale");
});

// W3n (ORDEM-DUET-2009, fugitivo da Pista 3): se a saída local da sessão do código falhar, a conferência não rebenta —
// o código certo continua válido e a conta pode ser apagada.
test("W3n — a saída local que falha não derruba a conferência: o código certo continua válido", async () => {
  const c = clienteFalso({ dono: EU.id, saidaFalha: true });
  assert.equal(await codigoValidoPeloCliente(() => c.cliente)(EU.email, "123456"), EU.id);
  assert.deepEqual(c.saidas, [{ scope: "local" }], "a saída foi tentada");
  const errado = clienteFalso({ dono: EU.id, erro: "Token has expired", saidaFalha: true });
  assert.equal(await codigoValidoPeloCliente(() => errado.cliente)(EU.email, "123456"), null, "o código errado continua recusado");
});

test("W1–W3 — a ação liga só os primitivos (cliente sem cookies, sendEmail, log); as três ligações vivem no módulo do servidor", () => {
  const acao = readFileSync("src/lib/data/apagar-conta-actions.ts", "utf8");
  const corpo = acao.slice(acao.indexOf("export async function apagarMinhaConta"));
  assert.doesNotMatch(corpo, /verifyOtp|signOut|removerFotosDoAnuncio|\.erro\b/);
  assert.match(corpo, /clienteDoCodigo,/);
  assert.match(corpo, /enviarEmail: \(m\) => sendEmail\(m\)/);
});
