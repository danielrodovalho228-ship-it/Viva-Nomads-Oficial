/*
  Ronda de prova das 12h (produção, 12/12): na conversa das Mensagens, o cartão "Estadia" mostrava a miniatura cinzenta e
  vazia, enquanto as outras fotos da lista carregavam. Causa raiz: `enriquecer` (src/lib/data/messages.ts) tomava como capa
  a 1ª linha de `property_photos` sem conferir se era endereço de imagem — o "nome" de uma foto de teste
  ("Foto QA Premium 1 - Sala") virava <img src> relativo, quebrado: a caixa cinza do E405. O Início e o admin já filtram
  com a regra do E405 (`capasPorImovel` / `ehUrlDeImagem`); as Mensagens passam a usar a mesma função.
  Roda: node --test --experimental-strip-types src/lib/mensagens/miniatura-estadia.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { capasPorImovel } from "../admin/capas-admin.ts";

const msgs = readFileSync(new URL("../data/messages.ts", import.meta.url), "utf8");
const enriquecer = msgs.slice(msgs.indexOf("async function enriquecer("), msgs.indexOf("E200: os contratos em que a pessoa"));
const U = (n: string) => `https://x.supabase.co/storage/v1/object/public/property-photos/dono/${n}.webp`;

test("ME-1: a capa da conversa sai da regra única do E405 (capasPorImovel), não da 1ª linha crua", () => {
  assert.ok(enriquecer.length > 0, "enriquecer existe em messages.ts");
  assert.match(msgs, /import \{ capasPorImovel \} from "@\/lib\/admin\/capas-admin";/);
  assert.match(enriquecer, /const capa = capasPorImovel\(/);
  assert.doesNotMatch(enriquecer, /capa\.set\(f\.property_id, f\.url\)/, "a 1ª linha crua não vira capa");
});

test("ME-2: na conversa da estadia, um nome de foto de teste à frente não vira miniatura; vale a 1ª foto real", () => {
  const capa = capasPorImovel([
    { property_id: "estadia", url: U("varanda"), sort_order: 2 },
    { property_id: "estadia", url: "Foto QA Premium 1 - Sala", sort_order: 0 },
    { property_id: "estadia", url: U("sala"), sort_order: 1 },
    { property_id: "so-nome", url: "Foto QA Premium 2 - Quarto", sort_order: 0 },
  ]);
  assert.equal(capa.get("estadia"), U("sala"));
  assert.equal(capa.has("so-nome"), false, "sem foto real: sem <img> (a lista mostra o avatar; o topo, só o texto)");
});

test("ME-3: a lista e o topo da conversa leem o MESMO c.foto (uma só capa por conversa)", () => {
  const cli = readFileSync(new URL("../../app/(dashboard)/dashboard/mensagens/messages-client.tsx", import.meta.url), "utf8");
  assert.match(cli, /\{c\.foto \? \(/);
  assert.match(cli, /\{active\.foto && \(/);
  assert.match(enriquecer, /c\.foto = capa\.get\(c\.propertyId\);/);
  assert.match(enriquecer, /\?\? \(c\.propertyId \? capa\.get\(c\.propertyId\) : undefined\);/);
});
