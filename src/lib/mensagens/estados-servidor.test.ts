/*
  Mensagens, fatia 3 — a leitura dos estados (pedido e anúncio) para as conversas do morador.
  • O pedido vai pela SESSÃO (RLS: só os próprios), e só os meus como morador (tenant_id = eu).
  • O anúncio pausado não é público (RLS), por isso o imóvel vem pelo cliente de serviço — só id, status, motivo, cidade,
    título e dono dos imóveis das MINHAS conversas. Repõe o papel e o título da conversa que caiu em "Suporte" por o imóvel
    estar oculto (o bug que a tela 15 expôs). Nunca o motivo da recusa (reject_reason).
  • Best-effort: qualquer leitura que falhe deixa a conversa sem estado (nunca inventa "recusado" nem "pausado").
  Roda: node --test --experimental-strip-types src/lib/mensagens/estados-servidor.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { estadosDasConversas, imoveisDasConversas, type ClienteDeLeitura, type ConversaComEstado } from "./estados-servidor.ts";

type Linha = Record<string, unknown>;
interface Registo {
  tabela: string;
  colunas: string;
  filtros: [string, string, unknown][];
}

/** Erro COM linhas: o cliente devolveu dados velhos junto com o erro (o contrato: erro nunca se lê como dados). */
class ErroComLinhas extends Error {
  linhas: Linha[];
  constructor(linhas: Linha[]) {
    super("erro com linhas");
    this.linhas = linhas;
  }
}

function fake(tabelas: Record<string, Linha[] | Error>, registo: Registo[]): ClienteDeLeitura {
  return {
    from(tabela: string) {
      const r: Registo = { tabela, colunas: "", filtros: [] };
      registo.push(r);
      const q = {
        select(c: string) {
          r.colunas = c;
          return q;
        },
        eq(col: string, v: unknown) {
          r.filtros.push(["eq", col, v]);
          return q;
        },
        in(col: string, v: unknown) {
          r.filtros.push(["in", col, v]);
          return q;
        },
        then(ok: (v: { data: Linha[] | null; error: Error | null }) => unknown, ko?: (e: unknown) => unknown) {
          const t = tabelas[tabela];
          let linhas: Linha[] = t instanceof ErroComLinhas ? t.linhas : t instanceof Error || !t ? [] : t;
          for (const [op, col, v] of r.filtros) {
            linhas = linhas.filter((l) => (op === "eq" ? l[col] === v : (v as unknown[]).includes(l[col])));
          }
          const res = t instanceof ErroComLinhas ? { data: linhas, error: t } : t instanceof Error ? { data: null, error: t } : { data: linhas, error: null };
          return Promise.resolve(res).then(ok, ko);
        },
      };
      return q as never;
    },
  };
}

const EU = "u-eu";
const conversas = (): ConversaComEstado[] => [
  { papel: "inquilino", property: "Casa 1", propertyId: "p1" },
  // O imóvel pausado de outro dono: pela sessão o join volta vazio — sem título e sem dono, a conversa caiu em "suporte".
  { papel: "suporte", property: "", propertyId: "p2" },
  { papel: "proprietario", property: "Casa 3", propertyId: "p3" },
  { papel: "inquilino", property: "Casa 4", propertyId: "p4", contratoId: "ct4" },
  { papel: "suporte", property: "" },
  { papel: "parceiros", property: "Pedido de serviço", propertyId: "p5", pedidoParceiroId: "pp5" },
];
const LEADS: Linha[] = [
  { property_id: "p1", tenant_id: EU, status: "rejected", rejected_at: "2026-12-12T17:05:00Z", inicio_desejado: "2027-01-10", reject_reason: "não gosto de pets" },
  { property_id: "p3", tenant_id: "inq3", status: "rejected", rejected_at: null, inicio_desejado: null },
  { property_id: "p2", tenant_id: "outra", status: "rejected", rejected_at: null, inicio_desejado: null },
];
const IMOVEIS: Linha[] = [
  { id: "p1", status: "active", pausa_motivo: null, city: "Uberlândia", title: "Casa 1", owner_id: "dono1" },
  { id: "p2", status: "paused", pausa_motivo: "dono", city: "Uberaba", title: "Studio Centro", owner_id: "dono2" },
  { id: "p3", status: "paused", pausa_motivo: "dono", city: "X", title: "Casa 3", owner_id: EU },
  { id: "p4", status: "paused", pausa_motivo: "dono", city: "Y", title: "Casa 4", owner_id: "dono4" },
  { id: "p5", status: "paused", pausa_motivo: "dono", city: "Z", title: "Casa 5", owner_id: "dono5" },
];

async function tudo(cs: ConversaComEstado[], rs: Registo[], tab: { leads?: Linha[] | Error; properties?: Linha[] | Error } = {}, semAdmin = false) {
  const admin = semAdmin ? null : fake({ properties: tab.properties ?? IMOVEIS }, rs);
  const mapa = await imoveisDasConversas(admin, cs, EU);
  await estadosDasConversas(fake({ leads: tab.leads ?? LEADS }, rs), mapa, cs, EU);
}

