/*
  E1454 fatia 3 (12/12) — o desenho do perto por motivo (quadros "Perto por motivo: saúde / família" do mockup do
  celular). Prova de RENDERIZAÇÃO dos .tsx reais (harness da fatia 1):
   • P1 com motivo: o grupo "Para o seu motivo" primeiro e "Também por perto" depois; cada linha com o nome, a categoria
     do mapa e a distância de sempre; seis linhas à vista e o resto no "Ver tudo o que tem por perto";
   • P2 sem motivo (ou "Prefiro não dizer"): o bloco de sempre, agrupado por categoria (fatia 2), sem os dois grupos;
   • P3 a linha do motivo: "Motivo da estadia: <motivos>" com "Tocar para trocar. A troca muda o bloco e vale no perfil."
     (sem sessão: "fica neste aparelho"); o painel com até 3 escolhas por ordem de importância, a 1.ª com
     "Prefiro não dizer";
   • P4 saúde: a autorização expressa aparece quando a saúde está escolhida e começa DESMARCADA; sem saúde, não aparece.
  Roda: node --test src/components/property/e1454-fatia3.render.test.ts
*/
import assert from "node:assert/strict";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h, type JSX } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { ItemPerto } from "../../lib/anuncio/proximidades.ts";
import { MOTIVOS } from "../../lib/pedidos/pedidos.ts";
import { TEXTO_CONSENTIMENTO_SAUDE } from "../../lib/anuncio/perto-motivo.ts";

register("./e1454-render-harness/loader.mjs", import.meta.url);

const { PertoCategorias } = await import("./perto-categorias.tsx");
const { MotivoDoPerto } = await import("./motivo-do-perto.tsx");

type C = (p: Record<string, unknown>) => JSX.Element | null;
const r = (C: unknown, p: Record<string, unknown>) => renderToStaticMarkup(h(C as C, p));
const esc = (s: string) => renderToStaticMarkup(h("span", null, s)).slice(6, -7);
const item = (nome: string, categoria: string, tipo: string | null, distanciaM: number): ItemPerto =>
  ({ nome, categoria, tipo, distanciaM, texto: distanciaM < 1000 ? `a ${distanciaM} m` : `a ${String(distanciaM / 1000).replace(".", ",")} km` }) as ItemPerto;

const PERTO: ItemPerto[] = [
  item("Ponto de ônibus", "transporte", "onibus", 250),
  item("Supermercado", "mercado", "mercado", 350),
  item("Farmácia", "saude", "farmacia", 400),
  item("Academia", "saude", "academia", 500),
  item("Hospital", "saude", "hospital", 900),
  item("Escola", "educacao", "escola", 1100),
  item("Coworking", "trabalho", "coworking", 1300),
];

/** Nomes das linhas na ordem do HTML, dentro de um pedaço. */
const linhas = (html: string) => [...html.matchAll(/data-testid="perto-linha-nome"[^>]*>([^<]+)</g)].map((m) => m[1]);
const fatia = (html: string, de: string, ate?: string) => {
  const i = html.indexOf(de);
  assert.ok(i >= 0, `falta ${de}`);
  const j = ate ? html.indexOf(ate, i) : -1;
  return html.slice(i, j > i ? j : undefined);
};

