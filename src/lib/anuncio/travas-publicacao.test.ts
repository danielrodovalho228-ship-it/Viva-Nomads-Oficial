/*
  E699: as travas da publicação (confirmação de identidade e documento do imóvel) aparecem desde o PASSO 1, não só no passo 10.
  Roda: node --test src/lib/anuncio/travas-publicacao.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { estadoIdentidadeParaTrava, travasDePublicacao } from "./travas-publicacao.ts";

// PR 2 (E1324): a identidade deixou de ser trava enquanto a Certta está desligada — só o documento é item.
test("sem nada feito: só o documento aparece como 'falta' (a identidade não é trava — E1324)", () => {
  const t = travasDePublicacao({ identidade: "pendente", documento: "nenhum" });
  assert.deepEqual(t.itens.map((i) => [i.chave, i.estado]), [["documento", "falta"]]);
  assert.equal(t.mostrar, true);
  assert.match(t.itens[0].rotulo, /Documento do imóvel/);
});

test("identidade confirmada e documento aprovado: nada a mostrar (o cartão some)", () => {
  const t = travasDePublicacao({ identidade: "ok", documento: "aprovado" });
  assert.equal(t.mostrar, false);
  assert.ok(t.itens.every((i) => i.estado === "ok"));
});

test("documento enviado e em análise não é 'falta': é 'em análise'; documento a corrigir é 'falta'", () => {
  assert.equal(travasDePublicacao({ identidade: "ok", documento: "revisao" }).itens[0].estado, "em_analise");
  assert.equal(travasDePublicacao({ identidade: "ok", documento: "corrija" }).itens[0].estado, "falta");
  assert.equal(travasDePublicacao({ identidade: "ok", documento: "revisao" }).mostrar, true);
});

test("o estado da identidade (a carregar, pendente, sem CPF) nunca vira item nem faz o cartão aparecer (E1324)", () => {
  for (const identidade of ["carregando", "indisponivel", "pendente", "sem_cpf", "em_breve", "ok"] as const) {
    const t = travasDePublicacao({ identidade, documento: "aprovado" });
    assert.deepEqual(t.itens.map((i) => i.chave), ["documento"], identidade);
    assert.equal(t.mostrar, false, identidade);
  }
});

test("o estado da identidade vem do mesmo critério do passo 10", () => {
  assert.equal(estadoIdentidadeParaTrava(null), "carregando");
  assert.equal(estadoIdentidadeParaTrava({ identidade: { estado: "confirmada" }, temCpf: true }), "ok");
  assert.equal(estadoIdentidadeParaTrava({ identidade: { estado: "nao_confirmada" }, temCpf: false }), "sem_cpf");
  assert.equal(estadoIdentidadeParaTrava({ identidade: { estado: "nao_confirmada" }, temCpf: true }), "pendente");
});

// MUDANÇA DECLARADA (E1328, etapa D — Passo 1, regra W-1): o que a publicação vai pedir continua dito desde o Passo 1
// (E699), no primeiro grupo fechado ("O que a publicação vai pedir"), com o estado de cada item; a identidade opcional é
// a linha do fim do bloco aprovado (TipoVista), não se repete no grupo.
test("o passo 1 do cadastro mostra as travas, no grupo fechado do Passo 1", () => {
  const src = readFileSync(new URL("../../app/(dashboard)/dashboard/imoveis/novo/page.tsx", import.meta.url), "utf8");
  const i = src.indexOf("{step === ETAPA.tipo && (");
  assert.ok(i > 0);
  const bloco = src.slice(i, src.indexOf("{step === ETAPA.endereco && (", i));
  assert.match(bloco, /\{ id: "documento", titulo: TIPO\.grupos\.documento, conteudo: <TravasDePublicacao documento=\{docEstado\} noGrupo \/> \}/);
  const cartao = readFileSync(new URL("../../app/(dashboard)/dashboard/imoveis/novo/travas-de-publicacao.tsx", import.meta.url), "utf8");
  const noGrupo = cartao.slice(cartao.indexOf("if (noGrupo)"), cartao.indexOf("if (!mostrar)"));
  assert.match(noGrupo, /<ListaDasTravas itens=\{itens\} \/>/);
  assert.doesNotMatch(noGrupo, /IdentidadeOpcional/, "a identidade não se repete no grupo");
});

// ── E699 resíduos ────────────────────────────────────────────────────────────────────────────────────────────
const ler = (rel: string) => readFileSync(new URL(`../../${rel}`, import.meta.url), "utf8");

test("E699 (c)/(d) → E1324: a identidade saiu das travas; o cartão diz a frase única pelo componente IdentidadeOpcional", () => {
  // O critério do estado continua a existir (o passo 10 usa-o); o cartão do Passo 1 já não o lê.
  assert.equal(estadoIdentidadeParaTrava(null, true), "indisponivel");
  assert.equal(estadoIdentidadeParaTrava({ identidade: { estado: "confirmada" }, temCpf: true }, true), "ok");
  const cartao = ler("app/(dashboard)/dashboard/imoveis/novo/travas-de-publicacao.tsx");
  assert.doesNotMatch(cartao, /useEstadoIdentidade\(/);
  assert.match(cartao, /<IdentidadeOpcional \/>/);
  assert.match(cartao, /i\.href/);
  // O hook segue a dizer quando a leitura falhou (o componente da frase usa-o para "não deu para conferir agora").
  assert.match(ler("lib/identidade/use-estado-identidade.ts"), /indisponivel/);
  assert.match(ler("components/anuncio/identidade-opcional.tsx"), /const \{ situacao, indisponivel \} = useEstadoIdentidade\(\);/);
});

test("E699 (b): a Qualificação (antes do Passo 1) mostra o cartão das travas", () => {
  const qual = ler("app/(dashboard)/dashboard/imoveis/novo/qualificacao.tsx");
  assert.match(qual, /travas\?: React\.ReactNode;/);
  assert.match(qual, /\{p\.travas && <div className="mt-4" data-testid="qualificacao-travas">\{p\.travas\}<\/div>\}/);
  const page = ler("app/(dashboard)/dashboard/imoveis/novo/page.tsx");
  // Asserção alterada (E1436 fatia central, 13/12: a qualificação separada morreu; o nível vive no Passo 4): o cartão das travas fica no Passo 1 (o grupo "documento"), a entrada do fluxo.
  assert.doesNotMatch(page, /<Qualificacao\b/);
  assert.match(page, /conteudo: <TravasDePublicacao documento=\{docEstado\} noGrupo \/>/);
});

test("E699 (a) → E1324/E1331: /dashboard/imoveis já não põe a identidade como pendência (nem nomeia pendências)", () => {
  const cli = ler("app/(dashboard)/dashboard/imoveis/imoveis-client.tsx");
  assert.doesNotMatch(cli, /useEstadoIdentidade/);
  assert.doesNotMatch(cli, /pendencia-identidade/);
  assert.doesNotMatch(cli, /faltaIdentidade/);
});
