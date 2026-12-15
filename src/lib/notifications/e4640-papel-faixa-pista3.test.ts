/*
  Pista 3 — mordida do #4640 (E1467, cura da ronda de produção: a faixa crítica só no modo certo). Os mutantes vivos:
   P3-F1 só os avisos de contrato (assinar, aditivo) levam o papel; outro crítico com o mesmo ref_id não é escondido;
   P3-F2 o aviso de aditivo (estadia_aditivo_proposto) também leva o papel;
   P3-F3 a leitura real: o papel vem do contrato em que a pessoa é parte; contrato lido em que não é parte (a equipa,
         que a RLS deixa ler) não leva papel — o aviso não some em modo nenhum;
   P3-F4 o "foto indisponível" com o desenho fica sobre fundo branco (o bloco cinzento cru era o defeito).
  Roda: node --test src/lib/notifications/e4640-papel-faixa-pista3.test.ts
*/
import { register } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { criarBanco } from "../testes/banco-falso.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

register("../painel/e1425-harness/loader.mjs", import.meta.url);
const { comPapelDoContrato, criticosDoModo } = await import("./sino.ts");
const { situacaoDosContratos } = await import("./situacao-contratos.ts");

const EU = "a0000000-0000-4000-8000-000000000001";
const OUTRO = "a0000000-0000-4000-8000-000000000002";
const C1 = "c0000000-0000-4000-8000-000000000001";
const C2 = "c0000000-0000-4000-8000-000000000002";
const aviso = (id: string, evento: string, ref: string) => ({ id, evento, titulo: "t", corpo: null, url: "/dashboard/contratos", prioridade: "critico", criado_em: "2026-12-12T10:00:00Z", lido_em: null, resolvido_em: null, ref_id: ref }) as never;
const situacao = (m: [string, "inquilino" | "proprietario"][]) => ({ assinarPendente: new Set<string>(), aditivoAberto: new Set<string>(), papelNoContrato: new Map(m) });

test("P3-F1 só os avisos de contrato levam o papel; outro crítico com o mesmo ref_id vale nos dois modos", () => {
  const r = comPapelDoContrato([aviso("x", "visita_pedida", C1)], situacao([[C1, "proprietario"]]) as never) as { papel?: string }[];
  assert.equal(r[0].papel, undefined);
  assert.equal(criticosDoModo(r as never, "tenant").length, 1);
});

test("P3-F2 o aviso de aditivo também leva o papel (e some no outro modo)", () => {
  const r = comPapelDoContrato([aviso("x", "estadia_aditivo_proposto", C1)], situacao([[C1, "proprietario"]]) as never);
  assert.equal((r[0] as { papel?: string }).papel, "proprietario");
  assert.equal(criticosDoModo(r, "tenant").length, 0);
  assert.equal(criticosDoModo(r, "owner").length, 1);
});

test("P3-F3 a leitura real dá o papel só nos contratos em que a pessoa é parte", async () => {
  const b = criarBanco({
    contratos: [
      { id: C1, status: "ativo", tenant_id: EU, assinado_inquilino_em: null, assinado_proprietario_em: null, properties: { owner_id: OUTRO } },
      { id: C2, status: "ativo", tenant_id: OUTRO, assinado_inquilino_em: null, assinado_proprietario_em: null, properties: { owner_id: "f0000000-0000-4000-8000-000000000009" } },
    ],
    contrato_aditivos: [],
  });
  (globalThis as Record<string, unknown>).__e1425Sessao = b.admin;
  const s = await situacaoDosContratos(EU, [C1, C2]);
  assert.ok(s?.papelNoContrato, "a situação traz o papel");
  assert.equal(s!.papelNoContrato!.get(C1), "inquilino");
  assert.equal(s!.papelNoContrato!.has(C2), false, "não é parte: sem papel");
});

test("P3-F4 o substituto desenhado fica sobre fundo branco", () => {
  const fonte = fonteSemComentarios(readFileSync(new URL("../../components/brand-image.tsx", import.meta.url), "utf8"));
  assert.match(fonte, /cn\("absolute inset-0 flex flex-col items-center justify-center gap-1 text-muted", substituto && "bg-white"\)/);
});