test("P1: com o motivo família — 'Para o seu motivo' primeiro, 'Também por perto' depois, por distância", () => {
  const html = r(PertoCategorias, { itens: PERTO, motivos: ["mudanca_familiar"] });
  assert.match(html, />Para o seu motivo</);
  assert.match(html, />Também por perto</);
  assert.ok(html.indexOf("Para o seu motivo") < html.indexOf("Também por perto"));
  const grupo = fatia(html, 'data-testid="perto-motivo-grupo"', 'data-testid="perto-tambem-grupo"');
  assert.deepEqual(linhas(grupo), ["Supermercado", "Hospital", "Escola"]);
  // A categoria do mapa e a distância de sempre na mesma linha.
  assert.match(grupo, /Supermercado<\/span>[\s\S]{0,300}data-testid="perto-linha-categoria"[^>]*>Mercado<[\s\S]{0,300}a 350 m/);
  assert.match(grupo, /Hospital<\/span>[\s\S]{0,300}>Saúde<[\s\S]{0,300}a 900 m/);
  // Sem os grupos por categoria da ordem antiga.
  assert.doesNotMatch(html, /data-testid="perto-cat-/);
});

test("P1: seis linhas à vista; a 7.ª no 'Ver tudo o que tem por perto', com a frase do mockup", () => {
  const html = r(PertoCategorias, { itens: PERTO, motivos: ["tratamento_medico"] });
  const botao = html.match(/<button[^>]*aria-expanded="false"[^>]*>([\s\S]*?)<\/button>/);
  assert.ok(botao && botao[1].includes("Ver tudo o que tem por perto"));
  assert.ok(botao![1].includes("O resto das categorias, por distância"));
  const antes = html.slice(0, html.indexOf(botao![0]));
  assert.deepEqual(linhas(antes), ["Ponto de ônibus", "Supermercado", "Farmácia", "Hospital", "Academia", "Escola"]);
  assert.deepEqual(linhas(html.slice(html.indexOf(botao![0]))), ["Coworking"]);
});

test("P2: sem motivo, 'Prefiro não dizer' ou 'Outro motivo' — o bloco de sempre, por categoria", () => {
  for (const motivos of [null, [], ["outro"]]) {
    const html = r(PertoCategorias, { itens: PERTO, motivos });
    assert.doesNotMatch(html, /Para o seu motivo/, JSON.stringify(motivos));
    assert.match(html, /data-testid="perto-cat-saude"/, JSON.stringify(motivos));
  }
});

const semFn = { logado: true, onGuardar: async () => ({ ok: true }) };

test("P3: a linha do motivo — 'Motivo da estadia: Tratamento de saúde' e a frase do mockup", () => {
  const html = r(MotivoDoPerto, { ...semFn, motivos: ["tratamento_medico"], saudeConsentida: true });
  const botao = html.match(/<button[^>]*aria-expanded="false"[^>]*>([\s\S]*?)<\/button>/);
  assert.ok(botao, "a linha é um botão fechado");
  assert.ok(botao![1].includes("Motivo da estadia: ") && botao![1].includes("Tratamento de saúde"));
  assert.ok(botao![1].includes(esc("Tocar para trocar. A troca muda o bloco e vale no perfil.")));
  // Sem sessão, a troca fica neste aparelho (não há perfil).
  const anon = r(MotivoDoPerto, { ...semFn, logado: false, motivos: ["viagem_longa"], saudeConsentida: false });
  assert.ok(anon.includes(esc("Tocar para trocar. A troca muda o bloco e fica neste aparelho.")));
  assert.doesNotMatch(anon, /vale no perfil/);
});

test("P3: o painel — até 3 escolhas por ordem de importância; a 1.ª com 'Prefiro não dizer'; os 9 motivos reais", () => {
  const html = r(MotivoDoPerto, { ...semFn, motivos: ["trabalho_remoto", "viagem_longa"], saudeConsentida: false });
  for (const n of [1, 2, 3]) assert.match(html, new RegExp(`<select[^>]*data-testid="motivo-escolha-${n}"`));
  assert.doesNotMatch(html, /data-testid="motivo-escolha-4"/);
  const primeiro = fatia(html, 'data-testid="motivo-escolha-1"', "</select>");
  assert.match(primeiro, /<option value="">Prefiro não dizer<\/option>/);
  for (const m of MOTIVOS) assert.ok(primeiro.includes(`value="${m.key}"`), m.key);
  assert.match(fatia(html, 'data-testid="motivo-escolha-1"', "</select>"), /value="trabalho_remoto" selected=""/);
  assert.match(fatia(html, 'data-testid="motivo-escolha-2"', "</select>"), /value="viagem_longa" selected=""/);
  assert.match(html, /data-testid="motivo-guardar"/);
  // Nunca respondeu: a linha convida, sem inventar motivo.
  const nunca = r(MotivoDoPerto, { ...semFn, motivos: null, saudeConsentida: false });
  assert.ok(nunca.includes(esc("Qual é o motivo da estadia?")));
});

test("P4: saúde — a autorização expressa aparece e começa DESMARCADA; sem saúde, não aparece", () => {
  const sem = r(MotivoDoPerto, { ...semFn, motivos: ["viagem_longa"], saudeConsentida: false });
  assert.doesNotMatch(sem, /data-testid="motivo-consentimento-saude"/);
  const comSaude = r(MotivoDoPerto, { ...semFn, motivos: ["tratamento_medico"], saudeConsentida: false });
  const cx = comSaude.match(/<input[^>]*data-testid="motivo-consentimento-saude"[^>]*>/);
  assert.ok(cx, "a autorização aparece com a saúde escolhida");
  assert.match(cx![0], /type="checkbox"/);
  assert.doesNotMatch(cx![0], /checked/, "começa desmarcada");
  assert.ok(comSaude.includes(esc(TEXTO_CONSENTIMENTO_SAUDE)));
});

// Defeito do Gerente (prova do Zeus, 14/12): sem armazenamento no navegador, a frase não promete o aparelho.
test("P3b: navegador que não guarda — 'vale só nesta visita', nunca 'fica neste aparelho'", () => {
  const html = r(MotivoDoPerto, { ...semFn, logado: false, aparelho: false, motivos: ["viagem_longa"], saudeConsentida: false });
  assert.ok(html.includes(esc("Tocar para trocar. Este navegador não deixa guardar a escolha: a troca vale só nesta visita.")));
  assert.doesNotMatch(html, /fica neste aparelho/);
  // Com sessão, o perfil guarda: a frase de sempre, com ou sem o armazenamento do navegador.
  const logado = r(MotivoDoPerto, { ...semFn, logado: true, aparelho: false, motivos: ["viagem_longa"], saudeConsentida: false });
  assert.ok(logado.includes(esc("Tocar para trocar. A troca muda o bloco e vale no perfil.")));
});
