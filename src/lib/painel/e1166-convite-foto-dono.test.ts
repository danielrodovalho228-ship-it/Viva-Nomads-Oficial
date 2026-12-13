/*
  E1166 (ORDEM-DUET-1711) — o convite da foto de perfil também no Início do dono.
  O ramo do morador e o ramo geral já mostravam <ConviteFotoPerfil>; o ramo do dono devolvia só <InicioDono>, e o dono
  sem foto nunca via o convite no Início.
   • C1  o ramo do dono renderiza <ConviteFotoPerfil> DEPOIS de <InicioDono> (depois do bloco principal, onde mora o
         guia de ativação — a mesma posição do morador: depois das decisões e do checklist)
   • C2  o ramo do dono continua fora da demonstração (o convite nunca aparece com demo ligado)
   • C3  os três ramos do Início mostram o convite (nenhum ramo o perde)
   • C4  o componente é o mesmo (import único de @/components/account/convite-foto-perfil), sem cópia
  Roda: node --test src/lib/painel/e1166-convite-foto-dono.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const V = fonteSemComentarios(readFileSync("src/app/(dashboard)/dashboard/visao-geral-client.tsx", "utf8"));
const iDono = V.indexOf('if (mode === "owner" && !demo && inicioDono) {');
const iMorador = V.indexOf('if (mode !== "owner" && !demo) {');
const ramoDono = V.slice(iDono, iMorador);
const ramoMorador = V.slice(iMorador, V.indexOf("return (", V.indexOf("</div>", iMorador)));
const fimVisao = V.indexOf("export function", iMorador);
const ramoGeral = V.slice(V.indexOf("return (", V.indexOf("</div>", iMorador)), fimVisao > -1 ? fimVisao : undefined);

test("C1: o ramo do dono mostra o convite da foto depois do Início do dono", () => {
  assert.ok(iDono > -1 && iMorador > iDono, "ramos do dono e do morador encontrados");
  const iInicio = ramoDono.indexOf("<InicioDono ");
  const iConvite = ramoDono.indexOf("<ConviteFotoPerfil");
  assert.ok(iInicio > -1, "o ramo do dono renderiza <InicioDono>");
  assert.ok(iConvite > iInicio, "o ramo do dono renderiza <ConviteFotoPerfil> depois de <InicioDono>");
  assert.equal(ramoDono.match(/<ConviteFotoPerfil/g)?.length, 1, "um convite só");
});

test("C2: o ramo do dono continua fora da demonstração", () => {
  assert.match(V, /if \(mode === "owner" && !demo && inicioDono\) \{/);
});

test("C3: os três ramos do Início mostram o convite", () => {
  // Asserção alterada (E1467, 12/12): no Início do morador o perfil, numa frase só, fecha a tela (mockup aprovado).
  assert.match(ramoMorador, /<ConviteFotoPerfil className="mt-6" \/>/, "morador");
  assert.match(ramoGeral, /\{!demo && <ConviteFotoPerfil className="mb-6" \/>\}/, "geral, fora da demonstração");
  assert.match(ramoDono, /<ConviteFotoPerfil /, "dono");
});

test("C4: o mesmo componente, importado de um lugar só", () => {
  assert.equal(V.match(/import \{ ConviteFotoPerfil \} from "@\/components\/account\/convite-foto-perfil";/g)?.length, 1);
  assert.doesNotMatch(V, /function ConviteFotoPerfil/);
});
