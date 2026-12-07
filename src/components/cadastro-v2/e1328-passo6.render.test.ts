/*
  E1328 (Cadastro v2, etapa D, Passo 6 — Regras) — prova de RENDERIZAÇÃO da RegrasVista, a peça que o protótipo e o
  assistente real partilham, e da EtapaRegras do real (os .tsx reais; só as bordas são dublês, render-harness/loader.mjs).
  Prende o que sai na tela: os quatro interruptores aprovados com a consequência numa linha, na ordem; "Como se entra no
  imóvel?" com as quatro entradas do desenho, nos rótulos e na ordem dele; nada mais no bloco; desligado e sem entrada é o
  que nasce (W-3); o erro com a frase aprovada; o que só o real tem (a senha trocada, o "Outro" já escolhido) só quando há
  o que dizer (W-1).
  Roda: node --test src/components/cadastro-v2/e1328-passo6.render.test.ts
*/
import assert from "node:assert/strict";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h, type JSX } from "react";
import { renderToStaticMarkup } from "react-dom/server";

register("./render-harness/loader.mjs", import.meta.url);

const { RegrasVista } = await import("./etapa-regras.tsx");
const { EtapaRegras, ENTRADAS_DO_DESENHO, opcoesDeEntrada } = await import("../../app/(dashboard)/dashboard/imoveis/novo/etapa-regras.tsx");
const { ENTRADA, ERRO_DA_ETAPA, REGRAS } = await import("../../lib/prototipos/cadastro/textos.ts");
const { ENTRADAS_ENSAIO } = await import("../../lib/prototipos/cadastro/fixtures.ts");
const { TIPOS_ENTRADA } = await import("../../lib/anuncio/chegada-e-pedido.ts");
const { EtapaRegras: EtapaRegrasProto } = await import("./etapas-6-10.tsx");
const { RascunhoVivo } = await import("./rascunho-vivo.tsx");
const { rascunhoDoEstado } = await import("../../lib/prototipos/cadastro/fixtures.ts");

const desligado = { pets: false, criancas: false, fumar: false, festas: false };
const nada = () => {};
const real = (props: Record<string, unknown>) =>
  renderToStaticMarkup(h(EtapaRegras, { valores: desligado, aoMudar: nada, tipoEntrada: "", aoTipoEntrada: nada, senhaTrocada: false, aoSenhaTrocada: nada, ...props } as never));
const textos = (html: string) => html.replace(/<[^>]+>/g, "\n").split("\n").map((t) => t.trim()).filter(Boolean);
/** A caixa de rádio de uma entrada (pelo testid da linha): o valor e se está escolhida. */
const radio = (html: string, testid: string) => html.match(new RegExp(`data-testid="${testid}"><input type="radio"[^>]*/>`))?.[0] ?? "";
const escolhida = (html: string) => [...html.matchAll(/<input type="radio"[^>]*\/>/g)].filter((m) => /checked=""/.test(m[0])).map((m) => m[0].match(/value="([^"]+)"/)![1]);
const ligados = (html: string) => [...html.matchAll(/role="switch" aria-checked="(true|false)" aria-label="([^"]+)"/g)].map((m) => `${m[2]}=${m[1]}`);

test("o protótipo: os quatro interruptores com a consequência, a pergunta da entrada e as quatro entradas — nada mais", () => {
  const html = renderToStaticMarkup(h(RegrasVista, { valores: desligado, aoMudar: nada, opcoes: ENTRADAS_ENSAIO.map((e) => ({ valor: e, rotulo: e })), entrada: null, aoEntrada: nada } as never));
  assert.deepEqual(textos(html), [...REGRAS.flatMap((r) => [r.rotulo, r.consequencia]), ENTRADA.pergunta, ENTRADA.ajuda, ...ENTRADAS_ENSAIO]);
  assert.deepEqual(ligados(html), ["Aceita pets=false", "Aceita crianças=false", "Permite fumar=false", "Permite festas=false"]);
  assert.deepEqual(escolhida(html), []);
  assert.doesNotMatch(html, /v2-erro|senha-trocada/);
});

