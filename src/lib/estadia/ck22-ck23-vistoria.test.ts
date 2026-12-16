/*
  Decisões do Daniel (13/12/2026) sobre a conformidade do check-in (Pista 4, CK-22 e CK-23):
   - CK-22: "vistoria" em todo o lado nas telas de check-in e check-out. Nenhum texto visível diz "conferência", nem o
     título da aba, nem os botões "Começar/Continuar/Ver".
   - CK-23: igual aos mockups aprovados. O voltar diz "← Voltar", as telas levam a barra normal do aplicativo e a barra
     de abas da Estadia (as subabas "Minha estadia · Contrato · Solicitações · Serviços") não fica por cima delas.
  Os nomes internos (rotas /conferencia, tabelas, funções) não mudam: identificadores não têm acento, e a trava procura a
  palavra acentuada que só o texto visível tem.
  Roda: node --test src/lib/estadia/ck22-ck23-vistoria.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { aberturaDaConferencia } from "./abertura-conferencia.ts";
import { aoChegar, ROTULO_IR_CONFERENCIA } from "./chegada.ts";
import { textoConferenciaVazia } from "../conferencia.ts";
import { subabasNaRota } from "../../config/abas-painel.ts";

const RAIZ = new URL("../../../", import.meta.url).pathname;
const ler = (p: string) => fonteSemComentarios(readFileSync(join(RAIZ, p), "utf8"));
// As linhas de código e texto que dizem "conferência" (o comentário no fim de uma linha não conta).
const comConferencia = (f: string) => ler(f).split("\n").map((l) => l.split(" // ")[0]).filter((l) => /onferênc/i.test(l));

const ARQUIVOS_DAS_TELAS = [
  "src/lib/estadia/chegada.ts",
  "src/lib/estadia/abertura-conferencia.ts",
  "src/app/(dashboard)/dashboard/estadia/[contratoId]/conferencia/[tipo]/page.tsx",
  "src/lib/conferencia.ts",
  "src/lib/data/conferencia-actions.ts",
  "src/components/contrato/conferencia-contrato.tsx",
  // Check-in, tela 5 (conferir item a item e a contestação).
  "src/app/(dashboard)/dashboard/estadia/[contratoId]/conferencia/[tipo]/conferir/page.tsx",
  "src/components/estadia/lista-para-conferir.tsx",
  "src/components/estadia/contestacao-item.tsx",
  "src/lib/estadia/conferencia-item-a-item.ts",
  // Check-in, tela 6 (acerto de saída).
  "src/lib/estadia/acerto-de-saida.ts",
  "src/components/estadia/acerto-saida.tsx",
  "src/app/(dashboard)/dashboard/estadia/[contratoId]/acerto/page.tsx",
];

test("CK-22: nenhum texto visível das telas de check-in e check-out diz 'conferência'", () => {
  for (const f of ARQUIVOS_DAS_TELAS) {
    const achados = comConferencia(f);
    assert.deepEqual(achados, [], `${f} ainda diz "conferência" em texto visível`);
  }
});

test("CK-22: a abertura diz Vistoria de entrada/saída e Começar/Continuar/Ver a vistoria", () => {
  const base = {
    papel: "inquilino" as const,
    status: "ativo",
    assinadoPorAmbos: true,
    contratoId: "c1",
    imovel: { titulo: "Casa", cidade: "Recife" },
    morador: "Marina",
    ficha: null,
    banheiros: null,
    prazoEm: null,
    janelaEncerrada: false,
  };
  const entrada = aberturaDaConferencia({ ...base, tipo: "entrada", conferencia: null });
  assert.equal(entrada?.titulo, "Vistoria de entrada");
  assert.equal(entrada?.botao.rotulo, "Começar a vistoria");
  const saida = aberturaDaConferencia({ ...base, tipo: "saida", status: "encerrando", conferencia: null });
  if (saida) assert.equal(saida.titulo, "Vistoria de saída");
  const comItem = aberturaDaConferencia({
    ...base,
    tipo: "entrada",
    conferencia: { respostas: [], itens: [{ parte: "inquilino" } as never] },
  });
  assert.equal(comItem?.botao.rotulo, "Continuar a vistoria");
});

test("CK-22: o bloco Ao chegar (tela 1) leva à vistoria de entrada", () => {
  assert.equal(ROTULO_IR_CONFERENCIA, "Ir para a vistoria de entrada");
  assert.ok(typeof aoChegar === "function");
});

test("CK-22: a vistoria vazia fala em vistoria", () => {
  for (const travada of [true, false]) {
    for (const parte of [null, "inquilino"] as const) {
      const t = textoConferenciaVazia({ tipo: "entrada", parte, travada });
      assert.doesNotMatch(t, /onferênc/i);
    }
  }
  assert.equal(textoConferenciaVazia({ tipo: "saida", parte: null, travada: true }), "Nenhum cômodo foi registrado nesta vistoria de saída.");
});

test("CK-22: o título da aba da abertura é Vistoria", () => {
  const f = ler("src/app/(dashboard)/dashboard/estadia/[contratoId]/conferencia/[tipo]/page.tsx");
  assert.match(f, /metadata: Metadata = \{ title: "Vistoria",/);
});

test("CK-23: o voltar da abertura diz '← Voltar' (não '← Estadia')", () => {
  const f = ler("src/app/(dashboard)/dashboard/estadia/[contratoId]/conferencia/[tipo]/page.tsx");
  assert.match(f, /<VoltarLista href=\{HREF_ESTADIA\(e\.id\)\} rotulo="Voltar" \/>/);
  assert.doesNotMatch(f, /rotulo="Estadia"/);
});

test("CK-23: a barra de abas da Estadia não fica por cima das telas da vistoria", () => {
  const id = "0b8f1c1e-1111-4222-8333-944455556666";
  for (const r of [`/dashboard/estadia/${id}/conferencia/entrada`, `/dashboard/estadia/${id}/conferencia/saida`, `/dashboard/estadia/${id}/conferencia/entrada/roteiro`, `/dashboard/estadia/${id}/conferencia`]) {
    assert.equal(subabasNaRota(r), false, r);
  }
  // O resto da Estadia (e do painel) continua com as subabas.
  for (const r of [`/dashboard/estadia/${id}`, `/dashboard/estadia/${id}/contrato`, `/dashboard/estadia/${id}/chamados`, "/dashboard/locacoes", "/dashboard/contratos", `/dashboard/estadia/${id}/conferencias-antigas`]) {
    assert.equal(subabasNaRota(r), true, r);
  }
  const topo = ler("src/components/layout/topo-dono.tsx");
  assert.match(topo, /export function SubabasPainel[^\n]*\n\s*if \(!subabasNaRota\(pathname\)\) return null;/);
});

// ---- Tela 3 (o roteiro e a captura do cômodo) ----
const ROTEIRO = "src/app/(dashboard)/dashboard/estadia/[contratoId]/conferencia/[tipo]/roteiro/page.tsx";

test("CK-22 (tela 3): o roteiro e a captura não dizem 'conferência' em texto visível; a aba diz Roteiro da vistoria", () => {
  for (const f of [ROTEIRO, "src/components/estadia/roteiro-conferencia.tsx", "src/lib/estadia/roteiro-conferencia.ts", "src/components/estadia/form-item-comodo.tsx"]) {
    const achados = comConferencia(f);
    assert.deepEqual(achados, [], `${f} ainda diz "conferência" em texto visível`);
  }
  assert.match(ler(ROTEIRO), /metadata: Metadata = \{ title: "Roteiro da vistoria",/);
  assert.match(ler("src/components/estadia/roteiro-conferencia.tsx"), /<PageTitle title="Roteiro da vistoria"/);
});

test("CK-23 (tela 3): o voltar do roteiro e o da captura dizem '← Voltar', para os mesmos destinos", () => {
  const f = ler(ROTEIRO);
  assert.match(f, /<VoltarLista href=\{HREF_ABERTURA_CONFERENCIA\(e\.id, tipo\)\} rotulo="Voltar" \/>/);
  assert.match(f, /<VoltarLista href=\{captura\.voltar\} rotulo="Voltar" \/>/);
  assert.equal((f.match(/<VoltarLista /g) ?? []).length, (f.match(/rotulo="Voltar"/g) ?? []).length, "todo voltar diz Voltar");
});

test("CK-22: na página do contrato, a secção da vistoria (o destino de 'Conferir e responder') chama-se Vistoria de entrada e saída", () => {
  const f = ler("src/components/contrato/contrato-detalhe.tsx");
  assert.match(f, /<h2 className="font-title text-base font-semibold text-ink">Vistoria de entrada e saída<\/h2>/);
});

// ---- Tela 4 (a saída) ----
test("CK-22 (tela 4): a abertura da saída diz Vistoria de saída e Começar a vistoria", () => {
  const saida = aberturaDaConferencia({
    tipo: "saida",
    papel: "inquilino",
    status: "ativo",
    assinadoPorAmbos: true,
    contratoId: "c1",
    imovel: { titulo: "Casa", cidade: null },
    morador: "Marina",
    ficha: null,
    banheiros: null,
    conferencia: null,
    prazoEm: null,
    janelaEncerrada: false,
  });
  assert.equal(saida?.titulo, "Vistoria de saída");
  assert.equal(saida?.botao.rotulo, "Começar a vistoria");
});
