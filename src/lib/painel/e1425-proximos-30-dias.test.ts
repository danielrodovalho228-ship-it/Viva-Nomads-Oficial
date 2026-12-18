/*
  E1425, fatia 2 — o bloco "Próximos 30 dias" do Painel do proprietário (o Início do dono). Quatro grupos:
   • Chegadas e Saídas: dos contratos em vigor ou a começar, assinados pelas duas partes, pelos blocos FIRMES (sem os
     de renovação à espera de aceite ou recusados). A saída é o dia seguinte à última noite (E1089). Abrem a estadia.
   • Visitas: só as CONFIRMADAS (com horário confirmado), no dia e hora de Brasília; abrem o detalhe da visita. As
     visitas de avaliação confirmadas entram pela regra única (visitasNaAgendaDoDono) e abrem a avaliação do imóvel.
   • Contratos a terminar sem renovação: o fim firme cai na janela; abre a renovação na página do contrato. Renovação
     proposta e ainda sem os dois aceites não é renovação marcada (a linha diz isso).
  Janela: hoje e os 29 dias seguintes (30 dias, horário de Brasília). Falha de leitura → "sem leitura", nunca "nada".
  Roda: node --test src/lib/painel/e1425-proximos-30-dias.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { criarBanco } from "../testes/banco-falso.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { GRUPOS_PROXIMOS, janelaDe, proximos30Dias, type ContratoProximos, type EntradaProximos } from "./proximos-30-dias.ts";

register("./e1425-harness/loader.mjs", import.meta.url);
const { entradaProximosDoDono, lerProximos30Dias } = await import("../data/proximos-30-dias.ts");
const { ProximosTrintaDias } = await import("../../components/painel/proximos-30-dias.tsx");

const G = globalThis as { __e1425Sessao?: unknown; __e1425Admin?: unknown };
const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(`../../${p}`, import.meta.url), "utf8"));
const HOJE = "2027-01-10";

const contrato = (id: string, extra: Partial<ContratoProximos> = {}): ContratoProximos => ({
  id,
  propertyId: "p1",
  status: "ativo",
  assinadoPelasDuas: true,
  blocos: [{ inicio: "2027-01-15", fim: "2027-02-01", status: "ativo" }],
  ...extra,
});
const entrada = (e: Partial<EntradaProximos> = {}): EntradaProximos => ({ imoveis: [{ id: "p1", titulo: "Casa Azul" }, { id: "p2", titulo: "Apto Sol" }], contratos: [], visitas: [], avaliacoes: [], ...e });
const pronto = (p: ReturnType<typeof proximos30Dias>) => {
  assert.equal(p.estado, "pronto");
  return (p as Extract<typeof p, { estado: "pronto" }>).grupos;
};

// ── Janela e grupos ─────────────────────────────────────────────────────────────────────────────────────────────────

test("a janela: hoje e os 29 dias seguintes; os quatro grupos, nesta ordem", () => {
  assert.deepEqual(janelaDe(HOJE), { de: "2027-01-10", ate: "2027-02-08" });
  assert.deepEqual(janelaDe("2027-12-20"), { de: "2027-12-20", ate: "2028-01-18" }, "vira o ano");
  assert.deepEqual(GRUPOS_PROXIMOS.map((g) => [g.id, g.titulo]), [
    ["chegadas", "Chegadas"],
    ["saidas", "Saídas"],
    // Asserção alterada (conformidade com o mockup de 11/12): "Visitas marcadas", o nome do mockup.
    ["visitas", "Visitas marcadas"],
    ["a_terminar", "Contratos a terminar sem renovação"],
  ]);
});

// ── Chegadas e saídas ───────────────────────────────────────────────────────────────────────────────────────────────

test("chegada no 1º dia firme e saída no dia seguinte à última noite firme, as duas a abrir a estadia", () => {
  const g = pronto(proximos30Dias(entrada({ contratos: [contrato("c1")] }), HOJE));
  assert.deepEqual(g.chegadas.map((l) => [l.dia, l.imovel, l.href]), [["2027-01-15", "Casa Azul", "/dashboard/estadia/c1"]]);
  assert.deepEqual(g.saidas.map((l) => [l.dia, l.imovel, l.href]), [["2027-02-02", "Casa Azul", "/dashboard/estadia/c1"]]);
});

test("contrato de vários blocos firmes: chega no 1º dia do 1º bloco e sai depois do último", () => {
  const blocos = [
    { inicio: "2027-02-02", fim: "2027-02-05", status: "agendado" },
    { inicio: "2027-01-15", fim: "2027-02-01", status: "ativo" },
  ];
  const g = pronto(proximos30Dias(entrada({ contratos: [contrato("c1", { blocos })] }), HOJE));
  assert.deepEqual([g.chegadas.map((l) => l.dia), g.saidas.map((l) => l.dia)], [["2027-01-15"], ["2027-02-06"]]);
});

test("as pontas da janela: hoje entra, o 30º dia entra, o 31º não, ontem não", () => {
  const c = (id: string, inicio: string) => contrato(id, { blocos: [{ inicio, fim: "2027-06-01", status: "ativo" }] });
  const g = pronto(proximos30Dias(entrada({ contratos: [c("hoje", "2027-01-10"), c("d30", "2027-02-08"), c("d31", "2027-02-09"), c("ontem", "2027-01-09")] }), HOJE));
  assert.deepEqual(g.chegadas.map((l) => l.id).sort(), ["chegada-d30", "chegada-hoje"]);
});

test("renovação à espera de aceite ou recusada não mexe na saída; a aceite (agendado) adia-a", () => {
  const blocos = [
    { inicio: "2027-01-01", fim: "2027-01-30", status: "ativo" },
    { inicio: "2027-01-31", fim: "2027-03-01", status: "pendente_aceite" },
  ];
  const pendente = pronto(proximos30Dias(entrada({ contratos: [contrato("c1", { blocos })] }), HOJE));
  assert.deepEqual(pendente.saidas.map((l) => l.dia), ["2027-01-31"]);
  const recusada = pronto(proximos30Dias(entrada({ contratos: [contrato("c1", { blocos: [blocos[0], { ...blocos[1], status: "nao_aceito" }] })] }), HOJE));
  assert.deepEqual(recusada.saidas.map((l) => l.dia), ["2027-01-31"]);
  const aceite = pronto(proximos30Dias(entrada({ contratos: [contrato("c1", { blocos: [blocos[0], { ...blocos[1], status: "agendado" }] })] }), HOJE));
  assert.deepEqual([aceite.saidas.length, aceite.a_terminar.length], [0, 0], "a saída passou para 02/03, fora da janela");
});

test("só contratos em vigor ou a começar, assinados pelas duas partes, de imóveis do dono", () => {
  const fora = [
    contrato("cancelado", { status: "cancelado" }),
    contrato("concluido", { status: "concluido" }),
    contrato("so-dono-assinou", { assinadoPelasDuas: false }),
    contrato("outro-dono", { propertyId: "p9" }),
    contrato("sem-bloco-firme", { blocos: [{ inicio: "2027-01-15", fim: "2027-02-01", status: "pendente_aceite" }] }),
  ];
  const g = pronto(proximos30Dias(entrada({ contratos: fora }), HOJE));
  for (const id of ["chegadas", "saidas", "visitas", "a_terminar"] as const) assert.deepEqual(g[id], [], id);
});

// ── Contratos a terminar ────────────────────────────────────────────────────────────────────────────────────────────

test("a terminar: o fim firme na janela abre a renovação do contrato; diz se há renovação à espera de aceite", () => {
  const semNada = pronto(proximos30Dias(entrada({ contratos: [contrato("c1")] }), HOJE));
  assert.deepEqual(semNada.a_terminar.map((l) => [l.dia, l.href, l.detalhe]), [["2027-02-02", "/dashboard/contratos/c1#renovar", "Sem renovação marcada"]]);
  const pendente = pronto(
    proximos30Dias(entrada({ contratos: [contrato("c1", { blocos: [{ inicio: "2027-01-01", fim: "2027-01-30", status: "ativo" }, { inicio: "2027-01-31", fim: "2027-03-01", status: "pendente_aceite" }] })] }), HOJE),
  );
  // Asserção alterada (coordenador, 15/12: o verificador de português proíbe "à espera"; o texto diz "aguardando").
  assert.equal(pendente.a_terminar[0].detalhe, "Renovação proposta, aguardando o aceite das duas partes");
  const longe = pronto(proximos30Dias(entrada({ contratos: [contrato("c1", { blocos: [{ inicio: "2027-01-01", fim: "2027-05-01", status: "ativo" }] })] }), HOJE));
  assert.deepEqual(longe.a_terminar, [], "termina fora da janela");
});

// ── Visitas ─────────────────────────────────────────────────────────────────────────────────────────────────────────

test("visitas: só as confirmadas, no dia e na hora de Brasília, a abrir o detalhe da visita", () => {
  const g = pronto(
    proximos30Dias(
      entrada({
        visitas: [
          { id: "v1", propertyId: "p2", modalidade: "presencial", status: "confirmado", horarioConfirmado: "2027-01-12T17:30:00Z" },
          { id: "v2", propertyId: "p1", modalidade: "video", status: "confirmado", horarioConfirmado: "2027-01-11T02:00:00Z" },
          { id: "pedido", propertyId: "p1", modalidade: "video", status: "pedido", horarioConfirmado: "2027-01-12T17:30:00Z" },
          { id: "remarcar", propertyId: "p1", modalidade: "video", status: "remarcar", horarioConfirmado: "2027-01-12T17:30:00Z" },
          { id: "sem-hora", propertyId: "p1", modalidade: "video", status: "confirmado", horarioConfirmado: null },
          { id: "outro-dono", propertyId: "p9", modalidade: "video", status: "confirmado", horarioConfirmado: "2027-01-12T17:30:00Z" },
          { id: "longe", propertyId: "p1", modalidade: "video", status: "confirmado", horarioConfirmado: "2027-03-12T17:30:00Z" },
        ],
      }),
      HOJE,
    ),
  );
  assert.deepEqual(
    g.visitas.map((l) => [l.dia, l.hora, l.rotulo, l.imovel, l.href]),
    [
      ["2027-01-10", "23:00", "Visita por vídeo", "Casa Azul", "/dashboard/visitas/v2"],
      ["2027-01-12", "14:30", "Visita presencial", "Apto Sol", "/dashboard/visitas/v1"],
    ],
  );
});

test("visita de avaliação confirmada entra pela regra única e abre a avaliação do imóvel; a não confirmada não", () => {
  const g = pronto(
    proximos30Dias(
      entrada({
        avaliacoes: [
          { id: "a1", property_id: "p1", status: "agendado", agendado_para: "2027-01-20T13:00:00Z" },
          { id: "a2", property_id: "p1", status: "pedido", agendado_para: "2027-01-21T13:00:00Z" },
        ],
      }),
      HOJE,
    ),
  );
  assert.deepEqual(g.visitas.map((l) => [l.dia, l.hora, l.rotulo, l.href]), [["2027-01-20", "10:00", "Visita de avaliação", "/dashboard/imoveis/p1/nivel#avaliacao"]]);
});

test("visitas do mesmo dia em ordem de hora (antes do nome do imóvel)", () => {
  const g = pronto(
    proximos30Dias(
      entrada({
        visitas: [
          { id: "tarde", propertyId: "p2", modalidade: "video", status: "confirmado", horarioConfirmado: "2027-01-12T19:00:00Z" },
          { id: "manha", propertyId: "p1", modalidade: "video", status: "confirmado", horarioConfirmado: "2027-01-12T12:00:00Z" },
        ],
      }),
      HOJE,
    ),
  );
  assert.deepEqual(g.visitas.map((l) => l.id), ["visita-manha", "visita-tarde"]);
});

test("cada grupo em ordem de data (e hora); imóvel sem título vira 'Imóvel'", () => {
  const g = pronto(
    proximos30Dias(
      entrada({
        imoveis: [{ id: "p1", titulo: "" }],
        contratos: [
          contrato("tarde", { blocos: [{ inicio: "2027-01-20", fim: "2027-05-01", status: "ativo" }] }),
          contrato("cedo", { blocos: [{ inicio: "2027-01-12", fim: "2027-05-01", status: "ativo" }] }),
        ],
      }),
      HOJE,
    ),
  );
  assert.deepEqual(g.chegadas.map((l) => [l.id, l.imovel]), [["chegada-cedo", "Imóvel"], ["chegada-tarde", "Imóvel"]]);
});

// ── O leitor (banco falso) ──────────────────────────────────────────────────────────────────────────────────────────

const DONO = "11111111-1111-4111-8111-111111111111";
const OUTRO = "22222222-2222-4222-8222-222222222222";
const assinado = { assinado_proprietario_em: "2026-12-01T10:00:00Z", assinado_inquilino_em: "2026-12-01T11:00:00Z" };

function bancoBase() {
  return criarBanco({
    properties: [
      { id: "p1", owner_id: DONO, title: "Casa Azul" },
      { id: "p9", owner_id: OUTRO, title: "Do outro" },
    ],
    contratos: [
      { id: "c1", property_id: "p1", status: "ativo", ...assinado },
      { id: "c2", property_id: "p1", status: "ativo", assinado_proprietario_em: "2026-12-01T10:00:00Z", assinado_inquilino_em: null },
      { id: "c3", property_id: "p1", status: "cancelado", ...assinado },
      { id: "c9", property_id: "p9", status: "ativo", ...assinado },
    ],
    contrato_blocos: [
      { id: "b1", contrato_id: "c1", inicio: "2027-01-15", fim: "2027-02-01", status: "ativo" },
      { id: "b1r", contrato_id: "c1", inicio: "2027-02-02", fim: "2027-03-01", status: "pendente_aceite" },
      { id: "b2", contrato_id: "c2", inicio: "2027-01-16", fim: "2027-02-01", status: "ativo" },
      { id: "b9", contrato_id: "c9", inicio: "2027-01-15", fim: "2027-02-01", status: "ativo" },
    ],
    visitas_video: [
      { id: "v1", owner_id: DONO, property_id: "p1", modalidade: "presencial", status: "confirmado", horario_confirmado: "2027-01-12T17:30:00Z" },
      { id: "v2", owner_id: DONO, property_id: "p1", modalidade: "video", status: "pedido", horario_confirmado: null },
      { id: "v9", owner_id: OUTRO, property_id: "p9", modalidade: "video", status: "confirmado", horario_confirmado: "2027-01-12T17:30:00Z" },
    ],
    vistoria_pedidos: [
      { id: "a1", property_id: "p1", status: "agendado", agendado_para: "2027-01-20T13:00:00Z" },
      { id: "a9", property_id: "p9", status: "agendado", agendado_para: "2027-01-20T13:00:00Z" },
    ],
  });
}
const sessao = (id: string | null) => ({ auth: { getUser: async () => ({ data: { user: id ? { id } : null }, error: null }) } });

test("leitor: só o que é do dono, com os estados dos blocos e as assinaturas", async () => {
  const e = await entradaProximosDoDono(bancoBase().admin as never, DONO);
  assert.deepEqual(e.imoveis, [{ id: "p1", titulo: "Casa Azul" }]);
  assert.deepEqual(e.contratos.map((c) => [c.id, c.assinadoPelasDuas, c.blocos.map((b) => b.status)]).sort(), [
    ["c1", true, ["ativo", "pendente_aceite"]],
    ["c2", false, ["ativo"]],
  ]);
  assert.deepEqual(e.visitas.map((v) => [v.id, v.status, v.horarioConfirmado]), [["v1", "confirmado", "2027-01-12T17:30:00Z"]]);
  assert.deepEqual(e.avaliacoes.map((a) => a.id), ["a1"]);
  const g = pronto(proximos30Dias(e, HOJE));
  assert.deepEqual(
    [g.chegadas.length, g.saidas.length, g.visitas.length, g.a_terminar.length, g.a_terminar[0]?.detalhe],
    // Asserção alterada (coordenador, 15/12: o verificador de português proíbe "à espera"; o texto diz "aguardando").
    [1, 1, 2, 1, "Renovação proposta, aguardando o aceite das duas partes"],
  );
});

test("leitor: dono sem imóvel não pede mais nada; falha de qualquer tabela LANÇA", async () => {
  const b = bancoBase();
  b.falhas.add("contratos:select");
  assert.deepEqual(await entradaProximosDoDono(b.admin as never, "33333333-3333-4333-8333-333333333333"), { imoveis: [], contratos: [], visitas: [], avaliacoes: [] });
  for (const t of ["properties", "contratos", "contrato_blocos", "visitas_video", "vistoria_pedidos"]) {
    const f = bancoBase();
    f.falhas.add(`${t}:select`);
    await assert.rejects(entradaProximosDoDono(f.admin as never, DONO), /próximos 30 dias/, t);
  }
});

test("lerProximos30Dias: o dono vem da sessão; sem sessão, nada; sem cliente de serviço, LANÇA", async () => {
  G.__e1425Admin = bancoBase().admin;
  G.__e1425Sessao = sessao(DONO);
  const agora = new Date("2027-01-10T15:00:00Z");
  const p = await lerProximos30Dias(agora);
  assert.equal(p?.estado, "pronto");
  assert.equal(p && p.estado === "pronto" && p.grupos.visitas.length, 2);
  G.__e1425Sessao = sessao(OUTRO);
  const outro = await lerProximos30Dias(agora);
  assert.deepEqual(outro && outro.estado === "pronto" && outro.grupos.chegadas.map((l) => l.id), ["chegada-c9"]);
  G.__e1425Sessao = sessao(null);
  assert.equal(await lerProximos30Dias(agora), null);
  G.__e1425Sessao = sessao(DONO);
  G.__e1425Admin = null;
  await assert.rejects(lerProximos30Dias(agora));
});

test("lerProximos30Dias: 'hoje' é o dia de Brasília (23h de dia 9 em Brasília ainda é dia 9)", async () => {
  G.__e1425Admin = bancoBase().admin;
  G.__e1425Sessao = sessao(DONO);
  const p = await lerProximos30Dias(new Date("2027-01-10T02:00:00Z"));
  assert.deepEqual(p && p.estado === "pronto" && p.janela, { de: "2027-01-09", ate: "2027-02-07" });
});

// ── O bloco desenhado ───────────────────────────────────────────────────────────────────────────────────────────────

const desenhar = (proximos: Parameters<typeof ProximosTrintaDias>[0]["proximos"]) => renderToStaticMarkup(h(ProximosTrintaDias, { proximos }));

test("desenho: título, os quatro grupos na ordem, cada linha um link para o sítio certo, com data e hora", () => {
  const p = proximos30Dias(
    entrada({
      contratos: [contrato("c1")],
      visitas: [{ id: "v1", propertyId: "p2", modalidade: "presencial", status: "confirmado", horarioConfirmado: "2027-01-12T17:30:00Z" }],
    }),
    HOJE,
  );
  const html = desenhar(p);
  assert.match(html, /data-testid="proximos-30-dias"/);
  assert.match(html, />Próximos 30 dias</);
  const pos = GRUPOS_PROXIMOS.map((g) => html.indexOf(`data-grupo="${g.id}"`));
  assert.ok(pos.every((x) => x > -1) && pos.every((x, i) => i === 0 || x > pos[i - 1]), html);
  for (const href of ["/dashboard/estadia/c1", "/dashboard/visitas/v1", "/dashboard/contratos/c1#renovar"]) assert.match(html, new RegExp(`href="${href}"`), href);
  assert.match(html, /15\/01/);
  assert.match(html, /14:30/);
  assert.match(html, /Sem renovação marcada/);
});

test("desenho: grupo vazio diz que não há nada; tudo vazio, uma frase só", () => {
  const umaVisita = desenhar(proximos30Dias(entrada({ visitas: [{ id: "v1", propertyId: "p1", modalidade: "video", status: "confirmado", horarioConfirmado: "2027-01-12T17:30:00Z" }] }), HOJE));
  assert.match(umaVisita, /Nenhuma chegada nestes 30 dias\./);
  const vazio = desenhar(proximos30Dias(entrada(), HOJE));
  assert.match(vazio, /data-testid="proximos-vazio"/);
  assert.ok(!/data-grupo=/.test(vazio), "sem nada, nenhum grupo");
});

test("desenho: sem leitura, o aviso (nunca 'nada marcado'); null não desenha", () => {
  const html = desenhar({ estado: "sem_leitura" });
  assert.match(html, /role="status"/);
  assert.match(html, /data-testid="proximos-sem-leitura"/);
  assert.ok(!/proximos-vazio|Nenhuma/.test(html));
  assert.equal(desenhar(null), "");
});

// ── O Início do dono ────────────────────────────────────────────────────────────────────────────────────────────────

test("o bloco mora no Início do dono, lido no servidor só para quem tem imóvel; a falha vira 'sem leitura'", () => {
  const dados = ler("app/(dashboard)/dashboard/inicio-dados.tsx");
  assert.match(dados, /imoveisDono\.length\s*\?\s*comLimite\(lerProximos30Dias\(agora\)/);
  assert.match(dados, /\.catch\(\(\): ProximosDoDono => \(\{ estado: "sem_leitura" \}\)\)/);
  assert.match(dados, /dinheiro,\s*proximos,\s*(pendencias,\s*)?\};/);
  assert.match(ler("components/painel/inicio-dono.tsx"), /<ProximosTrintaDias proximos=\{proximos\} \/>/);
  assert.match(ler("app/(dashboard)/dashboard/visao-geral-client.tsx"), /proximos=\{inicioDono\.proximos\}/);
});