test("o real: os mesmos textos e a mesma ordem do desenho; as entradas com os testids de sempre; nada nasce decidido (W-3)", () => {
  const html = real({});
  assert.deepEqual(textos(html), [...REGRAS.flatMap((r) => [r.rotulo, r.consequencia]), ENTRADA.pergunta, ENTRADA.ajuda, ...ENTRADAS_ENSAIO]);
  assert.deepEqual(ENTRADAS_DO_DESENHO.map((e) => e.rotulo), [...ENTRADAS_ENSAIO]);
  for (const e of ENTRADAS_DO_DESENHO) {
    assert.ok(TIPOS_ENTRADA.some((t) => t.chave === e.chave), `${e.chave} é um tipo de entrada gravável`);
    assert.ok(radio(html, `tipo-entrada-${e.chave}`).includes(`name="entrada" value="${e.chave}"`), e.chave);
  }
  assert.deepEqual(ligados(html), ["Aceita pets=false", "Aceita crianças=false", "Permite fumar=false", "Permite festas=false"]);
  for (const c of ["pets", "criancas", "fumar", "festas"]) assert.match(html, new RegExp(`data-testid="regra-${c}"`));
  assert.deepEqual(escolhida(html), []);
  assert.doesNotMatch(html, /tipo-entrada-outro|senha-trocada|Mobiliado/);
});

test("o real mostra o que está gravado: interruptores ligados e a entrada escolhida", () => {
  const html = real({ valores: { pets: true, criancas: false, fumar: true, festas: true }, tipoEntrada: "cofre_de_chaves" });
  assert.deepEqual(ligados(html), ["Aceita pets=true", "Aceita crianças=false", "Permite fumar=true", "Permite festas=true"]);
  assert.deepEqual(escolhida(html), ["cofre_de_chaves"]);
});

test("o erro da entrada: a frase aprovada, dentro do grupo, com aria-describedby", () => {
  const html = real({ erro: ERRO_DA_ETAPA[6].mensagem });
  assert.equal(ERRO_DA_ETAPA[6].mensagem, "Escolha como se entra no imóvel.");
  assert.match(html, /<fieldset class="mt-8" aria-describedby="entrada-erro" aria-invalid="true" data-testid="v2-entrada">/);
  assert.match(html, /<p id="entrada-erro" role="alert" class="mt-2 text-sm font-semibold text-red-700" data-testid="v2-erro">Escolha como se entra no imóvel\.<\/p><\/fieldset>/);
});

test("só quando há o que dizer (W-1): a senha trocada com a fechadura com senha; o 'Outro' só se já foi escolhido", () => {
  assert.doesNotMatch(real({ tipoEntrada: "porteiro" }), /senha-trocada/);
  const fechadura = real({ tipoEntrada: "fechadura_com_codigo" });
  assert.equal((fechadura.match(/data-testid="senha-trocada"/g) ?? []).length, 1);
  assert.match(fechadura, /A senha é trocada antes de cada nova estadia/);
  assert.deepEqual(opcoesDeEntrada("").map((o) => o.valor), ["porteiro", "chave_com_proprietario", "fechadura_com_codigo", "cofre_de_chaves"]);
  assert.deepEqual(opcoesDeEntrada("outro").map((o) => o.rotulo), [...ENTRADAS_ENSAIO, "Outro"]);
  const outro = real({ tipoEntrada: "outro" });
  assert.ok(radio(outro, "tipo-entrada-outro").includes('value="outro"'));
  assert.deepEqual(escolhida(outro), ["outro"]);
});

// ── Fugitivos da Pista 3 (#4438): cada mutante troca uma linha e passava. ──
const { readFileSync } = await import("node:fs");
const PAGINA = readFileSync(new URL("../../app/(dashboard)/dashboard/imoveis/novo/page.tsx", import.meta.url), "utf8");
/** As props que o real dá à vista (sem hooks: chama-se como função). */
const vistaDoReal = (props: Record<string, unknown>) =>
  (EtapaRegras as unknown as (p: Record<string, unknown>) => JSX.Element)({
    valores: desligado, aoMudar: nada, tipoEntrada: "", aoTipoEntrada: nada, senhaTrocada: false, aoSenhaTrocada: nada, ...props,
  }).props;

