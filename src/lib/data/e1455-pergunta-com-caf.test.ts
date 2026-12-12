/*
  E1455 (regra do Daniel) — o "Fazer uma pergunta" (a dúvida do anúncio) só existe com sessão iniciada e identidade
  CONFIRMADA PELA CAF dos dois lados (quem pergunta e o proprietário). Sem sessão, ou sem a confirmação de qualquer um
  dos lados, o servidor recusa e devolve o caminho que a tela mostra (entrar, ou confirmar a identidade). Nenhum contacto
  é recolhido nem trocado: a conversa nasce e fica dentro da Viva. Junto com a pergunta, o proprietário recebe o estado
  de confiança de quem pergunta (identidade CAF, e-mail e telefone verificados, checagens regulares em dia), sem contacto.
  Corre as acções REAIS com um Supabase falso que regista cada escrita (harness ./e1455-pergunta-harness/loader.mjs).
  Roda: node --test src/lib/data/e1455-pergunta-com-caf.test.ts
*/
import { register } from "node:module";
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

register("./e1455-pergunta-harness/loader.mjs", import.meta.url);
const { requestLead } = await import("./actions.ts");
const { estadoDaPergunta, confiancaDeQuemPerguntou } = await import("./pergunta-actions.ts");

const DONO = "11111111-0000-4000-8000-000000000001";
const MORADOR = "22222222-0000-4000-8000-000000000002";
const OUTRO = "33333333-0000-4000-8000-000000000003";
const IMOVEL = "44444444-0000-4000-8000-000000000004";
const LEAD = "55555555-0000-4000-8000-000000000005";
// Contactos FICTÍCIOS de quem pergunta: nenhum pode sair para o proprietário.
const EMAIL_MORADOR = "mara.moradora@exemplo.test";
const FONE_MORADOR = "5534988887777";

const LAUDO_OK = { caf_result: { identity: true, document: true, liveness: true, light: "green" }, traffic_light: "green", valid_until: "2027-11-30T00:00:00Z", created_at: "2026-11-30T00:00:00Z" };
const LAUDO_VENCIDO = { ...LAUDO_OK, valid_until: "2026-01-01T00:00:00Z", created_at: "2025-01-01T00:00:00Z" };

type Linha = Record<string, unknown>;
interface Estado {
  sessao: Linha | null; // o utilizador da sessão (auth.getUser)
  laudos: Record<string, Linha | null>;
  conferidaEquipe: Record<string, boolean>;
  telefoneVerificadoEm: string | null;
  laudoFalha: boolean;
  leadDoInteressado: boolean;
  escritas: string[];
  mensagens: string[];
}
let E: Estado;

function cliente(): unknown {
  return {
    auth: {
      getUser: async () => ({ data: { user: E.sessao } }),
      admin: { getUserById: async (id: string) => ({ data: { user: id === MORADOR ? morador : null } }) },
    },
    storage: { from: () => ({ getPublicUrl: (p: string) => ({ data: { publicUrl: p } }), remove: async () => ({ data: null, error: null }) }) },
    rpc: async () => ({ data: [{ email: "dono@exemplo.test", phone: null, full_name: "Dora Dona" }], error: null }),
    from(tabela: string) {
      const filtros: [string, unknown][] = [];
      let op = "select";
      let carga: Linha | null = null;
      const corre = (unico: boolean) => {
        if (op !== "select") {
          E.escritas.push(`${tabela}:${op}`);
          if (tabela === "messages" && carga) E.mensagens.push(String(carga.body ?? ""));
          const linha = { id: tabela === "leads" ? LEAD : "99999999-0000-4000-8000-000000000009" };
          return { data: unico ? linha : [linha], error: null, count: 1 };
        }
        const f = Object.fromEntries(filtros);
        if (tabela === "properties") return { data: { id: IMOVEL, owner_id: DONO, title: "Apartamento de teste", max_guests: 4, status: "active" }, error: null };
        if (tabela === "profiles") {
          const id = String(f.id ?? "");
          return { data: { id, full_name: id === DONO ? "Dora Dona" : "Mara Moradora", motivo_estadia: null, is_teste: false, is_verified: E.conferidaEquipe[id] === true }, error: null };
        }
        if (tabela === "tenant_verifications") {
          if (E.laudoFalha) return { data: null, error: { message: "falhou" } };
          return { data: E.laudos[String(f.tenant_id)] ?? null, error: null };
        }
        if (tabela === "telefone_verificacao") return { data: E.telefoneVerificadoEm ? { verificado_em: E.telefoneVerificadoEm } : null, error: null };
        if (tabela === "leads") {
          if (f.tenant_id && f.property_id) return { data: E.leadDoInteressado ? { id: LEAD, status: "new" } : null, error: null };
          return { data: unico ? null : [], error: null, count: 0 };
        }
        return { data: unico ? null : [], error: null, count: 0 };
      };
      const q: Record<string, unknown> = {};
      const encadear = () => q;
      for (const m of ["select", "order", "limit", "in", "is", "neq", "gte", "lte", "lt", "gt", "not", "or", "match", "filter", "range", "returns"]) q[m] = encadear;
      q.eq = (c: string, v: unknown) => (filtros.push([c, v]), q);
      for (const m of ["insert", "update", "upsert", "delete"]) q[m] = (c?: Linha) => ((op = op === "select" ? m : op), (carga = c ?? null), q);
      q.maybeSingle = () => Promise.resolve(corre(true));
      q.single = () => Promise.resolve(corre(true));
      q.then = (ok: (r: unknown) => unknown, ko?: (e: unknown) => unknown) => Promise.resolve(corre(false)).then(ok, ko);
      return q;
    },
  };
}

