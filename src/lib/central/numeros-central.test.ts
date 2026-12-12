/*
  Central da equipe, fatia 4b (mockup central-equipe-sequencia-completa, tela 14 "Os números da Viva", aprovado pelo
  Daniel em 12/12/2026): "Só números reais: sem contas de teste e sem a actividade da equipe, como nos relatórios."
   - o funil da semana tira as contas de teste E as da equipe (cerca 3): contas criadas, pedidos, anúncios,
     solicitações, verificações e os eventos de quem é da equipe ficam fora, como no Início da Central;
   - a tela diz a frase do mockup; a linha do que ficou fora diz que a equipe também fica fora.
  Roda: node --test src/lib/central/numeros-central.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { TEXTO_NUMEROS_CONTEXTO, TEXTO_NUMEROS_FORA } from "./numeros-central.ts";
import { eventoConta } from "../eventos/trafego.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(p, import.meta.url), "utf8"));

test("as frases", () => {
  assert.equal(TEXTO_NUMEROS_CONTEXTO, "Só números reais: sem contas de teste e sem a actividade da equipe, como nos relatórios.");
  assert.equal(TEXTO_NUMEROS_FORA, "(suíte automática, contas de teste e da equipe)");
});

test("o funil da semana tira as contas de teste e as da equipe", () => {
  const f = ler("../data/funil.ts");
  const corpo = f.slice(f.indexOf("export async function funilDaSemana"));
  assert.match(corpo, /const fora = await contasForaDoNumero\(admin, teste\);/);
  assert.match(corpo, /const ehTeste = \(id: string \| null \| undefined\) => !!id && fora\.has\(id\);/);
  assert.match(corpo, /const eventos = linhasEv\.filter\(\(e\) => eventoConta\(e, fora\)\);/);
  assert.match(corpo, /!eventoConta\(e, fora\)\)\.length;/);
  assert.doesNotMatch(corpo, /eventoConta\(e, teste\)|teste\.has\(/, "nenhuma leitura só com as de teste");
  assert.match(f, /import \{ contasForaDoNumero \} from "@\/lib\/central\/inicio-servidor";/);
});

test("o evento de quem é da equipe não conta", () => {
  const fora = new Set(["equipe-1", "teste-1"]);
  assert.equal(eventoConta({ trafego: "real", usuario_id: "equipe-1" }, fora), false);
  assert.equal(eventoConta({ trafego: "real", usuario_id: "morador-1" }, fora), true);
});

test("a tela diz a frase e a linha do que ficou fora", () => {
  const p = ler("../../app/(dashboard)/admin/funil/page.tsx");
  assert.match(p, /data-testid="numeros-contexto"[^>]*>\s*\{TEXTO_NUMEROS_CONTEXTO\}/);
  assert.match(p, /\{foraRotulo\} \{TEXTO_NUMEROS_FORA\}\./);
});
