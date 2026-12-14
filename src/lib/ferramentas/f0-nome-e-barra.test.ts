/*
  Decisões do Gerente sobre a ronda F0 da Pista 4 (14/12):
   1. A barra de baixo nas ferramentas é a barra normal da app (a linha do CK-24): nenhuma página de ferramenta é rota
      de fluxo que a esconde.
   2. O nome de cada ferramenta é um só em todo o lado, igual ao do cartão, palavra por palavra: o separador do
      navegador (metadata) e o título da tela leem o nome da mesma fonte (config/ferramentas-dono.ts) — nenhum nome
      escrito à mão na página.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { FERRAMENTAS_DONO, nomeDaFerramenta } from "../../config/ferramentas-dono.ts";
import { isFlowRoute } from "../nav-mobile.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const IMPORTAR = "/dashboard/ferramentas/importar-calendario";
const HREFS = [...FERRAMENTAS_DONO.map((f) => f.href), IMPORTAR];
const pagina = (href: string) => `src/app/(dashboard)${href}/page.tsx`;

test("N1 nomeDaFerramenta é o rótulo do cartão, à letra; ferramenta desconhecida lança", () => {
  for (const f of FERRAMENTAS_DONO) assert.equal(nomeDaFerramenta(f.href), f.rotulo);
  assert.equal(nomeDaFerramenta("/dashboard/comparar-casas"), "Comparar as minhas casas");
  assert.equal(nomeDaFerramenta(IMPORTAR), "Importar calendário");
  assert.throws(() => nomeDaFerramenta("/dashboard/nao-existe"));
});

test("N2 cada página de ferramenta: o separador e o título vêm de nomeDaFerramenta, sem nome escrito à mão", () => {
  for (const href of HREFS) {
    const p = pagina(href);
    assert.ok(existsSync(p), p);
    const s = fonteSemComentarios(readFileSync(p, "utf8"));
    assert.match(s, new RegExp(`nomeDaFerramenta\\("${href.replace(/\//g, "\\/")}"\\)`), `${p}: lê o nome da fonte`);
    if (/export const metadata/.test(s)) assert.match(s, /export const metadata: Metadata = \{\s*title: nomeDaFerramenta\(/, `${p}: o separador`);
    assert.doesNotMatch(s, /<PageTitle\s+title="/, `${p}: o título da tela não é texto à mão`);
  }
  // Os títulos de reserva da Análise da carteira (o cliente) também.
  const c = fonteSemComentarios(readFileSync("src/app/(dashboard)/dashboard/carteira/carteira-client.tsx", "utf8"));
  assert.doesNotMatch(c, /title="Análise da carteira"/);
});

test("N3 a barra de baixo: nenhuma ferramenta é rota de fluxo (a barra normal da app aparece em todas)", () => {
  for (const href of HREFS) assert.equal(isFlowRoute(href), false, href);
  assert.equal(isFlowRoute("/dashboard/ferramentas/fechamento"), false);
});
