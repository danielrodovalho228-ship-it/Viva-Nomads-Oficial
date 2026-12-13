/*
  Pista 3, mordida do #4611 (E1467, fatia 2). Os testes do PR (quase todos de fonte) deixavam vivos: o leitor dos
  números (rascunho com números, imóvel sem interessados a "—" em vez de 0, leitura de contratos que falha a 0 falso,
  nível que rebenta derrubando a lista ou inventando um nível); a linha do nível sem itens listados; o risco amarelo;
  e no ecrã: números só no publicado, a linha do nível leva à página do nível, "Neste anúncio" só fora do rascunho,
  a linha do risco só quando há risco e o tom do vermelho.
  Corre o leitor REAL pelo harness ./e4611-harness/loader.mjs (cliente de serviço = banco falso; nível = função do teste).
*/
import { register } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { criarBanco } from "../testes/banco-falso.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { linhaDoNivel, linhaDoRisco } from "./imoveis-e-interessados.ts";

register("./e4611-harness/loader.mjs", import.meta.url);
const { cartoesDosMeusImoveis } = await import("../data/meus-imoveis-numeros.ts");

const DONO = "d0000000-0000-4000-8000-000000000001";
const A = "a0000000-0000-4000-8000-00000000000a";
const B2 = "b0000000-0000-4000-8000-00000000000b";
const R = "c0000000-0000-4000-8000-00000000000c";
const g = globalThis as Record<string, unknown>;
const nivelOk = (id: string) => ({ nivel: "essencial", proximo: "conforto", falta: [{ itens: [{ rotulo: `item-${id.slice(0, 1)}` }] }] });

function montar() {
  const b = criarBanco({
    leads: [
      { id: "l1", owner_id: DONO, property_id: A, status: "new" },
      { id: "l2", owner_id: DONO, property_id: R, status: "new" },
    ],
    contratos: [{ id: "k1", property_id: A, status: "ativo" }],
    favorites: [{ id: "f1", property_id: A }, { id: "f2", property_id: B2 }],
  });
  g.__e4611 = { admin: b.admin, nivel: nivelOk };
  return b;
}
const IMOVEIS = [{ id: A, status: "active" }, { id: B2, status: "paused" }, { id: R, status: "draft" }];

test("P3-N1 o rascunho não tem cartão de números; o imóvel sem interessados mostra 0, não '—'", async () => {
  montar();
  const c = await cartoesDosMeusImoveis(DONO, IMOVEIS);
  assert.deepEqual(Object.keys(c).sort(), [A, B2].sort());
  assert.deepEqual(c[A].numeros, { interessados: 1, estadias: 1, favoritos: 1 });
  assert.deepEqual(c[B2].numeros, { interessados: 0, estadias: 0, favoritos: 1 });
  assert.deepEqual(c[A].nivel, { atual: "essencial", proximo: "conforto", falta: ["item-a"] });
});

test("P3-N2 a leitura dos contratos falha: estadias '—' (null), os outros números ficam", async () => {
  const b = montar();
  b.falhas.add("contratos:select");
  const c = await cartoesDosMeusImoveis(DONO, IMOVEIS);
  assert.equal(c[A].numeros.estadias, null);
  assert.equal(c[A].numeros.interessados, 1);
});

test("P3-N3 o nível que rebenta fica sem linha (null) e não leva os outros imóveis", async () => {
  montar();
  g.__e4611 = { ...(g.__e4611 as object), nivel: (id: string) => { if (id === A) throw new Error("rebentou"); return nivelOk(id); } };
  const c = await cartoesDosMeusImoveis(DONO, IMOVEIS);
  assert.equal(c[A].nivel, null);
  assert.ok(c[B2].nivel);
});

test("P3-P1 a linha do nível sem itens listados manda ver a página do nível; o risco amarelo tem linha", () => {
  assert.equal(linhaDoNivel({ nivel: "essencial", proximo: "conforto", falta: [] }), "Para chegar ao Conforto, veja o que falta na página do nível.");
  assert.equal(linhaDoRisco("yellow"), "Atenção: há pontos do perfil a confirmar.");
});

const f = (p: string) => fonteSemComentarios(readFileSync(p, "utf8"));

test("P3-T1 no ecrã: números só no publicado, o nível leva à sua página, 'Neste anúncio' fora do rascunho, risco só com risco", () => {
  const c = f("src/app/(dashboard)/dashboard/imoveis/imoveis-client.tsx");
  assert.match(c, /\{!demoItem && imovelPublicado\(p\) && \(\s*<dl[^>]*data-testid="meu-anuncio-numeros"/);
  assert.match(c, /data-testid="meu-anuncio-nivel">[\s\S]{0,120}<Link href=\{`\/dashboard\/imoveis\/\$\{p\.id\}\/nivel`\}/);
  const e = f("src/app/(dashboard)/dashboard/imoveis/[id]/editar/page.tsx");
  assert.match(e, /\{!demo && property\.status !== "draft" && \(\s*<nav aria-label="Neste anúncio"/);
  const l = f("src/app/(dashboard)/dashboard/leads/leads-client.tsx");
  assert.match(l, /\{linhaDoRisco\(l\.light\) && \(\s*<p[^>]*data-testid="candidato-risco"/);
  assert.ok(l.includes('const tomDoRisco = (light: Light) => (light === "red" ? "text-red-700" : "text-amber-800");'));
});
