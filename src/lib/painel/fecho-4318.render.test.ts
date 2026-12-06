/*
  Fecho da Pista 3 (PR 4318, E1166) — a trava C1–C4 é estática (procura o texto "<ConviteFotoPerfil" no ramo do dono):
  um convite que está no ficheiro mas nunca chega ao ecrã passava-a (K8 `{false && <ConviteFotoPerfil …/>}`, K9 uma
  condição que nunca vale, K10 um `return` antes do fragmento). Este teste CHAMA a VisaoGeral real no modo dono, fora
  da demonstração, com os imports trocados por dublês (fecho-4318-harness/loader.mjs), e exige no que ela devolve:
   • o InicioDono e, depois dele, o ConviteFotoPerfil — o MESMO componente importado (um só).
  (O `!demo` do ramo continua preso pela C2 estática.)
  Roda: node --test src/lib/painel/fecho-4318.render.test.ts
*/
import assert from "node:assert/strict";
import { register } from "node:module";
import { test } from "node:test";
import type { ReactElement, ReactNode } from "react";

register("./fecho-4318-harness/loader.mjs", import.meta.url);
const { VisaoGeral } = await import("../../app/(dashboard)/dashboard/visao-geral-client.tsx");
const G = globalThis as { __E1166?: { demo?: boolean; mode?: string }; __E1166_COMP?: Record<string, { marcador?: string }> };

/** Os tipos dos elementos devolvidos, em ordem (desce por fragmentos e filhos; não chama componentes). */
function marcadores(no: ReactNode): string[] {
  if (no == null || typeof no === "boolean" || typeof no === "string" || typeof no === "number") return [];
  if (Array.isArray(no)) return no.flatMap(marcadores);
  const el = no as ReactElement<{ children?: ReactNode }>;
  const tipo = el.type as { marcador?: string } | string | symbol;
  const proprio = typeof tipo === "function" || (typeof tipo === "object" && tipo) ? [(tipo as { marcador?: string }).marcador ?? "?"] : [];
  return [...proprio, ...marcadores(el.props?.children)];
}

const PROPS = { imoveisDono: [], inicioDono: { alerta: null, bloco: {} as never, hoje: [] } };

test("K8–K10: no modo dono, fora da demonstração, a VisaoGeral devolve o InicioDono e depois o ConviteFotoPerfil (um só)", () => {
  G.__E1166 = { demo: false, mode: "owner" };
  const m = marcadores(VisaoGeral(PROPS as never) as ReactNode);
  assert.ok(m.includes("InicioDono"), `InicioDono no que é devolvido: ${m.join(",")}`);
  assert.equal(m.filter((x) => x === "ConviteFotoPerfil").length, 1, `um convite: ${m.join(",")}`);
  assert.ok(m.indexOf("ConviteFotoPerfil") > m.indexOf("InicioDono"), "o convite depois do InicioDono");
});

test("o convite devolvido é o componente importado de @/components/account/convite-foto-perfil (não uma cópia)", () => {
  G.__E1166 = { demo: false, mode: "owner" };
  const devolvido = (VisaoGeral(PROPS as never) as ReactElement<{ children: ReactElement[] }>).props.children;
  const tipos = (Array.isArray(devolvido) ? devolvido : [devolvido]).map((e) => e.type);
  assert.ok(tipos.includes(G.__E1166_COMP!.ConviteFotoPerfil as never));
});
