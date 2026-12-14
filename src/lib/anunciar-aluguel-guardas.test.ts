/*
  /anunciar (301 para /para-proprietarios) à luz da regra decidida (Gerente, 13/12/2026): o aluguel não é serviço e não
  tem nota fiscal; o documento de cada pagamento ao proprietário é o recibo de aluguel. O serviço da Viva é o anúncio e a
  organização da estadia, cobrado pela taxa de serviço; o aluguel é do proprietário.
  Na página havia dois desvios:
   1. o JSON-LD (schema.org Service) dava como tipo do serviço "Locação de imóveis mobiliados", ou seja, o aluguel
      apresentado como serviço da Viva;
   2. o cartão do contrato prometia "recibos automáticos" sem dizer de quê. O documento de cada pagamento é o recibo de
      aluguel, e o servidor emite-o para todo o pagamento do valor mensal confirmado pelo inquilino (fiscal/emitir.ts).
  "Aluguel" continua certo onde nomeia o aluguel: a regra da caução ("50% do aluguel da estadia", caucao-regra.ts).
  Roda: node --test src/lib/anunciar-aluguel-guardas.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "./fonte-sem-comentarios.ts";
import { servicoProprietarios } from "./seo/estruturados.ts";
import { REGRA_CAUCAO_BASE } from "./caucao-regra.ts";

const ler = (rel: string) => fonteSemComentarios(readFileSync(new URL(rel, import.meta.url), "utf8"));
const pagina = ler("../app/(public)/para-proprietarios/page.tsx");
const cartoes = ler("../components/institucional/cartoes-valor-proprietarios.tsx");
const emitir = ler("./fiscal/emitir.ts");

test("1. o JSON-LD da página não apresenta o aluguel (locação) como serviço da Viva", () => {
  const s = servicoProprietarios("https://exemplo.test", [{ name: "Uberlândia", state: "MG" }]);
  const texto = `${s.name} | ${s.serviceType} | ${s.description}`;
  assert.doesNotMatch(texto, /loca[çc][ãa]o|alug|nota fiscal/i, texto);
  assert.match(s.serviceType, /^Anúncio de imóveis mobiliados/);
});

test("2. o cartão do contrato nomeia o recibo de aluguel de cada pagamento", () => {
  const m = cartoes.match(/id: "contrato",[^}]*titulo: "([^"]+)",\s*texto: "([^"]+)"/);
  assert.ok(m, "o cartão do contrato existe");
  const [, titulo, texto] = m;
  assert.doesNotMatch(`${titulo} ${texto}`, /recibos automáticos|nota fiscal/i);
  assert.equal(titulo, "Contrato digital e recibo de aluguel");
  assert.match(texto, /cada pagamento confirmado gera o recibo de aluguel/);
});

test("3. a promessa do cartão bate com o servidor: todo pagamento do valor mensal confirmado gera recibo_aluguel", () => {
  // Sem distinção de CPF/CNPJ na emissão: caução = comprovante, o resto = recibo de aluguel.
  assert.match(emitir, /pg\.tipo === "caucao" \? "comprovante_caucao" : "recibo_aluguel"/);
});

test("4. na página, nada de nota fiscal nem de aluguel como serviço; 'aluguel' só pela regra da caução", () => {
  for (const [nome, fonte] of [["page.tsx", pagina], ["cartoes-valor-proprietarios.tsx", cartoes]] as const) {
    assert.doesNotMatch(fonte, /nota fiscal|NFS-?e/i, nome);
    assert.doesNotMatch(fonte, /servi[çc]o (de|da) (aluguel|loca[çc][ãa]o)|(aluguel|loca[çc][ãa]o) como servi/i, nome);
  }
  assert.equal(REGRA_CAUCAO_BASE, "50% do aluguel da estadia");
});
