/*
  Pista 3, mordida do #4606 (#4563, ponto 8: o aceite depois da 0390 sem a cópia). A pergunta do Gerente: o alerta ao
  admin não tem filtro de repetidos; se o desfazer falhar, cada nova tentativa do fecho grava mais um aviso?
  Na cabeça 5add4f48a, sim (DEFEITO): R2 dava 3 avisos P1 em três cliques e R3 dava 2. A cura: o aviso "não desfeito"
  da mesma candidatura não se repete em 24 horas; o "desfeito" grava-se sempre (acontece uma vez: a candidatura sai
  de aceite); se a leitura do filtro falhar, grava-se (antes repetido que perdido).
    R1  a candidatura DESFEITA não repete: a 2.ª tentativa já não encontra a candidatura aceite (404), sem aviso novo;
    R2  com um contrato já gravado desta candidatura (não se desfaz), três cliques em "Gerar contrato": UM aviso P1
        (a tela continua a pedir um aceite que não se pode refazer: Dúvida para o Gerente, não é desta cura);
    R3  com o momento do aceite ilegível (não se desfaz às cegas), duas tentativas: UM aviso;
    R4  o aviso "não desfeito" de OUTRA candidatura não cala esta; R5  um de há mais de 24 horas também não;
    R6/R9  a leitura do filtro falha ou rebenta: grava-se na mesma; R7  depois de um "não desfeito", o "desfeito"
        grava-se; R8  um aviso de outro assunto não cala este.
  Os mutantes que os testes do PR deixavam vivos (mordida): R10 o corpo do alerta não passa de 1000 caracteres;
  R11 candidatura que não se lê (linha ausente) é momento "ilegível", não "ausente"; R12 a leitura dos contratos que
  falha não desfaz; R13 a candidatura que já não está aceite não se desfaz; R14 o desfazer que rebenta conta como
  não desfeito.
  Corre as acções REAIS pelo harness do PR (./p8-harness/loader.mjs).
  Roda: node --test src/lib/contrato/e4606-alerta-repetido-pista3.test.ts
*/
import { register } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";
import { criarBanco } from "../testes/banco-falso.ts";

register("./p8-harness/loader.mjs", import.meta.url);
const { registrarContrato } = await import("../data/actions.ts");
const { carregarFechamento } = await import("../data/fechamento-servidor.ts");
const { ASSUNTO_ALERTA_ACEITE_SEM_COPIA, corpoDoAlertaAceiteSemCopia } = await import("./aceite-sem-copia.ts");
const { AceiteSemCopia, aluguelSemProposta, tratarAceiteSemCopia } = await import("./valores-do-aceite-servidor.ts");

const DONO = "11111111-0000-4000-8000-000000000001";
const MORADOR = "22222222-0000-4000-8000-000000000002";
const LEAD = "33333333-0000-4000-8000-000000000003";
const IMOVEL = "44444444-0000-4000-8000-000000000004";
const DEPOIS_DA_MARCA = new Date(Date.parse("2026-12-12T02:20:45.087Z") + 3_600_000).toISOString();

type Linha = Record<string, unknown>;
let B: ReturnType<typeof criarBanco>;
function montar(extra: Record<string, Linha[]> = {}) {
  B = criarBanco({
    leads: [{ id: LEAD, owner_id: DONO, tenant_id: MORADOR, property_id: IMOVEL, status: "accepted", decided_by: DONO, accepted_plan: "essencial", accepted_commission_rate: 0.1, inicio_desejado: null, fim_desejado: null, accepted_at: DEPOIS_DA_MARCA }],
    properties: [{ id: IMOVEL, owner_id: DONO, title: "Apartamento de teste", monthly_price: 3000, min_period_days: 30, max_period_days: null }],
    profiles: [
      { id: DONO, full_name: "Dono", email: "dono@teste.invalid", plan: "essencial" },
      { id: MORADOR, full_name: "Morador", email: "morador@teste.invalid" },
    ],
    valores_do_aceite: [],
    contratos: [],
    contrato_blocos: [],
    avisos_daniel: [],
    ...extra,
  });
  const S = criarBanco(B.banco);
  (globalThis as Record<string, unknown>).__p8Sessao = { ...S.admin, auth: { getUser: async () => ({ data: { user: { id: DONO } } }) } };
  (globalThis as Record<string, unknown>).__p8Admin = B.admin;
  (globalThis as Record<string, unknown>).__p8Avisos = [];
}
const avisos = () => (B.banco.avisos_daniel ?? []).filter((a) => a.assunto === ASSUNTO_ALERTA_ACEITE_SEM_COPIA);
const ENTRADA = new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 10);
const entrada = { leadId: LEAD, faixa: "media_estadia", prazoTotalMeses: 2, tamanhoBlocoMeses: 2, qtdOcupantes: 1, inicioISO: ENTRADA };

/** Um clique em "Gerar contrato" como a tela (closing-flow) o faz: a conferência prévia e, se passar, o /api/contrato. */
async function clique(): Promise<string> {
  const conferido = await registrarContrato(entrada, { soConferir: true });
  if (!conferido.ok) return String(conferido.error);
  const f = (await carregarFechamento(LEAD)) as { status?: number; error?: string };
  return f.error ? `${f.status} ${f.error}` : "ok";
}

test("R1 a candidatura desfeita não repete o aviso", async () => {
  montar();
  await clique();
  assert.equal(B.banco.leads[0].status, "new");
  const segunda = await clique();
  assert.doesNotMatch(segunda, /Aceite a candidatura outra vez/, segunda);
  assert.equal(avisos().length, 1);
});

