/*
  E1357 (ORDEM-DUET-2168, item 2): no Passo 10, o "Resolver" de "Vídeo do imóvel" leva ao Passo 2 COM O GRUPO DO VÍDEO
  ABERTO. Até aqui só a âncora #bloco-video na chegada (o link de Meus anúncios, 65-B) abria o grupo: o Resolver ia ao
  Passo 2 e rolava até um <details> fechado, e o bloco ficava escondido (t321, caso 5).

  Duas provas, as duas vermelhas sem a cura:
   V1 (renderização do Passo 2 REAL, src/app/.../novo/etapa-fotos.tsx): com o pedido do assistente (abrirVideo), o grupo
      "v2-grupo-video" nasce aberto; sem o pedido e sem vídeo a confirmar, segue fechado (W-1).
   V2 (a ligação no assistente): o ramo "video" do resolverItem liga um estado, e é esse estado que o <EtapaFotos> recebe
      em abrirVideo. A t321 (caso 5) é a prova de ponta a ponta.
  Roda: node --test src/components/cadastro-v2/e1357-resolver-video.render.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";

register("./render-harness/loader.mjs", import.meta.url);

const { EtapaFotos } = await import("../../app/(dashboard)/dashboard/imoveis/novo/etapa-fotos.tsx");

const nada = () => {};
const base = { photos: [], setPhotos: nada, cep: "", videoUrl: "", setVideoUrl: nada, videoArquivo: "", setVideoArquivo: nada, iaEstado: "ociosa" };
const grupoDoVideo = (props: Record<string, unknown>) => {
  const html = renderToStaticMarkup(h(EtapaFotos as never, { ...base, ...props } as never));
  const m = html.match(/<details[^>]*data-testid="v2-grupo-video"[^>]*>/);
  assert.ok(m, "o Passo 2 desenha o grupo do vídeo");
  return m[0];
};

test("V1: com o pedido do assistente (Resolver do vídeo), o grupo do vídeo do Passo 2 nasce aberto", () => {
  assert.match(grupoDoVideo({ abrirVideo: true }), /\sopen=""/);
});

test("V1 (controle W-1): sem o pedido e sem vídeo a confirmar, o grupo do vídeo fica fechado", () => {
  assert.doesNotMatch(grupoDoVideo({}), /\sopen/);
  assert.doesNotMatch(grupoDoVideo({ abrirVideo: false }), /\sopen/);
});

test("V2: o Resolver do vídeo liga o estado que o <EtapaFotos> recebe em abrirVideo", () => {
  const pagina = readFileSync("src/app/(dashboard)/dashboard/imoveis/novo/page.tsx", "utf8");
  const corpo = pagina.match(/function resolverItem\(item: ItemProntidao\) \{([\s\S]*?)\n {2}\}\n/);
  assert.ok(corpo, "o assistente tem o resolverItem");
  // ORDEM-DUET-2171 (Pista 3): a 1ª instrução do ramo, direta — nem dentro do setTimeout (abriria depois da rolagem dos
  // 400 ms, que chegaria ao bloco fechado), nem atrás de outra condição (o grupo não abriria nunca).
  const liga = corpo[1].match(/if \(item\.key === "video"\) \{\n\s*(set\w+)\(true\);\n/);
  assert.ok(liga, `o ramo "video" do resolverItem liga um estado (set…(true)) como 1ª instrução, antes da rolagem:\n${corpo[1]}`);
  const estado = pagina.match(new RegExp(`const \\[(\\w+), ${liga[1]}\\] = useState\\(false\\)`));
  assert.ok(estado, `${liga[1]} é o setter de um useState(false) do assistente`);
  const etapa = pagina.match(/<EtapaFotos\b[\s\S]*?\/?>/);
  assert.ok(etapa, "o assistente desenha o <EtapaFotos>");
  assert.match(etapa[0], new RegExp(`\\babrirVideo=\\{${estado[1]}\\}`), `o <EtapaFotos> recebe abrirVideo={${estado[1]}}`);
});
