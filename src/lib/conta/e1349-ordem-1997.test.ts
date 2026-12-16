/* Roda: node --test src/lib/conta/e1349-ordem-1997.test.ts
  E1349 / ORDEM-DUET-1997 — os fugitivos da re-mordida do 4414 (cabeça a8d06b1bc): as correções principais da ORDEM-1992
  (arquivos pendentes, marca do e-mail final, linha de diagnóstico) nasceram sem trava no servidor. Aqui, com um
  administrador falso, as dependências do servidor (apagar-conta-servidor.ts) e a remoção das fotos (remover-fotos.ts):
    V14 o e-mail sai do perfil antes do Auth; V15 o erro do perfil dá "falta terminar uma etapa";
    V16/V19 a marca do e-mail final vai (gravar_arquivos_pendentes) e volta (apagar_conta já apagada);
    V17 o erro ao gravar os pendentes dá "falta terminar uma etapa"; V18 o erro do armazenamento fica na lista;
    V20/V21 a remoção das fotos do anúncio devolve erro quando o armazenamento falha e quando não há cliente.
  E as duas correções nomeadas: A (/excluir-conta leva à página do painel) e B (o texto sem conexão).
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { apagarConta, MSG_CONTA_DA_EQUIPE, MSG_FALTA_ETAPA, MSG_SEM_CONEXAO } from "./apagar-conta.ts";
import { depsDoServidor } from "./apagar-conta-servidor.ts";
import { removerFotosDoAnuncio } from "../minimizacao/remover-fotos.ts";

const EU = { id: "00000000-0000-4000-8000-00000000000a", email: "ana@lab.test" };
const PEDIDO = { palavra: "APAGAR", codigo: "123456" };
const FOTO = "https://x.supabase.co/storage/v1/object/public/property-photos/a/1.webp";

type Rpc = { data?: unknown; error?: { message: string } | null };
/** Um administrador falso: regista as chamadas e responde o que cada caso pede. */
function adminFalso(o: {
  apagar?: Rpc;
  gravar?: Rpc;
  perfilErro?: string;
  perfilLerErro?: string;
  authErro?: string;
  storageErro?: Record<string, string>;
} = {}) {
  const chamadas: string[] = [];
  const gravados: unknown[] = [];
  const consultaVazia: { like: () => unknown; contains: () => unknown; limit: () => Promise<{ data: never[]; error: null }> } = {
    like: () => consultaVazia,
    contains: () => consultaVazia,
    limit: async () => ({ data: [], error: null }),
  };
  const admin = {
    rpc: async (nome: string, args: Record<string, unknown>) => {
      chamadas.push(`rpc:${nome}`);
      if (nome === "apagar_conta") return { data: o.apagar?.data ?? { arquivos: [], fotos_anuncio: [] }, error: o.apagar?.error ?? null };
      if (nome === "gravar_arquivos_pendentes") {
        gravados.push(args.pendentes);
        return { data: null, error: o.gravar?.error ?? null };
      }
      return { data: [], error: null };
    },
    from: (tabela: string) => ({
      // ORDEM-DUET-2002: as fotos passam por removerFotosDoAnuncio no módulo do servidor; as consultas do "ainda usado"
      // (like/contains/limit) respondem vazio e os alertas (insert) aceitam.
      insert: async () => ({ error: null }),
      select: () => ({
        like: () => consultaVazia,
        contains: () => consultaVazia,
        eq: () => ({
          maybeSingle: async () => {
            chamadas.push(`select:${tabela}`);
            return o.perfilLerErro ? { data: null, error: { message: o.perfilLerErro } } : { data: { role: "tenant", qa_admin: false }, error: null };
          },
        }),
      }),
      update: (v: Record<string, unknown>) => ({
        eq: async () => {
          chamadas.push(`update:${tabela}:${Object.keys(v).join(",")}`);
          return { error: o.perfilErro ? { message: o.perfilErro } : null };
        },
      }),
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
          const erro = o.storageErro?.[bucket];
          return { error: erro ? { message: erro } : null };
        },
      }),
    },
  };
  return { admin, chamadas, gravados };
}

