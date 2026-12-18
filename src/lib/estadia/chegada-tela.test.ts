/*
  §29, fatia 1 (antes da entrada e instruções) — a tela "A sua chegada" (mockup checkin-checkout-completo, tela 1, e
  fluxo-estadia-completo, passo 9), atrás da chave NEXT_PUBLIC_ESTADIA_SEQUENCIA.
  TRAVA 1: a tela é do morador; o proprietário não tem vista (a página leva-o à estadia).
  TRAVA 2: antes das duas assinaturas, a tela não mostra endereço, instruções nem vistoria: diz quando abre.
  TRAVA 3: o endereço exato e os botões Waze e Google Maps só com o endereço que a leitura dá (as duas assinaturas).
  TRAVA 4: "Como entrar" é o texto do proprietário só com as instruções liberadas; antes, a regra dos 7 dias.
  TRAVA 5: "Ao chegar" e o botão da vistoria seguem a regra do bloco da estadia (contrato ativo, até ao fim do prazo).
  TRAVA 6: a chave só liga com "on"; desligada, nenhuma ligação para a tela.
  Roda: node --test src/lib/estadia/chegada-tela.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { vistaDaChegada, hrefDaChegada, HREF_CHEGADA, TEXTOS_CHEGADA, type EntradaChegada } from "./chegada-tela.ts";
import { estadiaSequenciaAtiva } from "../flags.ts";

const ID = "6f1c2a90-1111-4222-8333-944455556666";
const AGORA = new Date("2026-12-10T15:00:00Z");
const BASE: EntradaChegada = {
  contratoId: ID,
  papel: "inquilino",
  status: "ativo",
  assinadoPorAmbos: true,
  imovelTitulo: "Casa 3 quartos, Tibery",
  inicio: "2026-12-10",
  horaEntrada: "14:00",
  endereco: { texto: "Rua das Palmeiras, 1234 · Tibery, Uberlândia (MG)", mapa: "https://www.google.com/maps/search/?api=1&query=Rua%20das%20Palmeiras%2C%201234" },
  instrucoes: { liberadas: true, texto: "", comoEntrar: "Fechadura com código. O código está no envelope da portaria." },
  prazoEntradaEm: "2026-12-12T17:00:00Z",
};
const ler = (rel: string) => fonteSemComentarios(readFileSync(new URL(rel, import.meta.url), "utf8"));

test("o caso do mockup: título, contexto, endereço com Waze e Google Maps, como entrar, ao chegar e o botão", () => {
  const v = vistaDaChegada(BASE, AGORA);
  assert.ok(v && v.estado === "aberta");
  assert.equal(v.titulo, "A sua chegada");
  assert.equal(v.voltarHref, `/dashboard/estadia/${ID}`);
  assert.equal(v.contexto, "Casa 3 quartos, Tibery · Entrada em 10/12, a partir das 14:00");
  assert.equal(v.endereco!.titulo, "Endereço completo");
  assert.equal(v.endereco!.texto, "Rua das Palmeiras, 1234 · Tibery, Uberlândia (MG)");
  assert.equal(v.endereco!.nota, "O endereço exato só aparece depois que o contrato é assinado pelas duas partes. Antes, a página do anúncio mostra só a zona.");
  assert.deepEqual(v.endereco!.botoes.map((b) => b.rotulo), ["Waze", "Google Maps"]);
  assert.equal(v.endereco!.botoes[1].href, BASE.endereco!.mapa);
  assert.equal(v.comoEntrar.titulo, "Como entrar");
  assert.equal(v.comoEntrar.texto, "Fechadura com código. O código está no envelope da portaria.");
  assert.deepEqual(v.aoChegar, {
    titulo: "Ao chegar",
    antes: "Faça a ",
    forte: "vistoria de entrada em até 48 horas",
    depois: ". É ela que registra como o imóvel estava quando você entrou.",
  });
  assert.deepEqual(v.cta, { rotulo: "Ir para a vistoria de entrada", href: `/dashboard/estadia/${ID}/conferencia/entrada` });
});

test("o contexto: sem hora, só a data; sem data, só o imóvel; hora fora do formato não entra", () => {
  assert.equal((vistaDaChegada({ ...BASE, horaEntrada: null }, AGORA) as { contexto: string }).contexto, "Casa 3 quartos, Tibery · Entrada em 10/12");
  assert.equal((vistaDaChegada({ ...BASE, horaEntrada: "14h" }, AGORA) as { contexto: string }).contexto, "Casa 3 quartos, Tibery · Entrada em 10/12");
  assert.equal((vistaDaChegada({ ...BASE, inicio: null }, AGORA) as { contexto: string }).contexto, "Casa 3 quartos, Tibery");
});

test("TRAVA 1: o proprietário não tem vista", () => {
  assert.equal(vistaDaChegada({ ...BASE, papel: "proprietario" }, AGORA), null);
});

test("TRAVA 2: antes das duas assinaturas, só o aviso de quando abre", () => {
  const v = vistaDaChegada({ ...BASE, assinadoPorAmbos: false }, AGORA);
  assert.ok(v && v.estado === "fechada");
  assert.equal(v.texto, "A sua chegada abre quando o contrato estiver assinado pelas duas partes.");
  const tudo = JSON.stringify(v);
  assert.doesNotMatch(tudo, /Palmeiras|Fechadura|vistoria|waze/i);
});

test("TRAVA 3: sem o endereço da leitura, nenhum cartão de endereço nem botão", () => {
  const v = vistaDaChegada({ ...BASE, endereco: null }, AGORA);
  assert.ok(v && v.estado === "aberta");
  assert.equal(v.endereco, null);
  const semBusca = vistaDaChegada({ ...BASE, endereco: { texto: "Rua X", mapa: "https://www.google.com/maps" } }, AGORA);
  assert.deepEqual((semBusca as { endereco: { botoes: unknown[] } }).endereco.botoes, []);
});

test("TRAVA 4: como entrar — o texto do proprietário só liberado; antes, o texto da regra; sem nada, o aviso", () => {
  const antes = vistaDaChegada({ ...BASE, instrucoes: { liberadas: false, texto: "As instruções ficam disponíveis em 03/12.", comoEntrar: "SEGREDO" } }, AGORA);
  assert.equal((antes as { comoEntrar: { texto: string } }).comoEntrar.texto, "As instruções ficam disponíveis em 03/12.");
  assert.doesNotMatch(JSON.stringify(antes), /SEGREDO/);
  const vazio = vistaDaChegada({ ...BASE, instrucoes: { liberadas: true, texto: "", comoEntrar: "  " } }, AGORA);
  assert.equal((vazio as { comoEntrar: { texto: string } }).comoEntrar.texto, "O proprietário ainda não publicou as instruções.");
  const nada = vistaDaChegada({ ...BASE, instrucoes: { liberadas: false, texto: "", comoEntrar: null } }, AGORA);
  assert.equal((nada as { comoEntrar: { texto: string } }).comoEntrar.texto, "O proprietário ainda não publicou as instruções.");
});

test("TRAVA 5: ao chegar e o botão — fora do contrato ativo, sem prazo ou depois do prazo, nada", () => {
  for (const e of [{ ...BASE, status: "pendente_assinatura" }, { ...BASE, prazoEntradaEm: null }]) {
    const v = vistaDaChegada(e, AGORA) as { aoChegar: unknown; cta: unknown };
    assert.equal(v.aoChegar, null);
    assert.equal(v.cta, null);
  }
  const depois = vistaDaChegada(BASE, new Date("2026-12-12T17:00:01Z")) as { aoChegar: unknown; cta: unknown };
  assert.equal(depois.aoChegar, null);
  assert.equal(depois.cta, null);
  const noLimite = vistaDaChegada(BASE, new Date("2026-12-12T17:00:00Z")) as { aoChegar: unknown; cta: unknown };
  assert.ok(noLimite.aoChegar && noLimite.cta, "no próprio instante do prazo ainda vale");
});

test("os textos fixos em português do Brasil (nada de 'regista')", () => {
  assert.doesNotMatch(JSON.stringify(TEXTOS_CHEGADA), /regist[ao]\b|regista/);
});

test("TRAVA 6: a chave só liga com 'on'; a ligação da estadia só com a chave, o morador e as duas assinaturas", () => {
  assert.equal(estadiaSequenciaAtiva("on"), true);
  for (const v of [undefined, "", "1", "true", "ON"]) assert.equal(estadiaSequenciaAtiva(v), false);
  assert.equal(HREF_CHEGADA(ID), `/dashboard/estadia/${ID}/chegada`);
  const p = { contratoId: ID, papel: "inquilino" as const, assinadoPorAmbos: true };
  assert.equal(hrefDaChegada(p, true), `/dashboard/estadia/${ID}/chegada`);
  assert.equal(hrefDaChegada(p, false), null);
  assert.equal(hrefDaChegada({ ...p, papel: "proprietario" }, true), null);
  assert.equal(hrefDaChegada({ ...p, assinadoPorAmbos: false }, true), null);
});

test("a rota: chave desligada é 404; o dono volta à estadia; a leitura é a da estadia e a do local", () => {
  const pagina = ler("../../app/(dashboard)/dashboard/estadia/[contratoId]/chegada/page.tsx");
  assert.match(pagina, /if \(!estadiaSequenciaAtiva\(\)\) notFound\(\)/);
  assert.match(pagina, /carregarEstadia\(contratoId\)/);
  assert.match(pagina, /localDaEstadia\(e\.imovel\.id, e\.assinadoPorAmbos\)/);
  assert.match(pagina, /if \(!vista\) redirect\(HREF_ESTADIA\(e\.id\)\)/);
  assert.match(pagina, /prazoEntradaEm: e\.periodo\.prazoEntradaEm \?\? null/);
  assert.match(pagina, /horaEntrada: e\.periodo\.checkinAfter \?\? null/);
});

test("a página da estadia liga à chegada só pela regra (hrefDaChegada com a chave)", () => {
  const pagina = ler("../../app/(dashboard)/dashboard/estadia/[contratoId]/page.tsx");
  assert.match(pagina, /hrefDaChegada\(\{ contratoId: e\.id, papel: e\.papel, assinadoPorAmbos: e\.assinadoPorAmbos \}, estadiaSequenciaAtiva\(\)\)/);
  assert.match(pagina, /data-testid="estadia-ver-chegada"/);
});

const raiz = (rel: string) => fonteSemComentarios(readFileSync(new URL(`../../../${rel}`, import.meta.url), "utf8"));

test("o protótipo do laboratório mostra o componente real com o ensaio, pela vista pura", () => {
  const lab = raiz("src/app/laboratorio/prototipos/checkin/[tela]/page.tsx");
  assert.match(lab, /if \(tela === "1"\) \{\s*const vista = vistaDaChegada\(ENSAIO_TELA1, AGORA_TELA1\)!;/);
  assert.match(lab, /<ChegadaEstadia prototipo vista=\{vista\} \/>/);
  assert.match(lab, /if \(emProducaoVercel\(\)\) notFound\(\)/);
});

test("fidelidade: as capturas da chegada refazem-se no laboratório (linhas-de-base.yml), não na máquina de quem constrói", () => {
  const wf = raiz(".github/workflows/linhas-de-base.yml");
  assert.match(wf, /so_capturas_estadia_chegada:/);
  const passo = wf.slice(wf.indexOf("- name: Refazer as capturas da chegada da estadia"), wf.indexOf("- name: Listar o que mudou"));
  assert.match(passo, /if: \$\{\{ inputs\.so_capturas_estadia_chegada \}\}/);
  assert.match(passo, /git fetch --no-tags --depth=1 origin 65c75e6b9154be0b09e91d916ecfb7ace331cd7c/);
  assert.match(passo, /npx playwright test t2541-estadia-chegada-capturas/);
  assert.match(passo, /npx playwright test t2540-estadia-chegada-fidelidade/);
  assert.match(passo, /GERAR_CAPTURAS_ESTADIA_CHEGADA: "1"/);
  assert.match(passo, /mcr\.microsoft\.com\/playwright:/);
  assert.match(wf, /&& !inputs\.so_capturas_estadia_chegada \}\}/);
  assert.match(wf, /git ls-files -m -o --exclude-standard [^\n]*docs\/capturas\/estadia-chegada/);
  const t2541 = raiz("tests/e2e/specs/t2541-estadia-chegada-capturas.spec.ts");
  assert.match(t2541, /test\.skip\(process\.env\.GERAR_CAPTURAS_ESTADIA_CHEGADA !== "1"/);
});

test("fidelidade: a t2540 tapa só os dados (o contexto e o como entrar), a 390 e 1280, e confere os textos da regra", () => {
  const spec = raiz("tests/e2e/specs/t2540-estadia-chegada-fidelidade.spec.ts");
  assert.match(spec, /return \[z\(q\("chegada-contexto"\)\), z\(q\("chegada-como-entrar"\)\)\];/);
  assert.match(spec, /toBeLessThanOrEqual\(TOLERANCIA_FIDELIDADE\)/);
  assert.match(spec, /for \(const largura of \[390, 1280\]\)/);
  assert.ok(spec.includes(TEXTOS_CHEGADA.notaEndereco));
  assert.ok(spec.includes("É ela que registra como o imóvel estava quando você entrou."));
});