test("G5: só a fechadura com código mostra a senha trocada — conferido em todos os tipos de entrada", () => {
  const chaves = ["", ...TIPOS_ENTRADA.map((t: { chave: string }) => t.chave)];
  assert.ok(chaves.includes("cofre_de_chaves") && chaves.includes("fechadura_com_codigo"));
  for (const c of chaves) {
    const tem = /data-testid="senha-trocada"/.test(real({ tipoEntrada: c }));
    assert.equal(tem, c === "fechadura_com_codigo", `entrada "${c}"`);
  }
});

test("G6: a senha trocada desmarca — tocar com ela marcada manda false (e marcada manda true)", () => {
  for (const marcada of [true, false]) {
    const recebido: boolean[] = [];
    const junto = vistaDoReal({ tipoEntrada: "fechadura_com_codigo", senhaTrocada: marcada, aoSenhaTrocada: (v: boolean) => recebido.push(v) }).juntoEntrada;
    assert.equal(junto.props.on, marcada);
    junto.props.onClick();
    assert.deepEqual(recebido, [!marcada]);
  }
});

test("G15: cada regra gravada chega marcada ao ecrã (as 4), do rascunho ao interruptor", () => {
  // O ecrã: só a regra ligada aparece ligada.
  for (const chave of ["pets", "criancas", "fumar", "festas"] as const) {
    const html = real({ valores: { ...desligado, [chave]: true } });
    assert.deepEqual(ligados(html).filter((l) => l.endsWith("=true")).length, 1, chave);
    assert.equal(vistaDoReal({ valores: { ...desligado, [chave]: true } }).valores[chave], true);
  }
  // O real: o estado de cada regra vai à etapa tal qual, e o rascunho devolve-o ao estado.
  assert.match(PAGINA, /valores=\{\{ pets: petsOk, criancas: childrenAllowed, fumar: smokingAllowed, festas: regrasCasa\.festas === "permitido" \}\}/);
  assert.match(PAGINA, /if \(typeof d\.petsOk === "boolean"\) setPetsOk\(d\.petsOk\);/);
  assert.match(PAGINA, /if \(typeof d\.childrenAllowed === "boolean"\) setChildrenAllowed\(d\.childrenAllowed\);/);
  assert.match(PAGINA, /if \(typeof d\.smokingAllowed === "boolean"\) setSmokingAllowed\(d\.smokingAllowed\);/);
  assert.match(PAGINA, /setRegrasCasa\(\{ \.\.\.base, \.\.\.r, ligados: \{ \.\.\.base\.ligados, \.\.\.\(r\.ligados \?\? \{\}\) \} \}\);/);
});

test("G15 (protótipo): cada regra gravada no rascunho chega marcada à vista do protótipo (as 4), só ela", () => {
  const ROTULO = { pets: "Aceita pets", criancas: "Aceita crianças", fumar: "Permite fumar", festas: "Permite festas" } as const;
  const base = rascunhoDoEstado("vazio");
  const proto = (regras: Record<string, unknown>) =>
    renderToStaticMarkup(h(RascunhoVivo, { inicial: { ...base, regras: { ...base.regras, ...regras } } } as never, h(EtapaRegrasProto, { estado: "vazio", erro: null } as never)));
  assert.deepEqual(ligados(proto({ pets: false, criancas: false, fumar: false, festas: false })).filter((l) => l.endsWith("=true")), []);
  for (const chave of ["pets", "criancas", "fumar", "festas"] as const) {
    const html = proto({ pets: false, criancas: false, fumar: false, festas: false, [chave]: true });
    assert.deepEqual(ligados(html).filter((l) => l.endsWith("=true")), [`${ROTULO[chave]}=true`], chave);
  }
});

test("G16: a senha trocada gravada volta ao ecrã — o valor marcado chega à etapa", () => {
  const html = real({ tipoEntrada: "fechadura_com_codigo", senhaTrocada: true });
  assert.match(html, /data-testid="senha-trocada"[^>]*aria-checked="true"|aria-checked="true"[^>]*data-testid="senha-trocada"/);
  assert.match(PAGINA, /senhaTrocada=\{!!privacidade\.senhaTrocadaEstadia\}/);
  assert.match(PAGINA, /if \(d\.privacidade && typeof d\.privacidade === "object"\) setPrivacidade\(\{ \.\.\.PRIVACIDADE_VAZIA, \.\.\.\(d\.privacidade as Partial<Privacidade>\) \}\);/);
});
