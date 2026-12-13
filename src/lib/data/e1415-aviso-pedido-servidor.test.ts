/*
  E1415 (ORDEM-DUET-2370 + 2374; ordem formal 2378) — o AVISO REAL do pedido de moradia (avisarCompativeisDoPedido e
  avisarPedidosDoImovel, src/lib/data/pedidos-compat.ts), com o harness e1415-harness/ (só as bordas trocadas):
   S1 (2374) o dono com DOIS imóveis compatíveis recebe UM aviso (um sino, uma linha em pedido_avisos, uma entrada na
      fila do e-mail) que mostra os DOIS;
   S2 até 3 nomes no sino e depois "e mais N";
   S3 o orçamento corta a 100% pelo total do CARTÃO lido do imóvel: 105% não avisa; a limpeza durante a estadia conta;
   S4 o dono com os avisos de pedidos desligados não é avisado (nem linha em pedido_avisos);
   S5 o imóvel publicado avisa o dono com a lista de TODOS os imóveis dele que combinam com o pedido.
   S7/S8 (E1450) a guarda dos 30 dias no canal dos pedidos: o morador avisado deste anúncio há 10 dias (pelo pedido ou
      pela busca salva) não é avisado de novo; avisado há 31 dias, é.
  Roda: node --test src/lib/data/e1415-aviso-pedido-servidor.test.ts
*/
import { register } from "node:module";
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

register("./e1415-harness/loader.mjs", import.meta.url);
const { avisarCompativeisDoPedido, avisarPedidosDoImovel } = await import("./pedidos-compat.ts");

type Linha = Record<string, unknown>;
const g = globalThis as unknown as { __e1415Admin?: unknown; __e1415Notify?: Linha[]; __e1415Fila?: Linha[] };
/** Pista 3: a leitura das preferências dos donos (notif_categorias_desligadas) falha. */
let falharPreferencias = false;

const PEDIDO = "a0000000-0000-4000-8000-000000000001";
const MORADOR = "a0000000-0000-4000-8000-000000000002";
const DONO = "b0000000-0000-4000-8000-000000000001";
const OUTRO = "b0000000-0000-4000-8000-000000000002";

let tabelas: Record<string, Linha[]>;
let pares: Linha[];

function par(imovel: string, dono: string, titulo: string, nota: number): Linha {
  return {
    pedido_id: PEDIDO, imovel_id: imovel, dono_id: dono, titulo, situacao: "compativel", nota, motivo: null,
    total_mensal: 0, orcamento: 3500, vagas: 4, ocupantes: 2, prazo_dias: 60, min_dias: 30, max_dias: 180,
    entrada: "2027-02-01", disponivel_desde: null,
  };
}
const imovel = (id: string, monthly_price: number, extra: Linha = {}): Linha => ({ id, monthly_price, condo_fee: 0, utilities_mode: null, utilities_estimate: null, limpeza_estadia: null, ...extra });

function falsoAdmin() {
  const consulta = (tabela: string) => {
    let rows = [...(tabelas[tabela] ?? [])];
    let modo: "ler" | "atualizar" = "ler";
    let valores: Linha = {};
    // O select devolve SÓ as colunas pedidas (a coluna esquecida na leitura chega vazia, como no banco).
    let colunas: string[] | null = null;
    const projetar = (r: Linha) => (colunas ? Object.fromEntries(colunas.map((c) => [c, r[c]])) : r);
    const q: Record<string, unknown> = {
      select: (c?: string) => ((colunas = c && c !== "*" ? c.split(",").map((x) => x.trim()) : null), q),
      eq: (c: string, v: unknown) => ((rows = rows.filter((r) => r[c] === v)), q),
      in: (c: string, v: unknown[]) => ((rows = rows.filter((r) => v.includes(r[c]))), q),
      is: (c: string, v: unknown) => ((rows = rows.filter((r) => (r[c] ?? null) === v)), q),
      gt: () => q,
      gte: () => q,
      order: () => q,
      limit: () => q,
      maybeSingle: async () => ({ data: rows[0] ? projetar(rows[0]) : null, error: null }),
      update: (v: Linha) => ((modo = "atualizar"), (valores = v), q),
      insert: async (v: Linha) => {
        const lista = (tabelas[tabela] ??= []);
        if (tabela === "pedido_avisos" && lista.some((r) => r.pedido_id === v.pedido_id && r.dono_id === v.dono_id)) return { error: { code: "23505" } };
        lista.push(v);
        return { error: null };
      },
      then: (ok: (x: unknown) => unknown) => {
        if (falharPreferencias && tabela === "profiles" && colunas?.includes("notif_categorias_desligadas")) return ok({ data: null, error: { message: "falha de leitura" } });
        if (modo === "atualizar") for (const r of rows) Object.assign(r, valores);
        return ok({ data: rows.map(projetar), error: null });
      },
    };
    return q;
  };
  return {
    from: consulta,
    rpc: async (_nome: string, a: { p_pedido: string | null; p_imovel: string | null; p_dono: string | null }) => ({
      data: pares.filter((p) => (!a.p_pedido || p.pedido_id === a.p_pedido) && (!a.p_imovel || p.imovel_id === a.p_imovel) && (!a.p_dono || p.dono_id === a.p_dono)),
      error: null,
    }),
    auth: { admin: { getUserById: async () => ({ data: { user: { email_confirmed_at: "2026-12-01T00:00:00Z", phone_confirmed_at: null } } }) } },
  };
}

