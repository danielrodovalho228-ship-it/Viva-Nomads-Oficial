/*
  E1425, fatia 3 — as pendências do dono no Painel do proprietário (o Início do dono). Três grupos:
   • Documentos à espera de aprovação: por imóvel do dono, a regra única do documento vigente (lib/documento/vigente):
     sem aprovado, o envio mais recente pendente; com aprovado, um envio novo pendente (o aprovado continua valendo).
     Abre o editor do imóvel (a prontidão mostra o documento).
   • Mensagens por responder: conversas ATIVAS (as adiadas ficam de fora) em que a pessoa é o proprietário e a última
     mensagem é da outra parte. Abre a conversa.
   • Anúncios pausados: properties.status = 'paused', com o motivo da pausa (64-B). Abre Meus imóveis.
  Falha de leitura → "sem leitura", nunca "nada pendente". Mensagens não lidas (null) → só esse grupo diz "sem leitura".
  Roda: node --test src/lib/painel/e1425-pendencias-dono.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { criarBanco } from "../testes/banco-falso.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { TEXTO_NOVO_EM_ANALISE } from "../documento/vigente.ts";
import { PAUSA_TEXTO } from "../anuncio/pausa.ts";
import {
  GRUPOS_PENDENCIAS,
  pendenciasDoDono,
  type ConversaPendencias,
  type EntradaPendencias,
  type PendenciasDoDono,
} from "./pendencias-dono.ts";

register("./e1425-harness/loader.mjs", import.meta.url);
const { entradaPendenciasDoDono, lerPendenciasDoDono } = await import("../data/pendencias-dono.ts");
const { PendenciasDono } = await import("../../components/painel/pendencias-dono.tsx");

const G = globalThis as { __e1425Sessao?: unknown; __e1425Admin?: unknown };
const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(`../../${p}`, import.meta.url), "utf8"));

const entrada = (e: Partial<EntradaPendencias> = {}): EntradaPendencias => ({
  imoveis: [
    { id: "p1", titulo: "Casa Azul", status: "active", pausaMotivo: null },
    { id: "p2", titulo: "Apto Sol", status: "active", pausaMotivo: null },
  ],
  documentos: [],
  ...e,
});
const conversa = (id: string, extra: Partial<ConversaPendencias> = {}): ConversaPendencias => ({
  id,
  name: "Ana",
  property: "Casa Azul",
  papel: "proprietario",
  messages: [{ from: "me" }, { from: "them" }],
  ...extra,
});
const pronto = (p: PendenciasDoDono) => {
  assert.equal(p.estado, "pronto");
  return (p as Extract<PendenciasDoDono, { estado: "pronto" }>).grupos;
};

// ── Grupos ──────────────────────────────────────────────────────────────────────────────────────────────────────────

test("os três grupos, nesta ordem", () => {
  // Asserção alterada (conformidade com o mockup de 11/12): o nome do grupo do documento é o do mockup.
  assert.deepEqual(GRUPOS_PENDENCIAS.map((g) => [g.id, g.titulo]), [
    ["documentos", "Documentos do imóvel por aprovar"],
    ["mensagens", "Mensagens por responder"],
    ["pausados", "Anúncios pausados"],
  ]);
});

// ── Documentos ──────────────────────────────────────────────────────────────────────────────────────────────────────

test("documento: sem aprovado, o envio mais recente pendente é pendência; abre o editor do imóvel", () => {
  const g = pronto(
    pendenciasDoDono(entrada({ documentos: [{ propertyId: "p1", status: "pending" }, { propertyId: "p1", status: "rejected" }] }), []),
  );
  assert.deepEqual(g.documentos, [
    { id: "documento-p1", rotulo: "Documento do imóvel em análise", imovel: "Casa Azul", detalhe: "A Viva está conferindo o documento. Até ser aprovado, o anúncio não vai ao ar e o imóvel não recebe avisos de pedidos.", href: "/dashboard/imoveis/p1/editar" },
  ]);
});

test("documento: com aprovado vigente, só um envio NOVO pendente conta, e a linha diz que o aprovado continua valendo", () => {
  const novo = pronto(
    pendenciasDoDono(entrada({ documentos: [{ propertyId: "p1", status: "pending" }, { propertyId: "p1", status: "approved" }] }), []),
  );
  assert.equal(novo.documentos.length, 1);
  assert.equal(novo.documentos[0].detalhe, TEXTO_NOVO_EM_ANALISE);
  const velho = pronto(
    pendenciasDoDono(entrada({ documentos: [{ propertyId: "p1", status: "approved" }, { propertyId: "p1", status: "pending" }] }), []),
  );
  assert.deepEqual(velho.documentos, [], "pendente mais antigo que o aprovado não espera nada");
  const recusado = pronto(
    pendenciasDoDono(entrada({ documentos: [{ propertyId: "p1", status: "rejected" }, { propertyId: "p1", status: "approved" }] }), []),
  );
  assert.deepEqual(recusado.documentos, [], "envio novo recusado: o aprovado segue e nada espera aprovação");
});

test("documento: recusado, nenhum ou aprovado não é 'à espera'; documento de imóvel que não é do dono ou sem imóvel fica de fora", () => {
  for (const status of ["rejected", "none", "approved", null, "outro"]) {
    assert.deepEqual(pronto(pendenciasDoDono(entrada({ documentos: [{ propertyId: "p1", status }] }), [])).documentos, [], String(status));
  }
  const g = pronto(
    pendenciasDoDono(entrada({ documentos: [{ propertyId: "p9", status: "pending" }, { propertyId: null, status: "pending" }] }), []),
  );
  assert.deepEqual(g.documentos, []);
});

test("documento: um por imóvel, na ordem dos imóveis; imóvel sem título vira 'Imóvel'", () => {
  const g = pronto(
    pendenciasDoDono(
      entrada({
        imoveis: [
          { id: "p1", titulo: "", status: "active", pausaMotivo: null },
          { id: "p2", titulo: "Apto Sol", status: "draft", pausaMotivo: null },
        ],
        documentos: [{ propertyId: "p2", status: "pending" }, { propertyId: "p1", status: "pending" }, { propertyId: "p1", status: "pending" }],
      }),
      [],
    ),
  );
  assert.deepEqual(g.documentos.map((l) => [l.id, l.imovel]), [["documento-p1", "Imóvel"], ["documento-p2", "Apto Sol"]]);
});

// ── Mensagens ───────────────────────────────────────────────────────────────────────────────────────────────────────

test("mensagens: conversa de proprietário com a última mensagem da outra parte; abre a conversa", () => {
  const g = pronto(pendenciasDoDono(entrada(), [conversa("k1")]));
  assert.deepEqual(g.mensagens, [
    { id: "mensagem-k1", rotulo: "Mensagem por responder", imovel: "Casa Azul", detalhe: "Ana", href: "/dashboard/mensagens?conversa=k1" },
  ]);
});

test("mensagens: respondida, sem mensagens, de morador, de parceiros ou da Viva não é pendência do dono", () => {
  const g = pronto(
    pendenciasDoDono(entrada(), [
      conversa("k1", { messages: [{ from: "them" }, { from: "me" }] }),
      conversa("k2", { messages: [] }),
      conversa("k3", { papel: "inquilino" }),
      conversa("k4", { papel: "parceiros" }),
      conversa("k5", { papel: "suporte" }),
      conversa("k6", { papel: undefined }),
    ]),
  );
  assert.deepEqual(g.mensagens, []);
});

test("mensagens: conversa sem imóvel nem nome não inventa — 'Imóvel' e 'Conversa'", () => {
  const g = pronto(pendenciasDoDono(entrada(), [conversa("k1", { property: "", name: "" })]));
  assert.equal(g.mensagens?.[0].imovel, "Imóvel");
  assert.equal(g.mensagens?.[0].detalhe, "Conversa");
  const brancos = pronto(pendenciasDoDono(entrada(), [conversa("k2", { property: "  ", name: " " })]));
  assert.deepEqual([brancos.mensagens?.[0].imovel, brancos.mensagens?.[0].detalhe], ["Imóvel", "Conversa"], "só espaços também não é nome");
});

test("mensagens não lidas (null): só esse grupo fica sem leitura; os outros seguem", () => {
  const p = pendenciasDoDono(entrada({ documentos: [{ propertyId: "p1", status: "pending" }] }), null);
  const g = pronto(p);
  assert.equal(g.mensagens, null);
  assert.equal(g.documentos.length, 1);
});

// ── Anúncios pausados ───────────────────────────────────────────────────────────────────────────────────────────────

test("pausados: status 'paused' com o motivo da pausa; abre Meus imóveis", () => {
  const g = pronto(
    pendenciasDoDono(
      entrada({
        imoveis: [
          { id: "p1", titulo: "Casa Azul", status: "paused", pausaMotivo: "dono" },
          { id: "p2", titulo: "Apto Sol", status: "paused", pausaMotivo: "conforto" },
          { id: "p3", titulo: "Loft", status: "paused", pausaMotivo: null },
          { id: "p4", titulo: "Ativo", status: "active", pausaMotivo: "dono" },
          { id: "p5", titulo: "Rascunho", status: "draft", pausaMotivo: null },
        ],
      }),
      [],
    ),
  );
  assert.deepEqual(g.pausados, [
    { id: "pausado-p1", rotulo: "Anúncio pausado", imovel: "Casa Azul", detalhe: PAUSA_TEXTO.dono.motivo, href: "/dashboard/imoveis" },
    { id: "pausado-p2", rotulo: "Anúncio pausado", imovel: "Apto Sol", detalhe: PAUSA_TEXTO.conforto.motivo, href: "/dashboard/imoveis" },
    { id: "pausado-p3", rotulo: "Anúncio pausado", imovel: "Loft", detalhe: PAUSA_TEXTO.admin.motivo, href: "/dashboard/imoveis" },
  ]);
});

// ── O leitor ────────────────────────────────────────────────────────────────────────────────────────────────────────

const DONO = "11111111-1111-4111-8111-111111111111";
const OUTRO = "22222222-2222-4222-8222-222222222222";

function bancoBase() {
  return criarBanco({
    properties: [
      { id: "p1", owner_id: DONO, title: "Casa Azul", status: "paused", pausa_motivo: "dono" },
      { id: "p2", owner_id: DONO, title: "Apto Sol", status: "active", pausa_motivo: null },
      { id: "p9", owner_id: OUTRO, title: "Do outro", status: "paused", pausa_motivo: "admin" },
    ],
    qualification_checklists: [
      { id: "q1", owner_id: DONO, property_id: "p2", document_status: "approved", created_at: "2026-10-01T10:00:00Z" },
      { id: "q2", owner_id: DONO, property_id: "p2", document_status: "pending", created_at: "2026-12-01T10:00:00Z" },
      { id: "q9", owner_id: OUTRO, property_id: "p9", document_status: "pending", created_at: "2026-12-01T10:00:00Z" },
    ],
  });
}
const sessao = (id: string | null) => ({ auth: { getUser: async () => ({ data: { user: id ? { id } : null }, error: null }) } });

test("leitor: só o que é do dono, documentos do mais recente para o mais antigo", async () => {
  const e = await entradaPendenciasDoDono(bancoBase().admin as never, DONO);
  assert.deepEqual(e.imoveis.map((i) => [i.id, i.status, i.pausaMotivo]).sort(), [
    ["p1", "paused", "dono"],
    ["p2", "active", null],
  ]);
  assert.deepEqual(e.documentos, [
    { propertyId: "p2", status: "pending" },
    { propertyId: "p2", status: "approved" },
  ]);
  const g = pronto(pendenciasDoDono(e, []));
  assert.deepEqual([g.documentos.map((l) => l.id), g.pausados.map((l) => l.id)], [["documento-p2"], ["pausado-p1"]]);
});

test("leitor: dono sem imóvel não pede mais nada; falha de qualquer tabela LANÇA", async () => {
  const b = bancoBase();
  b.falhas.add("qualification_checklists:select");
  assert.deepEqual(await entradaPendenciasDoDono(b.admin as never, "33333333-3333-4333-8333-333333333333"), { imoveis: [], documentos: [] });
  for (const t of ["properties", "qualification_checklists"]) {
    const f = bancoBase();
    f.falhas.add(`${t}:select`);
    await assert.rejects(entradaPendenciasDoDono(f.admin as never, DONO), /pendências/, t);
  }
});

test("lerPendenciasDoDono: o dono vem da sessão; sem sessão, nada; sem cliente de serviço, LANÇA; as conversas passam", async () => {
  G.__e1425Admin = bancoBase().admin;
  G.__e1425Sessao = sessao(DONO);
  const p = await lerPendenciasDoDono([conversa("k1")]);
  assert.equal(p?.estado, "pronto");
  assert.deepEqual(p && p.estado === "pronto" && p.grupos.mensagens?.map((l) => l.id), ["mensagem-k1"]);
  const semMsg = await lerPendenciasDoDono(null);
  assert.equal(semMsg && semMsg.estado === "pronto" && semMsg.grupos.mensagens, null);
  G.__e1425Sessao = sessao(OUTRO);
  const outro = await lerPendenciasDoDono([]);
  assert.deepEqual(outro && outro.estado === "pronto" && outro.grupos.pausados.map((l) => l.id), ["pausado-p9"]);
  G.__e1425Sessao = sessao(null);
  assert.equal(await lerPendenciasDoDono([]), null);
  G.__e1425Sessao = sessao(DONO);
  G.__e1425Admin = null;
  await assert.rejects(lerPendenciasDoDono([]));
});

// ── O bloco desenhado ───────────────────────────────────────────────────────────────────────────────────────────────

const desenhar = (pendencias: PendenciasDoDono | null) => renderToStaticMarkup(h(PendenciasDono, { pendencias }));
const cheio = () =>
  pendenciasDoDono(
    entrada({
      imoveis: [
        { id: "p1", titulo: "Casa Azul", status: "active", pausaMotivo: null },
        { id: "p2", titulo: "Apto Sol", status: "paused", pausaMotivo: "dono" },
      ],
      documentos: [{ propertyId: "p1", status: "pending" }],
    }),
    [conversa("k1")],
  );

test("desenho: título, os três grupos na ordem, cada linha um link para o sítio certo", () => {
  const html = desenhar(cheio());
  assert.match(html, /data-testid="pendencias-dono"/);
  // Asserção alterada (conformidade com o mockup de 11/12): o título do bloco é "O que está pendente".
  assert.match(html, />O que está pendente</);
  const pos = GRUPOS_PENDENCIAS.map((g) => html.indexOf(`data-grupo="${g.id}"`));
  assert.ok(pos.every((x) => x > -1) && pos.every((x, i) => i === 0 || x > pos[i - 1]), html);
  for (const href of ["/dashboard/imoveis/p1/editar", "/dashboard/mensagens\\?conversa=k1", "/dashboard/imoveis"]) assert.match(html, new RegExp(`href="${href}"`), href);
  assert.match(html, /Documento do imóvel em análise/);
  assert.match(html, /Mensagem por responder/);
  assert.match(html, /Anúncio pausado/);
  assert.match(html, /Você pausou este anúncio\./);
});

test("desenho: grupo vazio diz que não há nada; tudo vazio, uma frase só", () => {
  const umaMsg = desenhar(pendenciasDoDono(entrada(), [conversa("k1")]));
  assert.match(umaMsg, /Nenhum documento do imóvel por aprovar\./);
  assert.match(umaMsg, /Nenhum anúncio pausado\./);
  const vazio = desenhar(pendenciasDoDono(entrada(), []));
  assert.match(vazio, /data-testid="pendencias-vazio"/);
  assert.ok(!/data-grupo=/.test(vazio), "sem nada, nenhum grupo");
});

test("desenho: mensagens sem leitura dizem isso (nunca 'nenhuma'), e 'tudo vazio' não se afirma", () => {
  const html = desenhar(pendenciasDoDono(entrada(), null));
  assert.match(html, /data-testid="pendencias-mensagens-sem-leitura"/);
  assert.ok(!/Nenhuma mensagem por responder|pendencias-vazio/.test(html), html);
});

test("desenho: sem leitura, o aviso (nunca 'nada pendente'); null não desenha", () => {
  const html = desenhar({ estado: "sem_leitura" });
  assert.match(html, /role="status"/);
  assert.match(html, /data-testid="pendencias-sem-leitura"/);
  assert.ok(!/pendencias-vazio|Nenhum/.test(html));
  assert.equal(desenhar(null), "");
});

test("cerca: nada no bloco diz 'recebido' nem escreve valor em reais", () => {
  const fontes = ["lib/painel/pendencias-dono.ts", "lib/data/pendencias-dono.ts", "components/painel/pendencias-dono.tsx"].map(ler).join("\n");
  assert.doesNotMatch(fontes, /recebid/i);
  assert.doesNotMatch(fontes, /R\$/);
  assert.doesNotMatch(desenhar(cheio()), /recebid|R\$/i);
});

// ── O Início do dono ────────────────────────────────────────────────────────────────────────────────────────────────

test("o bloco mora no Início do dono, lido no servidor só para quem tem imóvel, com as conversas ATIVAS; a falha vira 'sem leitura'", () => {
  const dados = ler("app/(dashboard)/dashboard/inicio-dados.tsx");
  assert.match(dados, /imoveisDono\.length\s*\?\s*comLimite\(lerPendenciasDoDono\(conversas \? separarAdiadas\(conversas\)\.ativas : null\)/);
  assert.match(dados, /\.catch\(\(\): PendenciasDoDono => \(\{ estado: "sem_leitura" \}\)\)/);
  assert.match(dados, /dinheiro,\s*proximos,\s*pendencias,\s*\};/);
  assert.match(ler("components/painel/inicio-dono.tsx"), /<PendenciasDono pendencias=\{pendencias\} \/>/);
  assert.match(ler("app/(dashboard)/dashboard/visao-geral-client.tsx"), /pendencias=\{inicioDono\.pendencias\}/);
});
