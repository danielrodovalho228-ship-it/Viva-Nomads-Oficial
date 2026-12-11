/*
  E1328 (Cadastro v2, etapa C), mordida da Pista 3 (05/12) — prova de RENDERIZAÇÃO das peças da moldura (os .tsx reais;
  só as bordas são dublês, render-harness/loader.mjs): a barra do topo, o rodapé, "Para publicar, falta:", "Ver prévia"
  e o "Guardado há". Prende o que sai na tela — o passo atual, o estado de cada passo (o ícone, as classes, o title e o
  texto para o leitor de ecrã), o clique de cada passo, a barra do passo, o vermelho da falha, o motivo, a folga do
  iPhone — e não só a forma do código.
  Roda: node --test src/components/cadastro-v2/e1328-moldura.render.test.ts
*/
import assert from "node:assert/strict";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";

register("./render-harness/loader.mjs", import.meta.url);

const { TopoPassos } = await import("./topo-passos.tsx");
const { RodapeCadastro } = await import("./rodape-cadastro.tsx");
const { ParaPublicarFalta } = await import("./para-publicar-falta.tsx");
const { VerPrevia } = await import("./ver-previa.tsx");
const { GuardadoHa } = await import("./guardado-ha.tsx");

type Estado = "atual" | "falta" | "feito" | "a-fazer";
const NOMES = ["Tipo", "Fotos", "Endereço", "Detalhes", "Comodidades", "Regras", "Título e descrição", "Preço", "Disponibilidade", "Revisão"];
const ESTADOS: Estado[] = ["feito", "falta", "atual", "a-fazer", "falta", "a-fazer", "a-fazer", "a-fazer", "falta", "falta"];
const PASSOS = NOMES.map((nome, i) => ({ n: i + 1, nome, estado: ESTADOS[i], faltam: ESTADOS[i] === "falta" ? [`Item ${i + 1}a`, `Item ${i + 1}b`] : [] }));

/** O pedaço do HTML de cada passo da barra (do <button|a … data-testid="v2-topo-passo-N"> até ao fecho). */
const pedacos = (html: string) => html.split("<li>").slice(1).map((li) => li.slice(0, li.indexOf("</li>")));
const classeDe = (p: string) => p.match(/class="([^"]*)"/)![1];
const BASE_PILULA = "inline-flex min-h-8 min-w-8 items-center justify-center gap-1 rounded-full border px-2 text-xs font-semibold";

/** Percorre a árvore devolvida pelo componente (sem renderizar), para achar os handlers. */
function achar(no: ReactNode, pred: (e: ReactElement<Record<string, unknown>>) => boolean): ReactElement<Record<string, unknown>>[] {
  if (!no || typeof no !== "object") return [];
  if (Array.isArray(no)) return no.flatMap((x) => achar(x, pred));
  const e = no as ReactElement<Record<string, unknown>>;
  const filhos = e.props?.children as ReactNode;
  return [...(pred(e) ? [e] : []), ...achar(filhos, pred)];
}

test("barra do topo: '3 de 10 · Endereço', os 10 passos e o estado de cada um (ícone, classes, title, leitor de ecrã)", () => {
  const html = renderToStaticMarkup(h(TopoPassos, { n: 3, passos: PASSOS, onIr: () => {} }));
  assert.match(html, /<p class="text-sm font-semibold text-ink" data-testid="v2-topo-texto">3 de 10 · Endereço<\/p>/);
  const ps = pedacos(html);
  assert.equal(ps.length, 10);
  ps.forEach((p, i) => {
    const e = ESTADOS[i];
    const n = i + 1;
    assert.match(p, new RegExp(`^<button type="button"`), `passo ${n}: um botão`);
    assert.match(p, new RegExp(`data-testid="v2-topo-passo-${n}"`));
    assert.match(p, new RegExp(`data-estado="${e}"`));
    const cor = e === "atual" ? "border-forest bg-forest text-white" : e === "falta" ? "border-amber-300 bg-amber-50 text-amber-900" : "border-line bg-white text-muted";
    assert.equal(classeDe(p), `${BASE_PILULA} ${cor}`, `passo ${n} (${e}): as classes`);
    const icones = [...p.matchAll(/data-icone="(\w+)"/g)].map((m) => m[1]);
    assert.deepEqual(icones, e === "falta" ? ["CircleAlert"] : e === "feito" ? ["Check"] : [], `passo ${n} (${e}): o ícone`);
    assert.equal(/aria-current="step"/.test(p), e === "atual", `passo ${n}: aria-current só no atual`);
    assert.equal(/data-falta="1"/.test(p), e === "falta", `passo ${n}: data-falta só onde falta`);
    const titulo = e === "falta" ? `${NOMES[i]}: Item ${n}a; Item ${n}b` : NOMES[i];
    assert.match(p, new RegExp(`title="${titulo}"`), `passo ${n}: o title`);
    const leitor = `<span class="sr-only">. ${NOMES[i]}${e === "falta" ? " — falta algo para publicar" : ""}</span>`;
    assert.ok(p.includes(`>${n}${leitor}`) || p.includes(`</svg>${n}${leitor}`), `passo ${n}: o número e o texto para o leitor de ecrã`);
  });
});

