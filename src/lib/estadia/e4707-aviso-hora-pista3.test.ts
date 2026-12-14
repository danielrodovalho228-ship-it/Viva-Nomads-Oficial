/*
  Pista 3, mordida do #4707 (E1240 fatia 2 e o aviso da entrada do E1230), 13/12/2026. Os casos que faltavam:
   - a hora do anúncio (properties.checkin_after) é texto LIVRE, sem CHECK no banco (0018): o aviso só aceita HH:MM
     inteiro, com espaços à volta tolerados, e o leitor do aviso aplica a mesma regra à hora lida;
   - a página da estadia passa ao aviso os dados reais do contrato (a hora do contrato, o estado, os blocos, o imóvel e
     o agora), não valores fixos.
  Roda: node --test src/lib/estadia/e4707-aviso-hora-pista3.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { deveAvisarHoraDeEntrada } from "./aviso-hora-entrada.ts";
import { avisoDaHoraDeEntrada } from "../data/aviso-hora-entrada.ts";

const ler = (rel: string) => fonteSemComentarios(readFileSync(new URL(rel, import.meta.url), "utf8"));
const BASE = { papel: "proprietario" as const, status: "ativo", horaDoContrato: null, horaDoAnuncio: "14:00", entradaBloqueada: false };

test("P3-V1: a hora do anúncio tem de ser HH:MM inteira (texto livre no banco); pedaços de hora não contam", () => {
  assert.equal(deveAvisarHoraDeEntrada({ ...BASE, horaDoAnuncio: "das 14:00 às 15:00" }), false);
  assert.equal(deveAvisarHoraDeEntrada({ ...BASE, horaDoAnuncio: "114:00" }), false);
});

test("P3-V3: espaços à volta da hora do anúncio não apagam o aviso", () => {
  assert.equal(deveAvisarHoraDeEntrada({ ...BASE, horaDoAnuncio: " 14:00 " }), true);
});

function falso(linha: Record<string, unknown>) {
  return { from: () => { const q = { select: () => q, eq: () => q, maybeSingle: async () => ({ data: linha, error: null }) }; return q; } };
}

test("P3-D5: o leitor do aviso aplica a regra à hora lida: hora do anúncio fora do formato, nenhum aviso", async () => {
  const p = { contratoId: "c1", propertyId: "p1", papel: "proprietario" as const, status: "ativo", horaDoContrato: null, blocos: [{ inicio: "2027-03-01", fim: "2027-05-31" }], agora: new Date("2027-02-01T12:00:00Z") };
  assert.equal(await avisoDaHoraDeEntrada(falso({ checkin_after: "9h" }), p), null);
  assert.ok(await avisoDaHoraDeEntrada(falso({ checkin_after: "14:00" }), p), "o controlo: com HH:MM o aviso sai");
});

test("P3-G1..G5: a página passa ao aviso os dados reais do contrato", () => {
  const pagina = ler("../../app/(dashboard)/dashboard/estadia/[contratoId]/page.tsx");
  assert.match(
    pagina,
    /avisoDaHoraDeEntrada\(admin, \{ contratoId: e\.id, propertyId: e\.imovel\.id, papel: e\.papel, status: e\.status, horaDoContrato: e\.periodo\.checkinAfter \?\? null, blocos: e\.blocos, agora: new Date\(\) \}\)/,
  );
});
