/*
  E1399 (ORDEM-DUET-2323, decisão do Gerente sobre a D4 da 2321) — a caixa de e-mails de teste guarda cada entrada por
  7 dias; ao fim de 7 dias, a rotina de limpeza diária do mapa de retenção (rodarEliminacao, Prompt 58) apaga-a.
  Empilhado na E1398 (a caixa passa a guardar códigos de assinatura das contas de teste mesmo sem serviço de envio).
  A rotina corre DE VERDADE aqui (harness: só "server-only", "next/headers" e os clientes do Supabase são trocados);
  o banco é um falso em memória, passado à rotina.
   R1  uma entrada com 8 dias é apagada (e vai para o livro); uma com 1 dia fica;
   R2  a limpeza dos outros itens não muda: nada mais é apagado e o resto do mapa fica como estava;
   R3  o item da caixa no mapa: 7 dias desde a criação, decisão proposta, fase 1 — sai da lista dos sem-regra;
   R4  modo simulado (sem a chave ELIMINACAO_ATIVA): só conta, nada sai.
  Roda: node --test src/lib/minimizacao/e1399-retencao-caixa-teste.test.ts
*/
import { register } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";

register("./e1399-harness/loader.mjs", import.meta.url);
const { rodarEliminacao } = await import("./servidor.ts");
const { INVENTARIO } = await import("../../config/retencao.ts");
const { eliminaDeVerdade, motivoSimulado, textoPrazo } = await import("./regras.ts");

type Linha = Record<string, unknown>;
const DIA = 86_400_000;
const AGORA = new Date();
const haDias = (d: number) => new Date(AGORA.getTime() - d * DIA).toISOString();

/** Banco falso em memória: eq/lt/in/is/not/order/limit sobre as linhas; select (com count), insert, upsert, delete. */
function bancoFalso(tabelas: Record<string, Linha[]>) {
  const t = (nome: string) => (tabelas[nome] ??= []);
  function consulta(nome: string) {
    const filtros: ((l: Linha) => boolean)[] = [];
    let acao: "select" | "delete" = "select";
    let contar = false;
    let limite = Infinity;
    const q = {
      select(_c?: string, o?: { count?: string; head?: boolean }) {
        if (o?.count) contar = true;
        return q;
      },
      delete() {
        acao = "delete";
        return q;
      },
      insert(l: Linha | Linha[]) {
        t(nome).push(...(Array.isArray(l) ? l : [l]));
        return Promise.resolve({ data: null, error: null });
      },
      upsert(l: Linha) {
        t(nome).push(l);
        return Promise.resolve({ data: null, error: null });
      },
      eq(c: string, v: unknown) {
        filtros.push((l) => l[c] === v);
        return q;
      },
      lt(c: string, v: string) {
        filtros.push((l) => String(l[c]) < v);
        return q;
      },
      in(c: string, v: unknown[]) {
        filtros.push((l) => v.includes(l[c]));
        return q;
      },
      is(c: string, v: unknown) {
        filtros.push((l) => (l[c] ?? null) === v);
        return q;
      },
      not(c: string, _op: string, v: unknown) {
        filtros.push((l) => (l[c] ?? null) !== v);
        return q;
      },
      order() {
        return q;
      },
      limit(n: number) {
        limite = n;
        return q;
      },
      then(ok: (r: unknown) => unknown, falha?: (e: unknown) => unknown) {
        const casam = t(nome).filter((l) => filtros.every((f) => f(l)));
        let r: unknown;
        if (acao === "delete") {
          tabelas[nome] = t(nome).filter((l) => !casam.includes(l));
          r = { data: null, error: null };
        } else r = contar ? { count: casam.length, data: null, error: null } : { data: casam.slice(0, limite), error: null };
        return Promise.resolve(r).then(ok, falha);
      },
    };
    return q;
  }
  return {
    from: (nome: string) => consulta(nome),
    storage: { from: () => ({ remove: async () => ({ error: null }) }) },
    rpc: async () => ({ data: null, error: null }),
  };
}

function cenario() {
  return {
    emails_teste: [
      { id: "e8", criado_em: haDias(8), usuario_id: "conta-teste", evento: "contract_signature_code" },
      { id: "e1", criado_em: haDias(1), usuario_id: "conta-teste", evento: "contract_signature_code" },
    ],
    // Outros itens do mapa, velhos: a rotina não os pode apagar (fase 2, só contagem).
    ia_chamadas: [{ id: "ia-velha", criada_em: haDias(200) }],
    push_envios: [{ id: "push-velho", criado_em: haDias(100), user_id: "pessoa-real" }],
    eventos: [{ id: 1, criado_em: haDias(400) }],
    profiles: [{ id: "conta-teste", is_teste: true }, { id: "pessoa-real", is_teste: false }],
  } as Record<string, Linha[]>;
}

