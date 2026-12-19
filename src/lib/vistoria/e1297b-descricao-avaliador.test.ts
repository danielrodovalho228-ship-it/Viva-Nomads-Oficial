/*
  E1297 (b) — o perfil público do avaliador (ex.: /avaliadores/UDI-003) partilhava com a descrição GENÉRICA da home (o
  generateMetadata dava só o título). Passa a ter descrição própria, no texto do coordenador:
    "Avaliador credenciado nº UDI-003 da Viva Nomads em Uberlândia. Avalia imóveis mobiliados pelo checklist da Viva; o
     perfil mostra as avaliações feitas e a nota de conduta."
  Condições (leitura do Gerente, 03/12): o checklist é sempre verdade e fica; só "o perfil mostra…" segue a página —
  "Novo na Viva": essa parte sai inteira; nota nula: sai só a nota. O piloto nunca se diz "credenciado" (E1075) e o
  nome da pessoa não entra.
  Roda: node --test src/lib/vistoria/e1297b-descricao-avaliador.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { descricaoDoAvaliador } from "./descricao-avaliador.ts";

const pagina = readFileSync(new URL("../../app/(public)/avaliadores/[numero]/page.tsx", import.meta.url), "utf8");
const base = { numero: "UDI-003", cidade: "Uberlandia", credenciado: true };
// ASSERÇÃO ALTERADA (§83): a descrição recebe também as notas (notasConduta); a nota só entra com 5 ou mais notas.

test("texto do coordenador, com avaliações e nota na página", () => {
  assert.equal(
    descricaoDoAvaliador({ ...base, avaliacoesFeitas: 5, notasConduta: 5, notaConduta: 4.8 }),
    "Avaliador credenciado nº UDI-003 da Viva Nomads em Uberlândia. Avalia imóveis mobiliados pelo checklist da Viva; o perfil mostra as avaliações feitas e a nota de conduta.",
  );
});

test("sem nota de conduta (a página não mostra nota): a nota sai da frase", () => {
  assert.equal(
    descricaoDoAvaliador({ ...base, avaliacoesFeitas: 4, notasConduta: 0, notaConduta: null }),
    "Avaliador credenciado nº UDI-003 da Viva Nomads em Uberlândia. Avalia imóveis mobiliados pelo checklist da Viva; o perfil mostra as avaliações feitas.",
  );
});

test("'Novo na Viva' (a página não mostra avaliações nem nota): fica o checklist, sai só 'o perfil mostra…'", () => {
  assert.equal(
    descricaoDoAvaliador({ ...base, avaliacoesFeitas: 0, notasConduta: 0, notaConduta: null }),
    "Avaliador credenciado nº UDI-003 da Viva Nomads em Uberlândia. Avalia imóveis mobiliados pelo checklist da Viva.",
  );
});

test("perfil do piloto: 'Avaliador nº', nunca 'credenciado'", () => {
  const d = descricaoDoAvaliador({ ...base, credenciado: false, avaliacoesFeitas: 2, notasConduta: 1, notaConduta: 5 });
  assert.match(d, /^Avaliador nº UDI-003 da Viva Nomads em Uberlândia\. Avalia/);
  assert.doesNotMatch(d, /credenciado/);
});

test("sem cidade: a frase não deixa 'em' solto", () => {
  assert.equal(descricaoDoAvaliador({ ...base, cidade: "", avaliacoesFeitas: 0, notasConduta: 0, notaConduta: null }), "Avaliador credenciado nº UDI-003 da Viva Nomads. Avalia imóveis mobiliados pelo checklist da Viva.");
});

test("a página passa os números que ela própria mostra, e o nome não entra na prévia", () => {
  const meta = pagina.slice(pagina.indexOf("export async function generateMetadata"), pagina.indexOf("export default async function"));
  // ASSERÇÃO ALTERADA (§83): a página passa também as notas que ela conta (notas_conduta).
  assert.match(meta, /descricaoDoAvaliador\(\{ numero: n, cidade: quem\.cidade, credenciado: !!credenciado, avaliacoesFeitas: quem\.avaliacoes_feitas, notasConduta: Number\(quem\.notas_conduta\) \|\| 0, notaConduta: quem\.nota_conduta == null \? null : Number\(quem\.nota_conduta\) \}\)/);
  assert.doesNotMatch(meta, /nome_curto|nome_publico/);
  assert.match(meta, /return \{ title: titulo, description,/);
  const desc = readFileSync(new URL("./descricao-avaliador.ts", import.meta.url), "utf8");
  assert.match(desc, /novoNaViva\(/, "a mesma regra do 'Novo na Viva' da página");
});
