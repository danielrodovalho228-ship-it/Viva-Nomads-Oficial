/* Roda: node --test src/lib/data/e1316-alertas-busca-contagem.test.ts
  E1316, correção do coordenador (ORDEM-DUET-1943): o corte gravado na 0384 tem de chegar ao número do admin.
  - "enviado" = enviado_em preenchido e cortado_em vazio; "cortado" = cortado_em preenchido.
  - Nenhum número do admin lia alertas_busca_envios (busca no PR): a contagem dos cortados entra no mesmo sítio onde o
    E1307 pôs os avisos de pedido — o número "Avisos só no app (e-mail desligado pela pessoa)" de metricasPedidos.
  - Um erro de gravação que não seja coluna em falta deixa uma linha de diagnóstico (evento e nº de linhas, sem dados
    pessoais) e não lança.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { estadoDoAlertaBusca, contarAlertasBusca } from "./alertas-busca-estado.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const T = "2026-12-05T10:00:00Z";
const ler = (p: string) => fonteSemComentarios(readFileSync(p, "utf8"));

test("D1 um alerta cortado entra em 'cortado' e NÃO em 'enviado' (mesmo com enviado_em preenchido)", () => {
  assert.equal(estadoDoAlertaBusca({ enviado_em: T, cortado_em: T }), "cortado");
  const c = contarAlertasBusca([{ enviado_em: T, cortado_em: T }]);
  assert.deepEqual(c, { enviados: 0, cortados: 1 });
});

test("D2 um alerta enviado de verdade entra em 'enviado'; o pendente em nenhum dos dois", () => {
  assert.equal(estadoDoAlertaBusca({ enviado_em: T, cortado_em: null }), "enviado");
  assert.equal(estadoDoAlertaBusca({ enviado_em: null, cortado_em: null }), "pendente");
  assert.deepEqual(
    contarAlertasBusca([
      { enviado_em: T, cortado_em: null },
      { enviado_em: T, cortado_em: null },
      { enviado_em: T, cortado_em: T },
      { enviado_em: null, cortado_em: null },
    ]),
    { enviados: 2, cortados: 1 },
  );
});

test("D3 metricasPedidos lê os alertas da mesma janela, página a página, e soma os cortados ao número dos avisos só no app", () => {
  const f = ler("src/lib/data/pedidos-compat.ts");
  const i = f.indexOf("export async function metricasPedidos(");
  const m = f.slice(i, f.indexOf("\n}\n", i));
  // ASSERÇÃO ALTERADA (V3): a leitura passou a uma função lerAlertas(colunas) — com descartado_em (0408) e, antes da 0408
  // aplicada, sem ela. A janela, a paginação exigida e o "—" em erro são os mesmos.
  assert.match(m, /\.from\("alertas_busca_envios"\)\.select\(colunas\)\.gte\("criado_em", desde\)/);
  assert.match(m, /lerAlertas\("enviado_em, cortado_em, descartado_em"\)\.catch\(\(\) => lerAlertas\("enviado_em, cortado_em"\)\)/);
  assert.match(m, /const a = contarAlertasBusca\(alertas\)/);
  // Uma página dos alertas com erro dá "—", nunca um número menor que o real (mutante D-M6).
  assert.match(m, /todasAsPaginas<LinhaDoAlertaBusca>\([\s\S]*?\{ exigir: true \},?\s*\);/);
  assert.match(m, /alertas = await lerAlertas\([^;]*;\s*\} catch \{\s*return null;\s*\}\s*const a = contarAlertasBusca/);
  assert.match(m, /avisos_cortados: c\.cortadas \+ a\.cortados/);
  assert.match(m, /alertas_busca_enviados: a\.enviados, alertas_busca_cortados: a\.cortados/);
  // O rótulo aprovado no E1307 continua o mesmo, a ler o mesmo campo.
  assert.match(ler("src/app/(dashboard)/admin/pedidos/admin-pedidos-client.tsx"), /rotulo: "Avisos só no app \(e-mail desligado pela pessoa\)", valor: m \? m\.avisos_cortados : "—"/);
});

test("D4 um erro de gravação (que não seja coluna em falta) deixa a linha de diagnóstico com o evento e o nº de linhas, sem lançar", () => {
  const s = ler("src/lib/notifications/proativos-servidor.ts");
  const f = s.indexOf("async function marcarOrigem(");
  const r = s.slice(s.indexOf('evento === "saved_search_match"', f), s.indexOf("\n}\n", f));
  assert.match(r, /else if \(error\) console\.error\("\[proativos\] marca do alerta de busca falhou", \{ evento, linhas: refs\.length, codigo: error\.code \}\)/);
  assert.doesNotMatch(r, /throw/, "nada lança");
  assert.doesNotMatch(r, /console\.error\([^)]*(usuarioId|buscas|refs\))/, "sem ids na linha");
});