test("R1: a rotina diária apaga a entrada da caixa com 8 dias (e regista-a no livro); a de 1 dia fica", async () => {
  const tabelas = cenario();
  const r = await rodarEliminacao(bancoFalso(tabelas) as never, AGORA, false);
  assert.deepEqual(tabelas.emails_teste.map((l) => l.id), ["e1"], "só a de 1 dia fica");
  const livro = (tabelas.eliminacoes_registro ?? []).filter((l) => l.tipo === "emails_teste");
  assert.deepEqual(livro.map((l) => [l.ref_id, l.origem, l.motivo, l.modo, l.teste]), [["e8", "public.emails_teste", "prazo", "apagado", true]]);
  assert.ok(r.eliminados >= 1);
  const rel = (tabelas.eliminacoes_simulado ?? []).find((l) => l.item === "emails_teste");
  assert.equal(rel?.real, true, "o relatório do dia diz que saiu de verdade");
  assert.equal(rel?.vencidos_teste, 1);
  assert.equal(rel?.vencidos, 0, "conta real: nenhuma");
});

test("R2: a limpeza dos outros itens não muda — nada mais sai, e o livro só tem a caixa", async () => {
  const tabelas = cenario();
  await rodarEliminacao(bancoFalso(tabelas) as never, AGORA, false);
  assert.deepEqual(tabelas.ia_chamadas.map((l) => l.id), ["ia-velha"]);
  assert.deepEqual(tabelas.push_envios.map((l) => l.id), ["push-velho"]);
  assert.deepEqual(tabelas.eventos.map((l) => l.id), [1]);
  assert.equal(tabelas.profiles.length, 2, "nenhuma conta tocada");
  const tipos = new Set((tabelas.eliminacoes_registro ?? []).map((l) => l.tipo));
  assert.deepEqual([...tipos], ["emails_teste"]);
  // O resto do mapa: os itens que apagam de verdade são os de antes + a caixa de teste.
  assert.deepEqual(INVENTARIO.filter(eliminaDeVerdade).map((x) => x.id).sort(), ["emails_teste", "inquilino-docs/recusado", "matricula/arquivo", "property-photos", "qualificacao/documento"]);
});

test("R3: o item da caixa no mapa tem a regra — 7 dias desde a criação, apagar, decisão proposta, fase 1", () => {
  const item = INVENTARIO.find((x) => x.id === "emails_teste");
  assert.ok(item);
  assert.equal(item.origem, "public.emails_teste");
  assert.equal(item.prazoDias, 7);
  assert.equal(item.gatilho, "criacao");
  assert.equal(item.modo, "apagar");
  assert.notEqual(item.base, "pendente", "saiu da lista dos sem-regra");
  assert.equal(item.fase, 1);
  assert.equal(motivoSimulado(item), null, "apaga de verdade");
  assert.equal(textoPrazo(item).startsWith("7 "), true);
});

test("R4: modo simulado (chave desligada) — a caixa só é contada; nada sai", async () => {
  const tabelas = cenario();
  await rodarEliminacao(bancoFalso(tabelas) as never, AGORA, true);
  assert.deepEqual(tabelas.emails_teste.map((l) => l.id), ["e8", "e1"]);
  assert.equal((tabelas.eliminacoes_registro ?? []).length, 0);
  const rel = (tabelas.eliminacoes_simulado ?? []).find((l) => l.item === "emails_teste");
  assert.equal(rel?.real, false);
  assert.equal(rel?.vencidos_teste, 1);
});

// Pista 3 (mordida da ORDEM-2324): se o banco recusa apagar, a entrada fica, o livro NÃO a regista como apagada e a
// rotina conta a falha. Sem este caso, engolir o erro do delete do coletor (o mutante W11) passava a trava: o livro de
// eliminações diria "apagado" de uma linha que continua na caixa.
test("R5: o banco recusa apagar a entrada → ela fica, o livro não a dá como apagada e a falha é contada", async () => {
  const tabelas = cenario();
  const banco = bancoFalso(tabelas);
  const deOrigem = banco.from;
  banco.from = (nome: string) => {
    const q = deOrigem(nome);
    if (nome !== "emails_teste") return q;
    const apagar = q.delete;
    q.delete = () => {
      apagar();
      return { eq: () => Promise.resolve({ data: null, error: { message: "recusado pelo banco" } }) } as never;
    };
    return q;
  };
  const r = await rodarEliminacao(banco as never, AGORA, false);
  assert.deepEqual(tabelas.emails_teste.map((l) => l.id), ["e8", "e1"], "nada saiu da caixa");
  assert.deepEqual((tabelas.eliminacoes_registro ?? []).filter((l) => l.tipo === "emails_teste"), [], "o livro não regista o que não saiu");
  assert.ok(r.falhas >= 1, "a falha é contada");
});
