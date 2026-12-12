/*
  Ponto 7c do coordenador (ordem do Gerente) — a limpeza de preparo congela-se no ACEITE, como os outros valores do
  anúncio (0390), sem tocar na 0390. Até aqui, o contrato sem proposta lia a limpeza de preparo do anúncio DO DIA
  (properties.prep_fee): o dono que a subisse depois do aceite mudava o que o contrato cobra no 1.º bloco.
    L1  a migração nova (0395) junta a coluna limpeza_preparo a valores_do_aceite: anulável (null = cópia de antes da
        0395), não negativa; a 0390 fica como está; aplicar idempotente, registado; rollback que a tira;
    L2  o aceite da candidatura guarda a limpeza de preparo do anúncio desse momento (sem ela no anúncio: 0);
    L3  banco ainda sem a coluna (código novo antes da 0395): a cópia grava-se como antes, sem a limpeza;
    L4  o contrato sem proposta cobra a limpeza da cópia, mesmo depois de o dono editar o anúncio;
    L5  cópia de antes da 0395 (limpeza_preparo null) ou sem cópia: a do anúncio, como antes;
    L6  com proposta: vale a da versão aceite, a cópia nem conta;
    L7  leitura da cópia que falha: lança (nada se cobra de outra fonte); tabela ou coluna ausentes: como antes.
  Roda: node --test src/lib/contrato/e7c-limpeza-no-aceite.test.ts
*/
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { register } from "node:module";
import { pathToFileURL } from "node:url";
import { criarBanco } from "../testes/banco-falso.ts";

register(pathToFileURL("src/lib/contrato/e1283-harness/loader.mjs"));
const S = await import("./valores-do-aceite-servidor.ts");
const C = await import("../data/contrato-componentes.ts");

const IMOVEL = "11111111-0000-4000-8000-000000000001";
const LEAD = "22222222-0000-4000-8000-000000000002";
const PROPOSTA = "33333333-0000-4000-8000-000000000003";
const CONTRATO = "44444444-0000-4000-8000-000000000004";

const ANUNCIO = { id: IMOVEL, monthly_price: 2400, condo_fee: 350, utilities_mode: "fixed", utilities_estimate: 200, limpeza_estadia: null, prep_fee: 450 };

function banco(o: { copia?: Record<string, unknown> | null; contrato?: Record<string, unknown> } = {}) {
  return criarBanco({
    properties: [{ ...ANUNCIO }],
    leads: [{ id: LEAD, property_id: IMOVEL, status: "accepted" }],
    valores_do_aceite: o.copia ? [{ lead_id: LEAD, aluguel_mensal: 2400, condominio: 350, contas_fixas: 200, limpeza_estadia: null, ...o.copia }] : [],
    contratos: [{ id: CONTRATO, lead_id: LEAD, proposta_id: null, property_id: IMOVEL, pets_regras_congeladas: null, ...(o.contrato ?? {}) }],
    propostas: [{ id: PROPOSTA, property_id: IMOVEL, lead_id: LEAD, status: "aceita", versao_atual: 1 }],
    proposta_versoes: [{ proposta_id: PROPOSTA, versao: 1, total_contrato: 5200, limpeza_unica: 300 }],
  });
}

const BLOCOS = [{ numero: 1, meses: 1, inicio: "2027-01-10", fim: "2027-02-09", valor: 2400 }, { numero: 2, meses: 1, inicio: "2027-02-10", fim: "2027-03-11", valor: 2400 }];
const limpezaDoContrato = async (db: ReturnType<typeof criarBanco>) =>
  (await C.componentesDosContratos(db.admin as never, [{ id: CONTRATO, prazoTotalDias: 60, blocos: BLOCOS }])).get(CONTRATO)?.get(1)?.limpeza;