beforeEach(() => {
  tabelas = {
    pedidos_moradia: [{ id: PEDIDO, inquilino_id: MORADOR, criado_em: "2026-12-11T12:00:00Z", cidade: "Uberlândia", uf: "MG", data_inicio: "2027-02-01", prazo_meses: 2, qtd_ocupantes: 2, orcamento_mensal: 3500, motivo: "outro", pets: false, criancas: false }],
    profiles: [
      { id: DONO, email: "dono@teste.invalid", full_name: "Dono", pausada_em: null, notif_categorias_desligadas: null },
      { id: OUTRO, email: "outro@teste.invalid", full_name: "Outro", pausada_em: null, notif_categorias_desligadas: null },
    ],
    properties: [],
    pedido_avisos: [],
    telefone_verificacao: [],
  };
  pares = [];
  falharPreferencias = false;
  g.__e1415Admin = falsoAdmin();
  g.__e1415Notify = [];
  g.__e1415Fila = [];
});

const sinos = (dono: string) => (g.__e1415Notify ?? []).filter((n) => n.userId === dono);
const fila = (dono: string) => (g.__e1415Fila ?? []).filter((n) => n.usuarioId === dono);
const avisos = (dono: string) => tabelas.pedido_avisos.filter((a) => a.dono_id === dono);

test("S1 (2374). dono com dois imóveis compatíveis → UM aviso que mostra os dois (sino, pedido_avisos, fila)", async () => {
  pares = [par("i3100", DONO, "Central 3100", 70), par("i2800", DONO, "Saraiva 2800", 60)];
  tabelas.properties = [imovel("i3100", 3100), imovel("i2800", 2800)];
  await avisarCompativeisDoPedido(PEDIDO);
  assert.equal(sinos(DONO).length, 1, "um sino");
  assert.equal(sinos(DONO)[0].textoAviso, "Combina com “Central 3100” e “Saraiva 2800”");
  assert.equal(avisos(DONO).length, 1, "uma linha em pedido_avisos");
  assert.equal(avisos(DONO)[0].imovel_id, "i3100", "o de maior nota fica na linha");
  assert.equal(fila(DONO).length, 1, "uma entrada na fila do e-mail");
  assert.deepEqual((fila(DONO)[0].extra as Linha).imoveis, ["i3100", "i2800"], "o e-mail sabe dos dois");
});

test("S2 (2374). quatro imóveis do mesmo dono: três nomes e 'e mais 1'; o outro dono tem o seu aviso", async () => {
  pares = [par("a", DONO, "A", 90), par("b", DONO, "B", 80), par("c", DONO, "C", 70), par("d", DONO, "D", 60), par("o", OUTRO, "O", 50)];
  tabelas.properties = ["a", "b", "c", "d", "o"].map((id) => imovel(id, 3000));
  await avisarCompativeisDoPedido(PEDIDO);
  assert.equal(sinos(DONO).length, 1);
  assert.equal(sinos(DONO)[0].textoAviso, "Combina com “A”, “B”, “C” e mais 1");
  assert.equal(sinos(OUTRO).length, 1);
  assert.equal(sinos(OUTRO)[0].textoAviso, "Combina com “O”");
});

test("S3. orçamento a 100% pelo total do cartão: 105% não avisa; a limpeza durante a estadia conta; 100% avisa", async () => {
  pares = [par("p105", DONO, "Cento e cinco", 70), par("limpa", OUTRO, "Com limpeza", 70)];
  tabelas.properties = [imovel("p105", 3675), imovel("limpa", 3400, { limpeza_estadia: { porMes: 2, inclui: "", valorMes: 200 } })];
  await avisarCompativeisDoPedido(PEDIDO);
  assert.equal(sinos(DONO).length + sinos(OUTRO).length, 0, "nenhum sino");
  assert.equal(tabelas.pedido_avisos.length, 0, "nenhuma linha");
  assert.equal((g.__e1415Fila ?? []).length, 0, "nenhum e-mail na fila");
  tabelas.properties = [imovel("p105", 3500), imovel("limpa", 3300, { limpeza_estadia: { porMes: 2, inclui: "", valorMes: 200 } })];
  await avisarCompativeisDoPedido(PEDIDO);
  assert.equal(sinos(DONO).length, 1, "100% avisa");
  assert.equal(sinos(OUTRO).length, 1, "3.300 + 200 = 3.500 avisa");
});