function servidor(o: Parameters<typeof adminFalso>[0] = {}, extra: { emailOk?: boolean; fotosErro?: string | null } = {}) {
  // Asserção alterada (ORDEM-DUET-2002, só o arnês): as ligações do código, do e-mail e das fotos vivem no módulo do
  // servidor; o arnês passa os primitivos (cliente do código, sendEmail com { error }) e o erro das fotos vem do
  // armazenamento falso (bucket property-photos), já não de um removerFotos injetado.
  if (extra.fotosErro) o = { ...o, storageErro: { ...(o.storageErro ?? {}), "property-photos": extra.fotosErro } };
  const f = adminFalso(o);
  const linhas: string[] = [];
  const emails: string[] = [];
  const deps = depsDoServidor(f.admin as never, {
    usuario: async () => EU,
    clienteDoCodigo: () => ({
      auth: {
        verifyOtp: async ({ token }) => ({ data: { user: token === "123456" ? { id: EU.id } : null, session: null }, error: null }),
        signOut: async () => ({ error: null }),
      },
    }),
    enviarEmail: async (m) => {
      emails.push(m.to);
      return extra.emailOk === false ? { error: "Resend fora do ar" } : {};
    },
    log: (l) => linhas.push(l),
  });
  return { ...f, deps, linhas, emails };
}

test("V14 — o e-mail sai do perfil ANTES do soft delete do Auth", async () => {
  const s = servidor();
  assert.deepEqual(await apagarConta(s.deps, PEDIDO), { ok: true });
  const perfil = s.chamadas.findIndex((c) => c === "update:profiles:email");
  const auth = s.chamadas.findIndex((c) => c.startsWith("auth:deleteUser:"));
  assert.ok(perfil >= 0 && auth > perfil, s.chamadas.join(" | "));
  assert.ok(s.chamadas.includes(`auth:deleteUser:${EU.id}:true`), "soft delete (deleteUser(id, true))");
});

test("V14b — sem conseguir ler o perfil, trata como conta da equipe: recusa e nada se apaga", async () => {
  const s = servidor({ perfilLerErro: "perfil fora do ar" });
  const r = await apagarConta(s.deps, PEDIDO);
  assert.equal(r.ok, false);
  assert.equal(!r.ok && r.erro, MSG_CONTA_DA_EQUIPE);
  assert.ok(!s.chamadas.some((c) => c === "rpc:apagar_conta" || c.startsWith("auth:")), s.chamadas.join(" | "));
});

test("V15 — o erro do perfil dá \"falta terminar uma etapa\" e o Auth não é chamado", async () => {
  const s = servidor({ perfilErro: "perfil fora do ar" });
  assert.deepEqual(await apagarConta(s.deps, PEDIDO), { ok: false, erro: MSG_FALTA_ETAPA });
  assert.ok(!s.chamadas.some((c) => c.startsWith("auth:")), s.chamadas.join(" | "));
});

test("V16 — a marca do e-mail final volta da repetição: já apagada com email_final=true envia; com false não envia", async () => {
  const com = servidor({ apagar: { data: { ja_apagada: true, email_final: true, arquivos: [], fotos_anuncio: [] } } });
  assert.deepEqual(await apagarConta(com.deps, PEDIDO), { ok: true });
  assert.deepEqual(com.emails, [EU.email], "a repetição envia o e-mail final que ficou por enviar");
  const sem = servidor({ apagar: { data: { ja_apagada: true, email_final: false, arquivos: [], fotos_anuncio: [] } } });
  assert.deepEqual(await apagarConta(sem.deps, PEDIDO), { ok: true });
  assert.deepEqual(sem.emails, [], "enviado, não se reenvia");
});

test("V19 — a marca do e-mail final vai para gravar_arquivos_pendentes (true quando falhou, false quando saiu)", async () => {
  const falhou = servidor({}, { emailOk: false });
  assert.deepEqual(await apagarConta(falhou.deps, PEDIDO), { ok: false, erro: MSG_FALTA_ETAPA });
  assert.deepEqual(falhou.gravados, [{ arquivos: [], fotos: [], email_final: true }]);
  const saiu = servidor();
  await apagarConta(saiu.deps, PEDIDO);
  assert.deepEqual(saiu.gravados, [{ arquivos: [], fotos: [], email_final: false }]);
});

test("V17 — o erro ao gravar os pendentes dá \"falta terminar uma etapa\" e o acesso não acaba", async () => {
  const s = servidor({ gravar: { error: { message: "rpc fora do ar" } } });
  assert.deepEqual(await apagarConta(s.deps, PEDIDO), { ok: false, erro: MSG_FALTA_ETAPA });
  assert.ok(!s.chamadas.some((c) => c.startsWith("auth:") || c.startsWith("update:profiles")), s.chamadas.join(" | "));
});

