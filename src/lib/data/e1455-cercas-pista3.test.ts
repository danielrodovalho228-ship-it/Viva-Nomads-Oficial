/*
  E1455 — mordida da Pista 3 no #4585 (cabeça c7c5f86b3). Mata três sobreviventes das cercas, com o arnês do autor:
   L5 — a pergunta recusada pelo tecto do ANÚNCIO não pode gastar também o tecto da CONTA ("uma recusa não gasta");
   E2 — a pergunta seguinte, já com conversa aberta e SEM texto, não reenvia a mensagem-padrão à conversa;
   K5 — a cerca 2 não tapa palavras comuns depois do nome da rede ("o whatsapp é para combinar?").
  Roda: node --test src/lib/data/e1455-cercas-pista3.test.ts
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
  // Cerca 4: o limitador (rpc consumir_limite) — contagem por chave; falha = erro do banco.
  limites: Record<string, number>;
  limiteFalha: boolean;
  chavesDeLimite: string[];
}
let E: Estado;

function cliente(): unknown {
  return {
    auth: {
      getUser: async () => ({ data: { user: E.sessao } }),
      admin: { getUserById: async (id: string) => ({ data: { user: id === MORADOR ? morador : null } }) },
    },
    storage: { from: () => ({ getPublicUrl: (p: string) => ({ data: { publicUrl: p } }), remove: async () => ({ data: null, error: null }) }) },
    rpc: async (nome: string, args: Record<string, unknown>) => {
      if (nome === "consumir_limite") {
        if (E.limiteFalha) return { data: null, error: { message: "limitador fora do ar" } };
        const chave = String(args.chave);
        E.chavesDeLimite.push(`${chave}/${args.maximo}/${args.janela_segundos}`);
        E.limites[chave] = (E.limites[chave] ?? 0) + 1;
        return { data: E.limites[chave] <= Number(args.maximo), error: null };
      }
      return { data: [{ email: "dono@exemplo.test", phone: null, full_name: "Dora Dona" }], error: null };
    },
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
    limites: {},
    limiteFalha: false,
    chavesDeLimite: [],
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

test("P3-L5 — recusada pelo tecto do anúncio: o tecto da conta não é consultado nem gasto", async () => {
  E.limites[`pergunta:a:${MORADOR}:${IMOVEL}`] = 3;
  const r = await perguntar("Mais uma pergunta?");
  assert.equal(r.ok, false);
  assert.ok(!E.chavesDeLimite.some((c) => c.startsWith(`pergunta:c:${MORADOR}/`)), JSON.stringify(E.chavesDeLimite));
  assert.equal(E.limites[`pergunta:c:${MORADOR}`] ?? 0, 0);
});

test("P3-E2 — conversa já aberta e pergunta SEM texto: nada se reenvia à conversa", async () => {
  E.leadDoInteressado = true;
  const r = await requestLead(IMOVEL, "x", "duvida", "   ");
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.deepEqual(E.mensagens, []);
});

test("P3-K5 — a cerca 2 não tapa palavras comuns depois do nome da rede", async () => {
  const { taparContactosDaPergunta } = await import("../pergunta/tapar.ts");
  for (const t of ["O whatsapp é para combinar a visita?", "Vi no insta: mostra a varanda?", "O telegram é aqui no anúncio?"]) {
    assert.equal(taparContactosDaPergunta(t), t, t);
  }
  assert.equal(taparContactosDaPergunta("meu insta é fulano.silva"), "meu insta é [contato protegido]", "controlo: o handle tapa");
});