test("R2 com um contrato já gravado: três cliques, um só aviso P1", async () => {
  montar({ contratos: [{ id: "c0000000-0000-4000-8000-00000000000c", lead_id: LEAD, property_id: IMOVEL, proposta_id: null }] });
  const r = [await clique(), await clique(), await clique()];
  for (const x of r) assert.match(x, /^409 .*Aceite a candidatura outra vez/, x);
  assert.equal(B.banco.leads[0].status, "accepted", "não se desfaz: o 'aceite outra vez' não é possível");
  assert.equal(avisos().length, 1, "três cliques, um aviso");
});

test("R3 momento do aceite ilegível: duas tentativas, um aviso", async () => {
  montar();
  B.falhas.add("leads:select");
  await registrarContrato(entrada, { soConferir: true });
  await registrarContrato(entrada, { soConferir: true });
  assert.equal(avisos().length, 1);
});

const OUTRA = "55555555-0000-4000-8000-000000000005";
const avisoAntigo = (lead: string, criado: string) => ({ id: globalThis.crypto.randomUUID(), assunto: ASSUNTO_ALERTA_ACEITE_SEM_COPIA, corpo: corpoDoAlertaAceiteSemCopia(lead, undefined, "x", false), prioridade: "P1", criado_em: criado });
const CONTRATO = [{ id: "c0000000-0000-4000-8000-00000000000c", lead_id: LEAD, property_id: IMOVEL, proposta_id: null }];

test("R4 o aviso de outra candidatura não cala esta", async () => {
  montar({ contratos: CONTRATO, avisos_daniel: [avisoAntigo(OUTRA, new Date().toISOString())] });
  await clique();
  assert.equal(avisos().filter((a) => String(a.corpo).startsWith(`A candidatura ${LEAD} `)).length, 1);
});

test("R5 um aviso desta candidatura de há mais de 24 horas não cala o novo", async () => {
  montar({ contratos: CONTRATO, avisos_daniel: [avisoAntigo(LEAD, new Date(Date.now() - 25 * 3_600_000).toISOString())] });
  await clique();
  assert.equal(avisos().length, 2);
  await clique();
  assert.equal(avisos().length, 2, "o novo cala o seguinte");
});

test("R6 a leitura do filtro falha: o aviso grava-se na mesma", async () => {
  montar({ contratos: CONTRATO, avisos_daniel: [avisoAntigo(LEAD, new Date().toISOString())] });
  B.falhas.add("avisos_daniel:select");
  await clique();
  assert.equal(avisos().length, 2);
});

test("R7 depois de um 'não desfeito', o 'desfeito' grava-se (o admin sabe que já se resolveu)", async () => {
  montar({ avisos_daniel: [avisoAntigo(LEAD, new Date().toISOString())] });
  await clique();
  assert.equal(B.banco.leads[0].status, "new");
  assert.equal(avisos().length, 2);
  assert.match(String(avisos()[1].corpo), /voltou a esperar a decisão/);
});

test("R8 um aviso de OUTRO assunto que fale desta candidatura não cala o alerta", async () => {
  montar({ contratos: CONTRATO, avisos_daniel: [{ ...avisoAntigo(LEAD, new Date().toISOString()), assunto: "Outro assunto" }] });
  await clique();
  assert.equal(avisos().length, 1);
});

test("R9 a leitura do filtro rebenta (excepção): o aviso grava-se na mesma", async () => {
  montar({ contratos: CONTRATO, avisos_daniel: [avisoAntigo(LEAD, new Date().toISOString())] });
  B.antesDe("avisos_daniel", "select", () => {
    throw new Error("rebentou");
  });
  await clique();
  assert.equal(avisos().length, 2);
});

test("R10 o corpo do alerta fica em 1000 caracteres, mesmo com um erro comprido", () => {
  const c = corpoDoAlertaAceiteSemCopia(LEAD, DEPOIS_DA_MARCA, "x".repeat(3000), false);
  assert.equal(c.length, 1000);
  assert.ok(c.startsWith(`A candidatura ${LEAD} `));
});

test("R11 a candidatura que não se lê (sem linha) é momento ilegível (undefined), não ausente", async () => {
  montar({ leads: [] });
  await assert.rejects(aluguelSemProposta(B.admin, LEAD, 3000), (e: unknown) => e instanceof AceiteSemCopia && e.aceitoEm === undefined);
  montar({ leads: [{ id: LEAD, owner_id: DONO, status: "accepted", accepted_at: null }] });
  await assert.rejects(aluguelSemProposta(B.admin, LEAD, 3000), (e: unknown) => e instanceof AceiteSemCopia && e.aceitoEm === null);
});

test("R12 a leitura dos contratos falha: não se desfaz às cegas", async () => {
  montar();
  B.falhas.add("contratos:select");
  await tratarAceiteSemCopia(B.admin, LEAD, new AceiteSemCopia(DEPOIS_DA_MARCA, "x"));
  assert.equal(B.banco.leads[0].status, "accepted");
  assert.match(String(avisos()[0].corpo), /NÃO foi desfeita/);
});

test("R13 a candidatura que já não está aceite (mesmo accepted_at) não se desfaz", async () => {
  montar();
  B.banco.leads[0].status = "rejected";
  await tratarAceiteSemCopia(B.admin, LEAD, new AceiteSemCopia(DEPOIS_DA_MARCA, "x"));
  assert.equal(B.banco.leads[0].status, "rejected");
  assert.equal(B.banco.leads[0].accepted_at, DEPOIS_DA_MARCA);
});

test("R14 o desfazer que rebenta conta como não desfeito", async () => {
  montar();
  B.antesDe("leads", "update", () => {
    throw new Error("rebentou");
  });
  await tratarAceiteSemCopia(B.admin, LEAD, new AceiteSemCopia(DEPOIS_DA_MARCA, "x"));
  assert.match(String(avisos()[0].corpo), /NÃO foi desfeita/);
});