test("S4. o dono com os avisos de pedidos desligados não é avisado nem ganha linha", async () => {
  tabelas.profiles[0].notif_categorias_desligadas = ["sugestoes"];
  pares = [par("x", DONO, "X", 70), par("y", OUTRO, "Y", 70)];
  tabelas.properties = [imovel("x", 3000), imovel("y", 3000)];
  await avisarCompativeisDoPedido(PEDIDO);
  assert.equal(sinos(DONO).length, 0);
  assert.equal(avisos(DONO).length, 0);
  assert.equal(fila(DONO).length, 0);
  assert.equal(sinos(OUTRO).length, 1, "o outro dono, sim");
});

test("S5 (2374). imóvel publicado: o aviso ao dono lista todos os imóveis dele que combinam com o pedido", async () => {
  pares = [par("novo", DONO, "Novo", 60), par("antigo", DONO, "Antigo", 80)];
  tabelas.properties = [imovel("novo", 3000), imovel("antigo", 3200)];
  await avisarPedidosDoImovel("novo");
  assert.equal(sinos(DONO).length, 1);
  assert.equal(sinos(DONO)[0].textoAviso, "Combina com “Antigo” e “Novo”");
});

test("S6 (Pista 3). sem as preferências dos donos lidas, ninguém é avisado agora (falha fechada) e não fica linha", async () => {
  // Quem desligou os avisos de pedidos não pode receber um porque a leitura falhou; sem linha em pedido_avisos, um
  // próximo disparo pode avisar. Sem isto, ignorar o erro da leitura (falha aberta) sobrevivia.
  tabelas.profiles[0].notif_categorias_desligadas = ["sugestoes"];
  falharPreferencias = true;
  pares = [par("x", DONO, "X", 70), par("y", OUTRO, "Y", 70)];
  tabelas.properties = [imovel("x", 3000), imovel("y", 3000)];
  await avisarCompativeisDoPedido(PEDIDO);
  for (const d of [DONO, OUTRO]) {
    assert.equal(sinos(d).length, 0, `${d}: sem sino`);
    assert.equal(avisos(d).length, 0, `${d}: sem linha`);
    assert.equal(fila(d).length, 0, `${d}: sem e-mail na fila`);
  }
});

// ── E1450: a guarda dos 30 dias no canal dos pedidos (o mesmo morador, o mesmo anúncio) ─────────────────────────────
const haDias = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();
const jaAvisado = (evento: string, dias: number): Linha => ({
  usuario_id: MORADOR, evento, ref_id: "novo", chave: `proativo:${evento}:${MORADOR}:novo`, criado_em: haDias(dias), enviado_em: haDias(dias), descartado_em: null,
});

test("S7 (E1450). o morador avisado deste anúncio há 10 dias não é avisado de novo (pelo pedido ou pela busca salva)", async () => {
  pares = [par("novo", DONO, "Novo", 60)];
  tabelas.properties = [imovel("novo", 3000)];
  for (const evento of ["pedido_imovel_novo", "saved_search_match"]) {
    tabelas.emails_proativos = [jaAvisado(evento, 10)];
    g.__e1415Fila = [];
    await avisarPedidosDoImovel("novo");
    assert.equal(fila(MORADOR).length, 0, `${evento} há 10 dias: não avisa`);
  }
});

test("S8 (E1450). avisado há 31 dias: o morador é avisado; nunca avisado: também (controlo)", async () => {
  pares = [par("novo", DONO, "Novo", 60)];
  tabelas.properties = [imovel("novo", 3000)];
  tabelas.emails_proativos = [jaAvisado("pedido_imovel_novo", 31)];
  await avisarPedidosDoImovel("novo");
  assert.equal(fila(MORADOR).length, 1, "há 31 dias: avisa");
  assert.equal(fila(MORADOR)[0].evento, "pedido_imovel_novo");
  assert.equal(fila(MORADOR)[0].refId, "novo");
  tabelas.emails_proativos = [];
  g.__e1415Fila = [];
  await avisarPedidosDoImovel("novo");
  assert.equal(fila(MORADOR).length, 1, "nunca avisado: avisa");
});
