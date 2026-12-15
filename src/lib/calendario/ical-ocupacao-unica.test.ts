/* Roda: node --test src/lib/calendario/ical-ocupacao-unica.test.ts
   iCal para as outras plataformas (Airbnb, Booking, Vrbo; decisão do Daniel de 11/12, cerca do coordenador): a EXPORTAÇÃO
   lê a ocupação pela função ÚNICA do E1298 (lerOcupacao), nunca por uma leitura paralela. Antes, a rota do .ics lia a
   tabela antiga `contracts` (status 'active'), que já não recebe contratos: as estadias da Viva (`contratos`, status
   'ativo', período) não saíam no .ics e o Airbnb/Vrbo podiam vender as mesmas noites. O bloqueio IMPORTADO continua fora
   da exportação (o calendário de outro site não volta para ele). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { lerOcupacao } from "../data/ocupacao.ts";
import { gerarIcs, ocupacoesParaIcs } from "./ical.ts";

const ID = "11111111-2222-4333-8444-555555555555";
const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(`../../${p}`, import.meta.url), "utf8"));

/** O cliente falso da leitura: bloqueios (manual e importado) e um contrato ativo com o período do banco. */
function clientes() {
  const blocos = {
    from: (t: string) => {
      assert.equal(t, "property_blocks");
      const q = {
        select: () => q,
        in: () => q,
        gte: () => q,
        order: async () => ({
          data: [
            { property_id: ID, inicio: "2027-02-01", fim: "2027-02-03", origem: "manual" },
            { property_id: ID, inicio: "2027-03-01", fim: "2027-03-05", origem: "importado" },
          ],
          error: null,
        }),
      };
      return q;
    },
  };
  const contratos = {
    from: (t: string) => {
      assert.equal(t, "contratos");
      const q = { select: () => q, in: () => q, eq: () => q, not: async () => ({ data: [{ property_id: ID, periodo: "[2027-01-10,2027-01-20)" }], error: null }) };
      return q;
    },
  };
  return { blocos, contratos };
}

test("lerOcupacao({ semImportados }): tira só o bloqueio importado; o manual e o contrato ficam", async () => {
  const todos = await lerOcupacao([ID], clientes());
  assert.equal(todos.get(ID)?.length, 3, "sem a opção, a leitura de sempre (o importado ocupa na busca e no calendário)");
  const m = await lerOcupacao([ID], clientes(), { semImportados: true });
  assert.deepEqual(m.get(ID), [
    { inicio: "2027-02-01", fim: "2027-02-03", tipo: "bloqueado" },
    { inicio: "2027-01-10", fim: "2027-01-19", tipo: "ocupado" },
  ]);
});

test("o .ics sai da leitura única: contrato de 10 a 20/01 (saída) e bloqueio manual de 1 a 3/02; o importado não", async () => {
  const faixas = (await lerOcupacao([ID], clientes(), { semImportados: true })).get(ID) ?? [];
  assert.deepEqual(ocupacoesParaIcs(faixas), [
    { inicio: "2027-01-10", fim: "2027-01-20" },
    { inicio: "2027-02-01", fim: "2027-02-04" },
  ]);
  const ics = gerarIcs(ID, ocupacoesParaIcs(faixas), new Date("2026-12-14T12:00:00Z"));
  assert.match(ics, /DTSTART;VALUE=DATE:20270110\r\nDTEND;VALUE=DATE:20270120\r\n/, "a noite de 19/01 ocupada; 20/01 (saída) livre");
  assert.match(ics, /DTSTART;VALUE=DATE:20270201\r\nDTEND;VALUE=DATE:20270204\r\n/, "o último dia bloqueado (03/02) ocupado");
  assert.doesNotMatch(ics, /202703/, "o importado não volta para fora");
  assert.equal((ics.match(/BEGIN:VEVENT/g) ?? []).length, 2);
  assert.doesNotMatch(ics, /SUMMARY:(?!Ocupado\r\n)/, "só 'Ocupado': nunca dado de quem mora");
});

test("rota do .ics: depois do token, a ocupação vem de lerOcupacao sem importados; leitura falhada → 503, nunca .ics parcial", () => {
  const r = ler("app/api/calendario/[id]/[token]/route.ts");
  const valida = r.indexOf("tokenCalendarioValido(id, limpo, segredoCalendario(), versao)");
  const leitura = r.indexOf("await lerOcupacao([id], { blocos: admin, contratos: admin }, { semImportados: true })");
  assert.ok(valida > 0 && leitura > valida, "token → leitura única");
  assert.doesNotMatch(r, /\.from\(/, "nenhuma leitura paralela na rota (contracts, contratos ou property_blocks)");
  assert.match(r, /catch \{\s*return new NextResponse\("Serviço indisponível\.", \{ status: 503 \}\);\s*\}/);
  assert.match(r, /gerarIcs\(id, ocupacoesParaIcs\(ocupacao\.get\(id\) \?\? \[\]\), new Date\(\)\)/);
});

test("a tabela antiga `contracts` não é lida em lado nenhum do produto (a fonte é `contratos`)", () => {
  let saida = "";
  try {
    saida = execFileSync("git", ["grep", "-n", '.from("contracts")', "--", "src"], { encoding: "utf8", cwd: new URL("../../../", import.meta.url) });
  } catch (e) {
    if ((e as { status?: number }).status !== 1) throw e; // 1 = nenhum achado
  }
  const achados = saida.split("\n").filter((l) => l && !/\.test\.tsx?:/.test(l));
  assert.deepEqual(achados, []);
});