test("V18 — o erro do armazenamento fica na lista gravada, com a linha de diagnóstico; o que saiu não fica", async () => {
  const arquivos = [
    { bucket: "avatars", path: `${EU.id}/avatar.webp` },
    { bucket: "inquilino-docs", path: `${EU.id}/doc.pdf` },
  ];
  const s = servidor({ apagar: { data: { arquivos, fotos_anuncio: [FOTO] } }, storageErro: { "inquilino-docs": "storage fora do ar" } }, { fotosErro: "fotos fora do ar" });
  assert.deepEqual(await apagarConta(s.deps, PEDIDO), { ok: false, erro: MSG_FALTA_ETAPA });
  assert.deepEqual(s.gravados, [{ arquivos: [{ bucket: "inquilino-docs", path: `${EU.id}/doc.pdf` }], fotos: [FOTO], email_final: false }]);
  assert.equal(s.linhas.length, 2, s.linhas.join("\n"));
  assert.ok(s.linhas.every((l) => l.startsWith("[E1349]") && !l.includes(EU.email)), s.linhas.join("\n"));
  assert.ok(s.linhas.some((l) => l.includes("storage fora do ar")) && s.linhas.some((l) => l.includes("fotos fora do ar")));
  assert.ok(!s.chamadas.some((c) => c.startsWith("auth:")), "com pendentes, o acesso não acaba");
});

/** O cliente falso das fotos: as consultas do "ainda usado" respondem vazio; o remove responde o erro pedido. */
function adminDasFotos(erro: string | null) {
  const alertas: unknown[] = [];
  const consulta = { like: () => consulta, contains: () => consulta, limit: async () => ({ data: [], error: null }) };
  const admin = {
    from: (t: string) => ({
      select: () => consulta,
      insert: async (v: unknown) => {
        if (t === "eliminacoes_alertas") alertas.push(v);
        return { error: null };
      },
    }),
    storage: { from: () => ({ remove: async () => ({ error: erro ? { message: erro } : null }) }) },
  };
  return { admin, alertas };
}

test("V20 — a remoção das fotos do anúncio devolve o erro do armazenamento (e deixa o alerta)", async () => {
  const f = adminDasFotos("bucket fora do ar");
  const r = await removerFotosDoAnuncio(f.admin as never, [FOTO]);
  assert.deepEqual(r, { apagadas: 0, erro: "bucket fora do ar" });
  assert.equal(f.alertas.length, 1);
  const ok = await removerFotosDoAnuncio(adminDasFotos(null).admin as never, [FOTO]);
  assert.deepEqual(ok, { apagadas: 1, erro: null });
});

test("V21 — sem cliente de serviço, a remoção das fotos devolve erro (conta como falha, fica na lista)", async () => {
  const r = await removerFotosDoAnuncio(null, [FOTO]);
  assert.equal(r.apagadas, 0);
  assert.ok(r.erro, "erro preenchido");
  assert.deepEqual(await removerFotosDoAnuncio(null, []), { apagadas: 0, erro: null }, "sem fotos, nada a fazer");
});

test("A — o link antigo de confirmação leva à página de apagar conta do PAINEL (decisão 2 da ORDEM-DUET-1997)", () => {
  // Asserção alterada (A22, 16/12): /excluir-conta deixa de redirecionar (passa a ser a página pública da exclusão, com o
  // botão "Apagar minha conta" que pede a entrada e volta ao painel); o link antigo de confirmação continua a redirecionar.
  for (const f of ["src/app/(public)/excluir-conta/confirmar/page.tsx"]) {
    const s = readFileSync(f, "utf8");
    assert.match(s, /redirect\("\/dashboard\/conta\/apagar"\)/, f);
    assert.doesNotMatch(s, /redirect\("\/privacidade\/apagar-conta"\)/, f);
  }
});

test("B — sem conexão, a tela não afirma \"Nada foi apagado\": diz que não deu para confirmar (decisão 3 da ORDEM-DUET-1997)", () => {
  assert.equal(MSG_SEM_CONEXAO, "Sem conexão. Não deu para confirmar o estado da sua conta. Tente de novo quando a ligação voltar.");
  const tela = readFileSync("src/components/account/apagar-conta.tsx", "utf8");
  // Asserção alterada (E1352): a chamada leva também o motivo opcional; o .catch para MSG_SEM_CONEXAO não muda.
  assert.match(tela, /apagarMinhaConta\(\{ palavra, codigo, motivo \}\)\.catch\(\(\) => \(\{ ok: false as const, erro: MSG_SEM_CONEXAO \}\)\)/);
  assert.doesNotMatch(tela, /Nada foi apagado/);
});
