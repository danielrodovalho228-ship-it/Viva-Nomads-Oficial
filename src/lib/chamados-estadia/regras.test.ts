/*
  E1470 F1 — as regras puras dos chamados da estadia (mockups chamados-estadia-celular/desktop, aprovados pelo Daniel em
  12/12/2026: "Aprovados e pode produzir."). Roda: node --test --experimental-strip-types src/lib/chamados-estadia/regras.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  AVISO_EMERGENCIA_CHAMADO,
  CATEGORIAS_CHAMADO,
  DESCRICAO_MAX,
  DESCRICAO_MIN,
  FOTOS_POR_CHAMADO,
  QUEM_PAGA_CHAMADO,
  TEXTO_ANTES_DA_ENTRADA,
  URGENCIAS_CHAMADO,
  numeroDoChamado,
  ordenarFilaDoProprietario,
  portaDosChamados,
  prazoDaUrgencia,
  rotuloDoEstado,
  validarChamado,
} from "./regras.ts";

test("CE-1: as sete categorias, nesta ordem e com estes nomes", () => {
  assert.deepEqual(
    CATEGORIAS_CHAMADO.map((c) => c.rotulo),
    ["Água e encanamento", "Luz e elétrica", "Eletrodomésticos", "Chaves e acesso", "Limpeza", "Internet", "Outro"],
  );
  assert.deepEqual(
    CATEGORIAS_CHAMADO.map((c) => c.id),
    ["hidraulica", "eletrica", "eletrodomesticos", "chaves_acesso", "limpeza", "internet", "outros"],
  );
});

test("CE-2: duas urgências, com o prazo da primeira resposta dito na tela (24 h normal, 4 h urgente)", () => {
  assert.deepEqual(URGENCIAS_CHAMADO.map((u) => [u.id, u.rotulo, u.prioridade, u.horas]), [
    ["normal", "Normal", "media", 24],
    ["urgente", "Urgente", "urgente", 4],
  ]);
  assert.equal(prazoDaUrgencia("normal"), "Primeira resposta em até 24 horas.");
  assert.equal(prazoDaUrgencia("urgente"), "Primeira resposta em até 4 horas.");
});

test("CE-3: os quatro estados; o 'visto' antigo lê-se Em atendimento", () => {
  assert.equal(rotuloDoEstado("aberto"), "Aberto");
  assert.equal(rotuloDoEstado("visto"), "Em atendimento");
  assert.equal(rotuloDoEstado("em_andamento"), "Em atendimento");
  assert.equal(rotuloDoEstado("resolvido"), "Resolvido");
  assert.equal(rotuloDoEstado("encerrado"), "Encerrado");
});

test("CE-4: a porta só existe com a estadia a decorrer; só quem mora abre", () => {
  assert.deepEqual(portaDosChamados({ fase: "durante", papel: "inquilino" }), { aberta: true, podeAbrir: true, texto: null });
  assert.deepEqual(portaDosChamados({ fase: "durante", papel: "proprietario" }), { aberta: true, podeAbrir: false, texto: null });
  const antes = portaDosChamados({ fase: "antes", papel: "inquilino" });
  assert.equal(antes.aberta, false);
  assert.equal(antes.podeAbrir, false);
  assert.equal(antes.texto, TEXTO_ANTES_DA_ENTRADA);
  assert.match(TEXTO_ANTES_DA_ENTRADA, /Mensagens/);
  assert.match(TEXTO_ANTES_DA_ENTRADA, /48 horas da entrada/);
  const fim = portaDosChamados({ fase: "encerrada", papel: "inquilino" });
  assert.equal(fim.aberta, false);
  assert.equal(fim.podeAbrir, false);
});

test("CE-5: emergência não é chamado; quem paga dito na tela; nada se cobra dentro do chamado", () => {
  assert.match(AVISO_EMERGENCIA_CHAMADO, /não é chamado/);
  assert.match(AVISO_EMERGENCIA_CHAMADO, /190/);
  assert.match(AVISO_EMERGENCIA_CHAMADO, /telefone da Viva/);
  const t = QUEM_PAGA_CHAMADO.join(" ");
  assert.match(t, /desgaste.*proprietário/i);
  assert.match(t, /acerto da saída/);
  assert.match(t, /vistorias provarem/);
  assert.match(t, /Nada se cobra dentro do chamado/);
});

const BOM = { categoria: "hidraulica", urgencia: "normal", descricao: "A torneira da cozinha pinga sem parar.", fotos: 0 };

test("CE-6: validarChamado aceita o certo e devolve a prioridade do banco", () => {
  assert.deepEqual(validarChamado(BOM), {
    ok: true,
    valor: { categoria: "hidraulica", prioridade: "media", descricao: "A torneira da cozinha pinga sem parar." },
  });
  const u = validarChamado({ ...BOM, urgencia: "urgente", descricao: `  ${BOM.descricao}  ` });
  assert.ok(u.ok && u.valor.prioridade === "urgente" && u.valor.descricao === BOM.descricao);
});

test("CE-7: validarChamado recusa campo a campo", () => {
  const erro = (x: object) => {
    const r = validarChamado({ ...BOM, ...x });
    return r.ok ? null : r.campo;
  };
  assert.equal(erro({ categoria: "estrutura" }), "categoria", "categoria antiga não se oferece");
  assert.equal(erro({ categoria: undefined }), "categoria");
  assert.equal(erro({ urgencia: "media" }), "urgencia");
  assert.equal(erro({ urgencia: "baixa" }), "urgencia");
  assert.equal(erro({ descricao: "x".repeat(DESCRICAO_MIN - 1) }), "descricao");
  assert.equal(erro({ descricao: "x".repeat(DESCRICAO_MIN) }), null);
  assert.equal(erro({ descricao: "x".repeat(DESCRICAO_MAX) }), null);
  assert.equal(erro({ descricao: "x".repeat(DESCRICAO_MAX + 1) }), "descricao");
  assert.equal(erro({ descricao: 42 }), "descricao");
  assert.equal(erro({ fotos: FOTOS_POR_CHAMADO }), null);
  assert.equal(erro({ fotos: FOTOS_POR_CHAMADO + 1 }), "fotos");
  assert.equal(erro({ fotos: -1 }), "fotos");
});

test("CE-8: contactos de fora não são precisos nem permitidos no chamado", () => {
  for (const d of ["Liga para 34 99999-1234 que eu explico", "Me escreve em ana@exemplo.com.br por favor"]) {
    const r = validarChamado({ ...BOM, descricao: d });
    assert.equal(r.ok, false, d);
    assert.ok(!r.ok && r.campo === "descricao" && /não são precisos nem permitidos/.test(r.erro));
  }
});

test("CE-9: o número do chamado vem do número público da Central", () => {
  assert.equal(numeroDoChamado("VN-000123"), "Chamado VN-000123");
  assert.equal(numeroDoChamado(null), null);
  assert.equal(numeroDoChamado("qualquer"), null);
});

test("CE-10: a fila do proprietário — urgentes primeiro, depois o prazo mais curto", () => {
  const h = (n: number) => new Date(Date.UTC(2026, 11, 12, 12) - n * 3_600_000).toISOString();
  const fila = ordenarFilaDoProprietario([
    { id: "normal-novo", priority: "media", openedAt: h(1), status: "aberto" },
    { id: "normal-velho", priority: "media", openedAt: h(20), status: "aberto" },
    { id: "urgente-novo", priority: "urgente", openedAt: h(0), status: "aberto" },
    { id: "resolvido", priority: "urgente", openedAt: h(2), status: "resolvido" },
    { id: "urgente-velho", priority: "urgente", openedAt: h(3), status: "em_andamento" },
    { id: "baixa", priority: "baixa", openedAt: h(70), status: "aberto" },
  ]);
  assert.deepEqual(fila.map((o) => o.id), ["urgente-velho", "urgente-novo", "baixa", "normal-velho", "normal-novo", "resolvido"]);
});

test("CE-11: a leitura da ordem guarda as categorias e o estado novos (não caem em 'outros' nem 'aberto')", async () => {
  const { linhaParaOrdem, proximosStatus } = await import("../manutencao-solicitacoes.ts");
  const base = { id: "o1", priority: "media", description: "x", opened_at: "2026-12-12T12:00:00Z", first_response_at: null, resolved_at: null };
  assert.equal(linhaParaOrdem({ ...base, category: "chaves_acesso", status: "aberto" }).category, "chaves_acesso");
  assert.equal(linhaParaOrdem({ ...base, category: "limpeza", status: "aberto" }).category, "limpeza");
  assert.equal(linhaParaOrdem({ ...base, category: "outros", status: "encerrado" }).status, "encerrado");
  assert.deepEqual(proximosStatus("encerrado", "proprietario"), []);
  assert.deepEqual(proximosStatus("encerrado", "inquilino"), []);
});

test("CE-12: a foto do chamado — só imagem, até 10 MB, até 4 por chamado; o caminho vai pela ordem", async () => {
  const { erroDaFotoDoChamado, caminhoFotoChamado, FOTO_CHAMADO_MAX_BYTES } = await import("./regras.ts");
  assert.equal(erroDaFotoDoChamado(1000, "image/jpeg", 0), null);
  assert.equal(erroDaFotoDoChamado(1000, "image/webp", FOTOS_POR_CHAMADO - 1), null);
  assert.match(erroDaFotoDoChamado(1000, "image/png", FOTOS_POR_CHAMADO) ?? "", /Até 4 fotos/);
  assert.match(erroDaFotoDoChamado(1000, "application/pdf", 0) ?? "", /JPG, PNG ou WebP/);
  assert.match(erroDaFotoDoChamado(1000, null, 0) ?? "", /JPG, PNG ou WebP/);
  assert.match(erroDaFotoDoChamado(0, "image/jpeg", 0) ?? "", /vazia/);
  assert.equal(erroDaFotoDoChamado(FOTO_CHAMADO_MAX_BYTES, "image/jpeg", 0), null);
  assert.match(erroDaFotoDoChamado(FOTO_CHAMADO_MAX_BYTES + 1, "image/jpeg", 0) ?? "", /grande demais/);
  assert.equal(caminhoFotoChamado("ordem", "foto", "image/webp"), "ordem/foto.webp");
  assert.equal(caminhoFotoChamado("ordem", "foto", "image/jpeg"), "ordem/foto.jpg");
});