/** O cliente do banco com um erro do PostgREST forçado (o código e a mensagem) numa tabela e operação, uma vez. */
function comErro(db: ReturnType<typeof criarBanco>, tabela: string, op: "select" | "upsert", code: string, quando: (v: unknown) => boolean = () => true) {
  const original = db.admin.from;
  const vezes = { n: 0 };
  const admin = {
    ...db.admin,
    from(nome: string) {
      const q = original(nome) as Record<string, (...a: unknown[]) => unknown>;
      if (nome !== tabela) return q;
      const embrulho = (base: unknown): unknown =>
        new Proxy(base as object, {
          get(alvo, chave) {
            if (chave === "then") {
              const disparar = (alvo as Record<string, unknown>).__disparar as boolean | undefined;
              if (disparar && vezes.n === 0) {
                vezes.n++;
                return (ok: (v: unknown) => unknown) => ok({ data: null, error: { code, message: `erro forçado ${code}` } });
              }
            }
            const v = Reflect.get(alvo, chave);
            if (typeof v !== "function") return v;
            return (...a: unknown[]) => {
              const r = v.apply(alvo, a);
              if (chave === op && quando(a[0])) (r as Record<string, unknown>).__disparar = true;
              return r === alvo ? embrulho(alvo) : r;
            };
          },
        });
      return embrulho(q);
    },
  };
  return { admin, vezes };
}

const ler = (f: string) => readFileSync(f, "utf8");
const MIG = readdirSync("supabase/migrations").find((f) => /^0395_.*\.sql$/.test(f));

test("L1 a migração 0395 junta limpeza_preparo a valores_do_aceite; a 0390 fica como está", () => {
  assert.ok(MIG, "supabase/migrations/0395_*.sql");
  const m = ler(`supabase/migrations/${MIG}`);
  assert.match(m, /alter table public\.valores_do_aceite\s+add column if not exists limpeza_preparo numeric\(12,\s*2\)/);
  assert.doesNotMatch(m, /limpeza_preparo numeric\(12,\s*2\)\s+not null/, "anulável: null = cópia de antes da 0395");
  assert.match(m, /limpeza_preparo is null or limpeza_preparo >= 0/);
  assert.doesNotMatch(m, /grant\s+update/i, "ninguém altera a cópia");
  const m390 = ler(readdirSync("supabase/migrations").map((f) => `supabase/migrations/${f}`).find((f) => /\/0390_/.test(f))!);
  assert.doesNotMatch(m390, /limpeza_preparo|prep_fee/, "a 0390 não se toca");
  const ap = ler("supabase/producao/aplicar-0395.sql");
  assert.match(ap, /^(--.*\n)*begin;/m);
  assert.match(ap, /commit;\s*$/);
  assert.match(ap, /add column if not exists limpeza_preparo/);
  assert.match(ap, /if not exists \(select 1 from pg_constraint where conname = 'valores_do_aceite_limpeza_preparo_check'\)/);
  assert.match(ap, /select '20261212000395', '0395_limpeza_preparo_no_aceite'\s+where not exists/);
  assert.doesNotMatch(ap, /created_by|email/i);
  assert.ok(existsSync("supabase/producao/rollback/0395_rollback.sql"));
  const rb = ler("supabase/producao/rollback/0395_rollback.sql");
  assert.match(rb, /drop column if exists limpeza_preparo/);
  assert.match(rb, /delete from supabase_migrations\.schema_migrations where version = '20261212000395'/);
});

test("L2 o aceite da candidatura guarda a limpeza de preparo do anúncio desse momento", async () => {
  const db = banco();
  assert.equal(await S.guardarCopiaDoAceite(db.admin, LEAD, IMOVEL), true);
  assert.equal(db.banco.valores_do_aceite[0].limpeza_preparo, 450);
  assert.equal(db.banco.valores_do_aceite[0].aluguel_mensal, 2400, "o resto da cópia, como antes");
  const sem = banco();
  sem.banco.properties[0].prep_fee = null;
  assert.equal(await S.guardarCopiaDoAceite(sem.admin, LEAD, IMOVEL), true);
  assert.equal(sem.banco.valores_do_aceite[0].limpeza_preparo, 0, "anúncio sem limpeza de preparo: 0, não null");
  const negativa = banco();
  negativa.banco.properties[0].prep_fee = -5;
  assert.equal(await S.guardarCopiaDoAceite(negativa.admin, LEAD, IMOVEL), true);
  assert.equal(negativa.banco.valores_do_aceite[0].limpeza_preparo, 0);
});