const morador = { id: MORADOR, email: EMAIL_MORADOR, phone: FONE_MORADOR, email_confirmed_at: "2026-10-01T00:00:00Z", phone_confirmed_at: "2026-10-02T00:00:00Z" };

beforeEach(() => {
  E = {
    sessao: morador,
    laudos: { [DONO]: LAUDO_OK, [MORADOR]: LAUDO_OK },
    conferidaEquipe: {},
    telefoneVerificadoEm: "2026-10-02T00:00:00Z",
    laudoFalha: false,
    leadDoInteressado: false,
    escritas: [],
    mensagens: [],
  };
  const c = cliente();
  (globalThis as Record<string, unknown>).__e1455Sessao = c;
  (globalThis as Record<string, unknown>).__e1455Admin = c;
  (globalThis as Record<string, unknown>).__e1455Avisos = [];
});

const avisos = () => (globalThis as Record<string, unknown>).__e1455Avisos as Record<string, unknown>[];
const perguntar = (texto = "O condomínio tem academia?") => requestLead(IMOVEL, "x", "duvida", texto);
type Recusa = { ok: boolean; needsAuth?: boolean; error?: string; pergunta?: { motivo: string; caminho: { rotulo: string; href: string } | null } };

function recusouSemGravar(r: Recusa, motivo: string) {
  assert.equal(r.ok, false, `recusado: ${JSON.stringify(r)}`);
  assert.equal(r.pergunta?.motivo, motivo, JSON.stringify(r));
  assert.deepEqual(E.escritas, [], "nenhuma escrita: nem lead, nem conversa, nem marca");
  assert.equal(avisos().length, 0, "o proprietário não é avisado");
}

// ─── Os três casos vermelhos do pedido ───────────────────────────────────────────────────────────────────────────────
test("V1 deslogado: o servidor recusa e o caminho é entrar (e voltar ao anúncio)", async () => {
  E.sessao = null;
  const s = await estadoDaPergunta(IMOVEL);
  assert.equal(s.pode, false);
  assert.equal(s.motivo, "sem_sessao");
  assert.equal(s.caminho?.href, `/auth?motivo=mensagem&redirect=${encodeURIComponent(`/imoveis/${IMOVEL}`)}`);
  assert.equal(s.caminho?.rotulo, "Entrar");
  const r = (await perguntar()) as Recusa;
  assert.equal(r.needsAuth, true);
  recusouSemGravar(r, "sem_sessao");
  assert.equal(r.pergunta?.caminho?.href, s.caminho?.href);
});

test("V2 logado SEM a CAF (o proprietário com ela): recusa e o caminho é confirmar a identidade", async () => {
  E.laudos[MORADOR] = null;
  const s = await estadoDaPergunta(IMOVEL);
  assert.equal(s.pode, false);
  assert.equal(s.motivo, "quem_pergunta_sem_caf");
  assert.deepEqual(s.caminho, { rotulo: "Confirmar a identidade", href: "/dashboard/verificacao" });
  assert.match(String(s.mensagem), /confirme a sua identidade/i);
  recusouSemGravar((await perguntar()) as Recusa, "quem_pergunta_sem_caf");
});

test("V3 o PROPRIETÁRIO sem a CAF (quem pergunta com ela): recusa, sem caminho que dependa de quem pergunta", async () => {
  E.laudos[DONO] = null;
  const s = await estadoDaPergunta(IMOVEL);
  assert.equal(s.pode, false);
  assert.equal(s.motivo, "proprietario_sem_caf");
  assert.equal(s.caminho, null);
  assert.match(String(s.mensagem), /proprietário ainda não confirmou a identidade/);
  recusouSemGravar((await perguntar()) as Recusa, "proprietario_sem_caf");
});

// ─── As bordas da regra ──────────────────────────────────────────────────────────────────────────────────────────────
test("V4 confirmação VENCIDA de quem pergunta: recusa, com o caminho de confirmar de novo", async () => {
  E.laudos[MORADOR] = LAUDO_VENCIDO;
  const s = await estadoDaPergunta(IMOVEL);
  assert.equal(s.motivo, "quem_pergunta_sem_caf");
  assert.match(String(s.mensagem), /venceu/);
  assert.equal(s.caminho?.href, "/dashboard/verificacao");
  recusouSemGravar((await perguntar()) as Recusa, "quem_pergunta_sem_caf");
});