test("barra do topo: o atual com pendência fica verde (sem âmbar nem ícone); no protótipo, cada passo é um link", () => {
  const passos = PASSOS.map((p) => (p.n === 2 ? { ...p, estado: "atual" as const } : p));
  const p2 = pedacos(renderToStaticMarkup(h(TopoPassos, { n: 2, passos, onIr: () => {} })))[1];
  assert.equal(classeDe(p2), `${BASE_PILULA} border-forest bg-forest text-white`);
  assert.doesNotMatch(p2, /data-icone/);
  // Mesmo que o passo atual chegue marcado "falta", o atual manda: verde, sem âmbar nem ícone de alerta.
  const p2f = pedacos(renderToStaticMarkup(h(TopoPassos, { n: 2, passos: PASSOS, onIr: () => {} })))[1];
  assert.equal(classeDe(p2f), `${BASE_PILULA} border-forest bg-forest text-white`);
  assert.doesNotMatch(p2f, /data-icone/);
  const links = pedacos(renderToStaticMarkup(h(TopoPassos, { n: 3, passos: PASSOS, href: (k: number) => `/proto/${k}` })));
  links.forEach((p, i) => assert.match(p, new RegExp(`^<a href="/proto/${i + 1}"`)));
});

test("barra do topo: o clique em cada passo leva ao número dele (1..10)", () => {
  const idos: number[] = [];
  const arvore = TopoPassos({ n: 3, passos: PASSOS, onIr: (k: number) => idos.push(k) });
  const botoes = achar(arvore, (e) => e.type === "button");
  assert.equal(botoes.length, 10);
  for (const b of botoes) (b.props.onClick as () => void)();
  assert.deepEqual(idos, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
});

test("rodapé: a barra do passo, o Voltar com a seta, o Guardado (aria-live, data-estado), a falha a vermelho, o motivo", () => {
  const voltar: { href: string } = { href: "/voltar" };
  const html = renderToStaticMarkup(
    h(RodapeCadastro, { n: 4, total: 10, voltar, guardado: "Guardado há 2 s", estadoGuardado: "saved", motivo: "Resolva 3 itens", primario: h("button", null, "Continuar") }),
  );
  assert.match(html, /^<div aria-hidden="true" class="h-32" data-testid="assistente-rodape-espaco"><\/div>/);
  assert.match(html, /<footer class="vn-rodape-fluxo fixed inset-x-0 z-20 border-t border-line bg-white pb-\[env\(safe-area-inset-bottom\)\] print:hidden" data-testid="v2-rodape">/);
  assert.match(html, /<div class="h-1 w-full bg-surface-3" role="progressbar" aria-label="Progresso do cadastro" aria-valuemin="0" aria-valuemax="10" aria-valuenow="4"><div class="h-full bg-forest w-4\/10"><\/div><\/div>/);
  assert.match(html, /<a href="\/voltar" class="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-ink" data-testid="v2-voltar"><svg data-icone="ArrowLeft" class="h-4 w-4"><\/svg> Voltar<\/a>/);
  assert.match(html, /<p class="text-xs text-muted" aria-live="polite" data-testid="v2-guardado" data-estado="saved">Guardado há 2 s<\/p>/);
  assert.match(html, /<p class="hidden text-sm text-muted sm:block" data-testid="v2-publicar-motivo-rodape">Resolva 3 itens<\/p><button>Continuar<\/button>/);
  const erro = renderToStaticMarkup(
    h(RodapeCadastro, { n: 4, total: 10, voltar: null, guardado: "Sem conexão — não salvo", guardadoErro: true, estadoGuardado: "error", primario: null, ids: { rodape: "assistente-rodape", voltar: "cadastro-voltar", guardado: "estado-salvamento" } }),
  );
  assert.match(erro, /<p class="text-xs text-red-700" aria-live="polite" data-testid="estado-salvamento" data-estado="error">Sem conexão — não salvo<\/p>/);
  assert.match(erro, /data-testid="assistente-rodape"/);
  assert.doesNotMatch(erro, /Voltar/, "sem Voltar no Passo 1");
  // O Voltar do assistente real é um botão, com o testid antigo, e chama o voltar.
  let voltou = 0;
  const arvore = RodapeCadastro({ n: 2, total: 10, voltar: { onClick: () => voltou++ }, guardado: null, primario: null, ids: { voltar: "cadastro-voltar" } });
  const [botao] = achar(arvore, (e) => e.type === "button");
  assert.equal(botao.props["data-testid"], "cadastro-voltar");
  (botao.props.onClick as () => void)();
  assert.equal(voltou, 1);
  // A barra do passo, de 1 a 10.
  for (let n = 1; n <= 10; n++) {
    const b = renderToStaticMarkup(h(RodapeCadastro, { n, total: 10, voltar: null, guardado: null, primario: null }));
    assert.match(b, new RegExp(`<div class="h-full bg-forest ${n === 10 ? "w-full" : `w-${n}/10`}"></div>`), `barra do passo ${n}`);
  }
});

test("'Para publicar, falta:' anuncia-se (aria-live) e diz cada item; 'Ver prévia' abre a folha da casa", () => {
  const caixa = renderToStaticMarkup(h(ParaPublicarFalta, { itens: ["Mais 3 fotos", "Capa"] }));
  assert.match(caixa, /^<section class="mt-8 rounded-lg border border-amber-200 bg-amber-50 p-4" data-testid="v2-para-publicar-falta" aria-live="polite">/);
  assert.match(caixa, /<svg data-icone="CircleAlert" class="h-4 w-4 shrink-0"><\/svg> Para publicar, falta:/);
  assert.match(caixa, /<li>Mais 3 fotos<\/li><li>Capa<\/li>/);
  const fechada = renderToStaticMarkup(h(VerPrevia, null, h("p", null, "PRÉVIA")));
  assert.match(fechada, /data-testid="v2-ver-previa"><svg data-icone="Eye" class="h-4 w-4"><\/svg> Ver prévia<\/button>/);
  assert.doesNotMatch(fechada, /PRÉVIA/, "a folha nasce fechada");
});

test("'Guardado há N s' conta em segundos desde o salvamento (o relógio do rodapé)", () => {
  const agora = Date.now();
  const real = Date.now;
  try {
    Date.now = () => agora;
    assert.equal(renderToStaticMarkup(h(GuardadoHa, { desde: agora - 5_000, hora: "10:15" })), "Guardado há 5 s");
    assert.equal(renderToStaticMarkup(h(GuardadoHa, { desde: agora - 125_000, hora: "10:15" })), "Guardado há 2 min");
    assert.equal(renderToStaticMarkup(h(GuardadoHa, { desde: agora - 4_000_000, hora: "10:15" })), "Guardado às 10:15");
  } finally {
    Date.now = real;
  }
});

/*
  Segunda mordida da Pista 3 (05/12), K8: com a lista do que falta VAZIA no topo (faltam: []), tudo passava — o passo
  ficava âmbar, mas ninguém provava que o topo MOSTRA o que falta. Aqui, a moldura do protótipo renderizada inteira (os
  .tsx reais) e, no assistente real, a mesma lista da conferência levada a cada passo da barra.
*/
const { Moldura } = await import("./moldura.tsx");
const fx = await import("../../lib/prototipos/cadastro/fixtures.ts");
const { indicePassos } = await import("../../lib/anuncio/indice-passos.ts");
const { tituloPassoTopo } = await import("../../lib/cadastro-v2/moldura.ts");
const { readFileSync } = await import("node:fs");
const { fonteSemComentarios } = await import("../../lib/fonte-sem-comentarios.ts");
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

test("K8: no protótipo, o topo mostra o que falta em cada passo âmbar (o title e o aviso ao leitor de ecrã), da lista da revisão", () => {
  const r = fx.rascunhoDoEstado("pendencias");
  const pendencias = fx.pendenciasDoEnsaio(r);
  const comFalta = Object.entries(pendencias).filter(([, v]) => v.length > 0).map(([k]) => Number(k));
  assert.ok(comFalta.length >= 3, "o estado 'pendencias' tem passos com o que falta");
  for (const n of [1, 3, 10]) {
    const html = renderToStaticMarkup(
      h(Moldura, { n, estado: "pendencias", r, pendencias, pergunta: "P", continuar: null, voltar: null, children: h("p", null, "miolo") }),
    );
    const topo = html.slice(html.indexOf('data-testid="v2-topo"'), html.indexOf("</nav>"));
    const passos = pedacos(topo);
    assert.equal(passos.length, 10);
    for (const k of comFalta.filter((k) => k !== n)) {
      const itens = pendencias[k];
      const nome = fx.ETAPAS[k - 1].nome;
      assert.match(passos[k - 1], new RegExp(`title="${esc(`${nome}: ${itens.join("; ")}`).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"`), `passo ${k} na etapa ${n}: o title diz o que falta`);
      assert.match(passos[k - 1], /data-falta="1"/);
      assert.match(passos[k - 1], /falta algo para publicar/);
    }
    // E a caixa "Para publicar, falta:" da etapa atual diz os mesmos itens (fora da revisão).
    if (n !== 10 && pendencias[n]?.length) for (const i of pendencias[n]) assert.ok(html.includes(`<li>${esc(i)}</li>`), `etapa ${n}: ${i}`);
  }
});

test("K8: no assistente real, cada passo da barra recebe a lista da conferência (e a revisão, os pendentes dela)", () => {
  const conf = {
    itens: [
      { etapa: 2, ok: false, faltam: ["Mais 3 fotos", "Capa"] },
      { etapa: 4, ok: true, faltam: [] },
      { etapa: 8, ok: false, faltam: ["Preço por mês"] },
    ],
    pendentesNaRevisao: ["Aceite da prévia"],
  };
  const passos = indicePassos(conf, 0, 0);
  assert.deepEqual(passos[1].faltam, ["Mais 3 fotos", "Capa"]);
  assert.deepEqual(passos[7].faltam, ["Preço por mês"]);
  assert.deepEqual(passos[9].faltam, ["Aceite da prévia"]);
  const pagina = fonteSemComentarios(readFileSync(new URL("../../app/(dashboard)/dashboard/imoveis/novo/page.tsx", import.meta.url), "utf8"));
  // Asserção alterada (E1436 fatia 1, 11/12): os nomes da barra são os das etapas do mockup e1436.
  assert.match(pagina, /passos=\{indicePassos\(conferencia, step, etapaMax\)\.map\(\(p\) => \(\{ n: p\.n, nome: ETAPAS_E1436\[p\.n - 1\]\.nome, estado: p\.estado, faltam: p\.faltam \}\)\)\}/);
  // O que a barra desenha com isso: o title diz os itens.
  const html = renderToStaticMarkup(h(TopoPassos, { n: 1, passos: passos.map((p) => ({ n: p.n, nome: NOMES[p.n - 1], estado: p.estado, faltam: p.faltam })), onIr: () => {} }));
  const ps = pedacos(html);
  assert.match(ps[1], /title="Fotos: Mais 3 fotos; Capa"/);
  assert.match(ps[7], /title="Preço: Preço por mês"/);
  assert.match(ps[9], /title="Revisão: Aceite da prévia"/);
  assert.equal(tituloPassoTopo({ n: 2, nome: "Fotos", estado: "falta", faltam: passos[1].faltam }), "Fotos: Mais 3 fotos; Capa");
});
