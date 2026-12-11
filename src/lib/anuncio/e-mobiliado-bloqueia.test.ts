/*
  Mobiliado bloqueia a publicação (coordenador, 11/12). A pergunta "Sim" / "Ainda não, vou mobiliar"; com a segunda, o
  anúncio fica em rascunho: item obrigatório da prontidão (o mesmo portão do servidor, faltaParaPublicar) e nunca o
  estado "em adequação". Roda: node --test src/lib/anuncio/e-mobiliado-bloqueia.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import {
  PERGUNTA_MOBILIADO, OPCAO_MOBILIADO_SIM, OPCAO_MOBILIADO_AINDA_NAO, OPCOES_MOBILIADO, MOTIVO_SEM_MOBILIA, bloqueiaPorMobilia,
} from "./mobiliado-publicar.ts";
import { prontidaoAnuncio, type FatosAnuncio } from "./prontidao.ts";
import { fatosDoRascunho } from "./fatos-do-rascunho.ts";

const raiz = join(import.meta.dirname, "../../..");
const ler = (p: string) => fonteSemComentarios(readFileSync(join(raiz, p), "utf8"));

const PRONTO: FatosAnuncio = {
  enderecoOk: true, detalhesOk: true, periodoOk: true, fotos: 8, titulo: "Studio no Centro", preco: 3000, garantiaOk: true,
  sublocacaoOk: true, privacidadeOk: true, operacao: "own", documento: "approved", descricao: "x".repeat(200), selo: false, video: false,
};

test("a pergunta tem as duas respostas pedidas, nesta ordem", () => {
  assert.equal(PERGUNTA_MOBILIADO, "O imóvel está mobiliado?");
  assert.equal(OPCAO_MOBILIADO_SIM, "Sim");
  assert.equal(OPCAO_MOBILIADO_AINDA_NAO, "Ainda não, vou mobiliar");
  assert.deepEqual(OPCOES_MOBILIADO.map((o) => [o.valor, o.rotulo]), [[true, "Sim"], [false, "Ainda não, vou mobiliar"]]);
});

test("'Ainda não, vou mobiliar' é item obrigatório: não publica; 'Sim' não acrescenta nada", () => {
  assert.equal(prontidaoAnuncio(PRONTO).podePublicar, true);
  const sem = prontidaoAnuncio({ ...PRONTO, semMobilia: true });
  assert.equal(sem.podePublicar, false);
  const item = sem.obrigatorios.find((i) => i.key === "mobiliado");
  assert.ok(item, "o item 'mobiliado' está nos obrigatórios");
  assert.equal(item.ok, false);
  assert.equal(item.label, MOTIVO_SEM_MOBILIA);
  assert.equal(item.etapa, 4, "Resolver leva às Comodidades (Passo 5), onde mora a pergunta");
  assert.ok(!sem.opcionais.some((i) => i.key === "mobiliado"), "nunca é opcional");
  assert.equal(prontidaoAnuncio({ ...PRONTO, semMobilia: false }).obrigatorios.some((i) => i.key === "mobiliado"), false);
});

test("bloqueiaPorMobilia: só 'Ainda não' de quem ainda vai publicar; o publicado não cai", () => {
  assert.equal(bloqueiaPorMobilia(false, "draft"), true);
  assert.equal(bloqueiaPorMobilia(false, null), true);
  assert.equal(bloqueiaPorMobilia(true, "draft"), false);
  assert.equal(bloqueiaPorMobilia(null, "draft"), false);
  assert.equal(bloqueiaPorMobilia(false, "active"), false);
});

test("o rascunho manda: furnished false no draft_data barra; true solta; publicado não ganha o item", () => {
  assert.equal(fatosDoRascunho({ furnished: false }, PRONTO).semMobilia, true);
  assert.equal(fatosDoRascunho({ furnished: true }, { ...PRONTO, semMobilia: true }).semMobilia, undefined);
  assert.equal(fatosDoRascunho({ furnished: false }, PRONTO, { publicado: true }).semMobilia, undefined);
  assert.equal(fatosDoRascunho({}, { ...PRONTO, semMobilia: true }).semMobilia, true, "sem a chave, fica o do banco");
});

test("o servidor lê furnished e aplica bloqueiaPorMobilia (o mesmo portão do Publicar)", () => {
  const s = ler("src/lib/anuncio/prontidao-servidor.ts");
  assert.match(s, /furnished/);
  assert.match(s, /select\("id, furnished"\)/);
  assert.match(s, /if \(mobiliaPor && bloqueiaPorMobilia\(mobiliaPor\.get\(p\.id\), p\.status\)\) f\.semMobilia = true;/);
  const a = ler("src/lib/data/actions.ts");
  assert.equal((a.match(/faltaParaPublicar\(supabase/g) ?? []).length, 2, "create e update passam pelo portão");
});

test("o assistente: a pergunta nos obrigatórios do Passo 5, os fatos com semMobilia, e o 'Mobiliado completo' sai das extras", () => {
  const pg = ler("src/app/(dashboard)/dashboard/imoveis/novo/page.tsx");
  // O anúncio NOVO com "Ainda não" ganha o item; o publicado (editingId) não (o servidor também não o põe).
  assert.match(pg, /semMobilia: \(!editingId && !furnished\) \|\| undefined,/);
  assert.match(pg, /<ObrigatoriosVista[\s\S]{0,1500}mobiliado=\{furnished\}/);
  const v = ler("src/components/cadastro-v2/etapa-comodidades.tsx");
  assert.match(v, /OPCOES_MOBILIADO/);
  assert.match(v, /data-testid="v2-mobiliado"/);
  assert.match(v, /i\.key !== "mobiliado"/, "a caixa 'Mobiliado completo' não fica nas extras (uma pergunta só)");
  assert.doesNotMatch(ler("src/lib/anuncio/mobiliado-publicar.ts") + pg, /em_adequacao|emAdequacao/);
});