test("L3 banco ainda sem a coluna: a cópia grava-se sem a limpeza (as duas formas do erro)", async () => {
  for (const code of ["PGRST204", "42703"]) {
    const db = banco();
    const f = comErro(db, "valores_do_aceite", "upsert", code, (v) => !!v && typeof v === "object" && "limpeza_preparo" in (v as object));
    assert.equal(await S.guardarCopiaDoAceite(f.admin, LEAD, IMOVEL), true, code);
    assert.equal(f.vezes.n, 1, code);
    assert.equal(db.banco.valores_do_aceite.length, 1, code);
    assert.equal("limpeza_preparo" in db.banco.valores_do_aceite[0], false, code);
    assert.equal(db.banco.valores_do_aceite[0].aluguel_mensal, 2400, code);
  }
  const outro = banco();
  const f = comErro(outro, "valores_do_aceite", "upsert", "23514");
  assert.equal(await S.guardarCopiaDoAceite(f.admin, LEAD, IMOVEL), false, "outro erro não se esconde");
  assert.equal(outro.banco.valores_do_aceite.length, 0);
});

test("L4 sem proposta: o contrato cobra a limpeza da cópia, mesmo com o anúncio editado depois do aceite", async () => {
  const db = banco();
  assert.equal(await S.guardarCopiaDoAceite(db.admin, LEAD, IMOVEL), true);
  db.banco.properties[0].prep_fee = 900;
  assert.equal(await limpezaDoContrato(db), 450);
  const zero = banco({ copia: { limpeza_preparo: 0 } });
  assert.equal(await limpezaDoContrato(zero), 0, "aceite sem limpeza de preparo: o anúncio que a ganhe depois não a cobra");
});

test("L5 cópia de antes da 0395 ou sem cópia: a limpeza do anúncio, como antes", async () => {
  const velha = banco({ copia: { limpeza_preparo: null } });
  velha.banco.properties[0].prep_fee = 900;
  assert.equal(await limpezaDoContrato(velha), 900);
  const semCopia = banco();
  semCopia.banco.properties[0].prep_fee = 900;
  assert.equal(await limpezaDoContrato(semCopia), 900);
  const semLead = banco({ copia: { limpeza_preparo: 450 }, contrato: { lead_id: null } });
  semLead.banco.properties[0].prep_fee = 900;
  assert.equal(await limpezaDoContrato(semLead), 900);
});

test("L6 com proposta: vale a da versão aceite; a cópia nem conta", async () => {
  const db = banco({ copia: { limpeza_preparo: 450 }, contrato: { proposta_id: PROPOSTA } });
  db.banco.properties[0].prep_fee = 900;
  assert.equal(await limpezaDoContrato(db), 300);
});

test("L7 leitura da cópia que falha: lança; tabela ou coluna ausentes: como antes", async () => {
  const falha = banco({ copia: { limpeza_preparo: 450 } });
  falha.falhas.add("valores_do_aceite:select");
  await assert.rejects(() => limpezaDoContrato(falha));
  for (const code of ["42P01", "PGRST205", "42703"]) {
    const db = banco({ copia: { limpeza_preparo: 450 } });
    db.banco.properties[0].prep_fee = 900;
    const f = comErro(db, "valores_do_aceite", "select", code);
    const r = (await C.componentesDosContratos(f.admin as never, [{ id: CONTRATO, prazoTotalDias: 60, blocos: BLOCOS }])).get(CONTRATO)?.get(1)?.limpeza;
    assert.equal(r, 900, code);
    assert.equal(f.vezes.n, 1, code);
  }
});