test("ES-1: recusado na c1; a c2 (pausado, oculto pela RLS) volta a ser do morador, com título, e mostra o pausado", async () => {
  const cs = conversas();
  await tudo(cs, []);
  assert.deepEqual(cs[0].estado, { tipo: "pedido_recusado", quando: "2026-12-12T17:05:00Z", cidade: "Uberlândia", entrada: "2027-01-10" });
  assert.equal(cs[1].papel, "inquilino");
  assert.equal(cs[1].property, "Studio Centro");
  assert.deepEqual(cs[1].estado, { tipo: "anuncio_pausado", peloDono: true, cidade: "Uberaba", entrada: null });
  assert.ok(!JSON.stringify(cs).includes("pets"), "o motivo da recusa nunca chega");
});

test("ES-2: sem estado — o lado do dono, a conversa com contrato, o suporte de verdade e o pedido de parceiro", async () => {
  const cs = conversas();
  await tudo(cs, []);
  assert.equal(cs[2].estado, undefined);
  assert.equal(cs[3].estado, undefined);
  assert.equal(cs[4].estado, undefined);
  assert.equal(cs[4].papel, "suporte");
  assert.equal(cs[5].estado, undefined);
  assert.equal(cs[5].papel, "parceiros");
});

test("ES-3: o que se lê — imóveis só das minhas conversas de morador/sem dono; pedidos só os meus, pela sessão, sem o motivo", async () => {
  const rs: Registo[] = [];
  await tudo(conversas(), rs);
  const imovel = rs.find((r) => r.tabela === "properties")!;
  assert.deepEqual(imovel.filtros, [["in", "id", ["p1", "p2", "p4"]]]);
  assert.equal(imovel.colunas, "id, status, pausa_motivo, city, title, owner_id");
  const lead = rs.find((r) => r.tabela === "leads")!;
  assert.deepEqual(lead.filtros, [["eq", "tenant_id", EU], ["in", "property_id", ["p1", "p2"]]]);
  assert.doesNotMatch(lead.colunas, /reject_reason/);
  assert.equal(rs.length, 2);
});

test("ES-4: o dono que fala do próprio imóvel (caído em suporte) volta a proprietário, sem estado", async () => {
  const cs: ConversaComEstado[] = [{ papel: "suporte", property: "", propertyId: "p3" }];
  await tudo(cs, [], { properties: IMOVEIS });
  assert.equal(cs[0].papel, "proprietario");
  assert.equal(cs[0].property, "Casa 3");
  assert.equal(cs[0].estado, undefined);
});

test("ES-5: sem conversa de imóvel, nenhuma leitura", async () => {
  const rs: Registo[] = [];
  await tudo(conversas().filter((c) => !c.propertyId || c.pedidoParceiroId || c.papel === "proprietario"), rs);
  assert.equal(rs.length, 0);
});

test("ES-6: leitura que falha nunca inventa estado nem papel", async () => {
  const cs1 = conversas();
  await tudo(cs1, [], { leads: new Error("rls") });
  assert.equal(cs1[0].estado, undefined);
  assert.equal(cs1[1].estado?.tipo, "anuncio_pausado");
  const cs2 = conversas();
  await tudo(cs2, [], { properties: new Error("x") });
  assert.deepEqual(cs2[0].estado, { tipo: "pedido_recusado", quando: "2026-12-12T17:05:00Z", cidade: null, entrada: "2027-01-10" });
  assert.equal(cs2[1].papel, "suporte");
  assert.equal(cs2[1].estado, undefined);
  const cs3 = conversas();
  await tudo(cs3, [], {}, true);
  assert.equal(cs3[0].estado?.tipo, "pedido_recusado");
  assert.equal(cs3[1].papel, "suporte");
});

test("ES-7: uma leitura que rebenta (exceção) não derruba a lista", async () => {
  const cs = conversas();
  const bomba: ClienteDeLeitura = {
    from() {
      throw new Error("bum");
    },
  };
  const mapa = await imoveisDasConversas(bomba, cs, EU);
  await estadosDasConversas(bomba, mapa, cs, EU);
  assert.ok(cs.every((c) => c.estado === undefined));
  assert.equal(cs[1].papel, "suporte");
});

test("ES-8: o papel que a sessão já resolveu nunca é trocado (só o 'suporte' que ficou sem dono)", async () => {
  // Dado incoerente de propósito: o serviço diz que o dono sou eu, mas a sessão já tinha visto a conversa como de morador.
  const cs: ConversaComEstado[] = [{ papel: "inquilino", property: "", propertyId: "p3" }];
  await tudo(cs, []);
  assert.equal(cs[0].papel, "inquilino");
  assert.equal(cs[0].property, "");
});

test("ES-9 (cadeado do erro): leitura com erro nunca se lê como dados, mesmo que venham linhas junto", async () => {
  // Pedidos com erro e linhas: o recusado da c1 NÃO pode aparecer (seria o estado de uma leitura falhada).
  const cs1 = conversas();
  await tudo(cs1, [], { leads: new ErroComLinhas(LEADS) });
  assert.equal(cs1[0].estado, undefined);
  // Imóveis com erro e linhas: a c2 continua "suporte" (sem papel nem título inventados) e sem pausado.
  const cs2 = conversas();
  await tudo(cs2, [], { properties: new ErroComLinhas(IMOVEIS) });
  assert.equal(cs2[1].papel, "suporte");
  assert.equal(cs2[1].property, "");
  assert.equal(cs2[1].estado, undefined);
});