test("V5 conferência manual da equipa sem a CAF não basta (a regra pede a CAF)", async () => {
  E.laudos[MORADOR] = null;
  E.conferidaEquipe[MORADOR] = true;
  recusouSemGravar((await perguntar()) as Recusa, "quem_pergunta_sem_caf");
});

test("V6 a leitura da identidade falha: recusa (nunca deixa passar por engano)", async () => {
  E.laudoFalha = true;
  const s = await estadoDaPergunta(IMOVEL);
  assert.equal(s.pode, false);
  assert.equal(s.motivo, "identidade_sem_leitura");
  recusouSemGravar((await perguntar()) as Recusa, "identidade_sem_leitura");
});

test("V7 o próprio proprietário no seu anúncio: não há pergunta a si mesmo", async () => {
  E.sessao = { ...morador, id: DONO };
  const s = await estadoDaPergunta(IMOVEL);
  assert.equal(s.pode, false);
  assert.equal(s.motivo, "proprio_anuncio");
});

// ─── Com a CAF dos dois lados ────────────────────────────────────────────────────────────────────────────────────────
test("P1 os dois com a CAF: a pergunta nasce dentro da Viva e o proprietário recebe o estado de confiança, sem contacto", async () => {
  const s = await estadoDaPergunta(IMOVEL);
  assert.deepEqual(s, { pode: true, motivo: null, mensagem: null, caminho: null });
  const r = await perguntar(`Tem academia? Me chama no ${FONE_MORADOR} ou ${EMAIL_MORADOR}`);
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.ok(E.escritas.includes("leads:insert") && E.escritas.includes("messages:insert"), JSON.stringify(E.escritas));
  assert.equal(E.mensagens.length, 1);
  assert.doesNotMatch(E.mensagens[0], new RegExp(`${FONE_MORADOR}|${EMAIL_MORADOR.replace(".", "\\.")}`), "o contacto na pergunta sai mascarado");
  assert.equal(avisos().length, 1);
  const aviso = avisos()[0];
  const texto = String(aviso.detailsText);
  assert.match(texto, /Identidade confirmada pela CAF · válida até/);
  assert.match(texto, /E-mail verificado/);
  assert.match(texto, /Telefone verificado/);
  assert.match(texto, /Checagens regulares em dia/);
  assert.match(String(aviso.detailsHtml), /Identidade confirmada pela CAF/);
  const tudo = JSON.stringify(aviso);
  assert.ok(!tudo.includes(EMAIL_MORADOR) && !tudo.includes(FONE_MORADOR), "nenhum contacto de quem pergunta no aviso");
});

test("P2 o estado de confiança diz o que falta: telefone por verificar e e-mail por confirmar", async () => {
  E.sessao = { ...morador, email_confirmed_at: null, phone_confirmed_at: null };
  E.telefoneVerificadoEm = null;
  assert.equal((await perguntar()).ok, true);
  const texto = String(avisos()[0].detailsText);
  assert.match(texto, /E-mail não verificado/);
  assert.match(texto, /Telefone não verificado/);
  assert.match(texto, /Identidade confirmada pela CAF/);
});

test("P3 controlo (Prompt 49): a candidatura continua SEM exigir identidade", async () => {
  E.laudos[MORADOR] = null;
  E.laudos[DONO] = null;
  const r = await requestLead(IMOVEL, "x", "candidatura", undefined, "2027-03-01", undefined, 1, undefined);
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.ok(E.escritas.includes("leads:insert"));
});

// ─── O estado de confiança que a tela do proprietário lê ─────────────────────────────────────────────────────────────
test("C1 o proprietário lê o estado de confiança de quem lhe perguntou: só sinais, nenhum contacto", async () => {
  E.sessao = { id: DONO, email: "dono@exemplo.test" };
  E.leadDoInteressado = true;
  const c = await confiancaDeQuemPerguntou(IMOVEL, MORADOR);
  assert.equal(c.ok, true, JSON.stringify(c));
  const conf = (c as unknown as { confianca: Record<string, unknown> }).confianca;
  assert.equal(conf.identidadeCaf, true);
  assert.equal(conf.emailVerificado, true);
  assert.equal(conf.telefoneVerificado, true);
  assert.equal(conf.checagensEmDia, true);
  assert.ok(Array.isArray(conf.linhas));
  const tudo = JSON.stringify(c);
  assert.ok(!tudo.includes(EMAIL_MORADOR) && !tudo.includes(FONE_MORADOR), "sem contacto");
});

test("C2 quem não é o proprietário do anúncio, ou sem pergunta desse interessado, não lê nada", async () => {
  E.sessao = { id: OUTRO };
  E.leadDoInteressado = true;
  assert.equal((await confiancaDeQuemPerguntou(IMOVEL, MORADOR)).ok, false, "outra pessoa");
  E.sessao = { id: DONO };
  E.leadDoInteressado = false;
  assert.equal((await confiancaDeQuemPerguntou(IMOVEL, MORADOR)).ok, false, "sem pergunta desse interessado neste anúncio");
  E.sessao = null;
  assert.equal((await confiancaDeQuemPerguntou(IMOVEL, MORADOR)).ok, false, "sem sessão");
});
