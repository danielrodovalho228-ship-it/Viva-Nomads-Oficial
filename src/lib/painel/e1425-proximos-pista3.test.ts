import { test } from "node:test";
import assert from "node:assert/strict";
import { proximos30Dias, RENOVACAO_A_ESPERA, SEM_RENOVACAO, type ContratoProximos, type EntradaProximos } from "./proximos-30-dias.ts";

/* E1425 fatia 2 (cabeça 1348f80f) — mordida da Pista 3: a renovação "à espera" e as avaliações fora da janela. */
const HOJE = "2027-01-10";
const entrada = (e: Partial<EntradaProximos> = {}): EntradaProximos => ({ imoveis: [{ id: "p1", titulo: "Casa Azul" }], contratos: [], visitas: [], avaliacoes: [], ...e });
const contrato = (pendente: { inicio: string | null; fim: string | null }): ContratoProximos => ({
  id: "c1",
  propertyId: "p1",
  status: "ativo",
  assinadoPelasDuas: true,
  blocos: [
    { inicio: "2026-12-01", fim: "2027-01-20", status: "ativo" },
    { ...pendente, status: "pendente_aceite" },
  ],
});
const grupos = (e: EntradaProximos) => {
  const r = proximos30Dias(e, HOJE);
  assert.equal(r.estado, "pronto");
  return (r as Extract<typeof r, { estado: "pronto" }>).grupos;
};

test("P3-R1 — só um bloco à espera que começa na saída (ou depois) é a renovação à espera", () => {
  assert.equal(grupos(entrada({ contratos: [contrato({ inicio: "2027-01-21", fim: "2027-02-20" })] })).a_terminar[0].detalhe, RENOVACAO_A_ESPERA);
  assert.equal(grupos(entrada({ contratos: [contrato({ inicio: null, fim: null })] })).a_terminar[0].detalhe, SEM_RENOVACAO, "bloco à espera sem data");
  assert.equal(grupos(entrada({ contratos: [contrato({ inicio: "2026-12-15", fim: "2027-01-05" })] })).a_terminar[0].detalhe, SEM_RENOVACAO, "bloco à espera antes da saída");
});

test("P3-R2 — visita de avaliação confirmada fora da janela (antes ou depois) não entra", () => {
  const g = grupos(
    entrada({
      avaliacoes: [
        { id: "a1", property_id: "p1", status: "agendado", agendado_para: "2027-01-09T13:00:00Z" },
        { id: "a2", property_id: "p1", status: "agendado", agendado_para: "2027-02-09T13:00:00Z" },
        { id: "a3", property_id: "p1", status: "agendado", agendado_para: "2027-02-08T13:00:00Z" },
      ],
    }),
  );
  assert.deepEqual(g.visitas.map((l) => l.dia), ["2027-02-08"]);
});
