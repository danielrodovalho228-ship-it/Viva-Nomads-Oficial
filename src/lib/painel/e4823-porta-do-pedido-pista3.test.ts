/*
  Pista 3, mordida do #4823 (E1501, @bbc7e6833f, 16/12/2026). A trava NP-1..NP-6 prende a regra do cartão, mas deixava
  soltas duas coisas, provadas por mutantes que passavam todas as travas:
  - o texto com os DOIS em falta (e-mail e telefone, chave SMS ligada): "Falta confirmar seu e-mail e telefone.";
  - a leitura do servidor do pedido no ar (portaDoPedidoAtivo): o dono do pedido, o "não expirado" do mural, o mais recente
    (o morador pode ter até 2 pedidos ativos) e o erro que, com `exigir`, tem de lançar.
  Roda: node --test src/lib/painel/e4823-porta-do-pedido-pista3.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { decisoesDoMorador } from "./decisoes.ts";
import { tituloFaltaConfirmar } from "../pedidos/confirmacao.ts";
import { HREF_DADOS_DA_CONTA } from "../verificacoes/minhas-verificacoes.ts";

const RAIZ = join(import.meta.dirname, "../../..");
const AGORA = new Date("2026-12-16T12:00:00Z");

test("P3-1 e-mail e telefone em falta (chave ligada): o texto diz os dois e o passo é o do e-mail", () => {
  const ds = decisoesDoMorador(
    {
      portaDoPedido: {
        pedidoId: "p1",
        criadoEm: "2026-12-10T10:00:00Z",
        situacao: { emailConfirmadoEm: null, telefoneConfirmadoEm: null, telefoneVerificadoEm: null },
        sms: { ligada: true, ligadaEm: "2026-12-12T00:00:00Z" },
      },
    },
    AGORA,
  ).filter((d) => d.tipo === "perfil");
  assert.equal(ds.length, 1);
  assert.equal(ds[0].texto, tituloFaltaConfirmar(["e-mail", "telefone"]));
  assert.equal(ds[0].texto, "Falta confirmar seu e-mail e telefone.");
  assert.equal(ds[0].href, HREF_DADOS_DA_CONTA, "o e-mail vem antes");
  assert.equal(ds[0].prazo, null, "sem e-mail o pedido não chega aos donos: não há graça");
});

test("P3-2 a leitura do pedido no ar: do próprio morador, ativo, não expirado, o mais recente; o erro sobe", () => {
  const f = fonteSemComentarios(readFileSync(join(RAIZ, "src/lib/data/painel-decisoes.ts"), "utf8"));
  const i = f.indexOf("async function portaDoPedidoAtivo(");
  assert.ok(i >= 0);
  const corpo = f.slice(i, f.indexOf("\n}\n", i));
  assert.match(
    corpo,
    /\.from\("pedidos_moradia"\)\s*\.select\("id, criado_em"\)\s*\.eq\("inquilino_id", userId\)\s*\.eq\("status", "ativo"\)\s*\.gt\("expira_em", new Date\(\)\.toISOString\(\)\)\s*\.order\("criado_em", \{ ascending: false \}\)\s*\.limit\(1\)\s*\.maybeSingle\(\);/,
  );
  assert.match(corpo, /if \(error \|\| !data\) return \{ porta: null, error \};/, "o erro da leitura vai para a lista do exigir");
  assert.match(corpo, /situacaoDoInquilino\(admin, userId\)/);
  assert.match(corpo, /criadoEm: \(data\.criado_em as string \| null\) \?\? null/);
  // A porta lê-se para o utilizador da sessão, e só uma vez.
  assert.equal((f.match(/portaDoPedidoAtivo\(admin, user\.id\)/g) ?? []).length, 1);
  assert.equal((f.match(/portaDoPedidoAtivo\(/g) ?? []).length, 2, "a definição e a chamada");
});
