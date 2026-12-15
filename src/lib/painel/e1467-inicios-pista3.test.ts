/*
  Pista 3, mordida do #4609 (E1467, fatia 1). Os testes do PR deixavam vivos: a contagem de não lidas com um valor
  negativo; a jornada que nunca aparece (cai nos quatro cartões antigos); o cartão da decisão que mostra todas à vista,
  recolhe com uma só a mais ou conta mal o resto; e o interruptor que recarrega no modo atual, não leva ao Início ou
  deixa tocar duas vezes durante a troca.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { jornadaDoMorador } from "./inicio-morador.ts";

const fonte = (p: string) => fonteSemComentarios(readFileSync(p, "utf8"));
const VG = "src/app/(dashboard)/dashboard/visao-geral-client.tsx";
const trecho = (s: string, de: string, ate: string) => s.slice(s.indexOf(de), s.indexOf(ate, s.indexOf(de)));

test("P3-J1 não lidas: um valor negativo (contagem estragada) não desconta das outras", () => {
  const j = jornadaDoMorador({ candidaturas: [], conversas: [{ naoLidas: 2 }, { naoLidas: -5 }], favoritos: 0, buscas: 0 });
  assert.equal(j[1].valor, "2 não lidas");
});

test("P3-J2 a jornada aparece no Início do morador (fora da demonstração), no lugar dos quatro cartões", () => {
  const t = trecho(fonte(VG), "function TenantDashboard(", "\nfunction ");
  assert.ok(t.includes("{jornada && !demo ? ("), "sem isto, a jornada nunca aparece");
});

test("P3-C1 o cartão da decisão: uma à vista, o resto recolhido, contado certo, a partir de uma a mais", () => {
  const t = trecho(fonte(VG), "function CartaoDecisao(", "\nfunction ");
  // Asserção alterada (E1500, 15/12): a primeira (a mais urgente) passa a vir destacada (destacarPrimeira).
  assert.ok(t.includes("<ListaDecisoes decisoes={[c.primeira]} destacarPrimeira />"));
  assert.ok(t.includes("{c.resto.length > 0 && ("));
  assert.ok(t.includes("{rotuloDoResto(c.resto.length)}</summary>"));
  assert.ok(t.includes("<ListaDecisoes decisoes={c.resto} />"));
});

test("P3-M1 o interruptor: o modo atual não troca nada; a troca leva ao Início; não se toca duas vezes", () => {
  const i = fonte("src/components/painel/interruptor-modo.tsx");
  assert.ok(i.includes("if (alvo === modo || trocando) return;"));
  assert.ok(i.includes('window.location.assign("/dashboard");'));
  assert.ok(i.includes("disabled={trocando}"));
  assert.ok(i.indexOf("setTrocando(true);") < i.indexOf("await salvarModo(alvo)"), "trava antes de gravar");
});
