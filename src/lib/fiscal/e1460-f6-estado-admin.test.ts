/*
  E1460 fatia 6 — os documentos no relatório anual do proprietário; no admin, SÓ o estado de cada documento (gerado, em
  falta ou erro), nunca o conteúdo.
   A1 a regra pura do estado: pagamento confirmado com documento → gerado; sem documento e com a falha aberta na fila →
      erro; sem documento e sem falha → em falta; registro anulado ou ainda por confirmar → sem estado;
   A2 o admin do contrato lê da fila SÓ o id do pagamento das falhas abertas (nem motivo, nem conteúdo) e põe o estado
      ao lado de cada pagamento, sem ligação ao PDF;
   A3 o relatório anual do proprietário leva os documentos do ano (os PDFs guardados) e o informe, só os dele.
  Roda: node --test src/lib/fiscal/e1460-f6-estado-admin.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const mod = (await import("./estado-documento.ts").catch(() => null)) as typeof import("./estado-documento.ts") | null;
const sem = () => assert.fail("o estado do documento não existe");
const estadoDoDocumento = mod?.estadoDoDocumento ?? sem;

const CONF = "2026-12-01T12:00:00.000Z";

test("A1 gerado, em falta ou erro; anulado e por confirmar ficam sem estado", () => {
  assert.equal(estadoDoDocumento({ confirmadoEm: CONF, anuladoEm: null, documento: "REC-2026-000001" }, false), "gerado");
  assert.equal(estadoDoDocumento({ confirmadoEm: CONF, anuladoEm: null, documento: "REC-2026-000001" }, true), "gerado", "o documento manda");
  assert.equal(estadoDoDocumento({ confirmadoEm: CONF, anuladoEm: null, documento: null }, true), "erro");
  assert.equal(estadoDoDocumento({ confirmadoEm: CONF, anuladoEm: null, documento: null }, false), "em_falta");
  assert.equal(estadoDoDocumento({ confirmadoEm: null, anuladoEm: null, documento: null }, false), null);
  assert.equal(estadoDoDocumento({ confirmadoEm: CONF, anuladoEm: CONF, documento: null }, true), null);
  assert.deepEqual(mod?.ROTULO_ESTADO_DOCUMENTO, { gerado: "documento gerado", em_falta: "documento em falta", erro: "documento com erro" });
});

test("A2 o admin lê da fila só o id do pagamento e mostra só o estado, sem o PDF", () => {
  const dados = readFileSync("src/lib/data/contrato-admin.ts", "utf8");
  assert.match(dados, /from\("documentos_falhas"\)\.select\("pagamento_id"\)\.in\("pagamento_id", ids\)\.is\("resolvido_em", null\)/);
  assert.doesNotMatch(dados, /from\("documentos_falhas"\)\.select\("[^"]*(motivo|etapa|erro)/);
  assert.doesNotMatch(dados, /pdf_path|conteudo|urlAssinadaDoDocumento/);
  assert.match(dados, /estadosDocumento: provas\.pagamentos\.map\(\(p, i\) => estadoDoDocumento\(p, falhasAbertas\.has\(pagamentoIds\[i\]\)\)\)/);
  const tela = readFileSync("src/app/(dashboard)/admin/contratos/[id]/page.tsx", "utf8");
  assert.match(tela, /data-testid="admin-pagamento-documento"/);
  assert.match(tela, /\{c\.estadosDocumento\[i\] && \(\s*<span className="text-muted" data-testid="admin-pagamento-documento"/);
  assert.match(tela, /ROTULO_ESTADO_DOCUMENTO\[c\.estadosDocumento\[i\]!\]/);
  assert.doesNotMatch(tela, /\/api\/documentos\//);
});

test("A3 o relatório anual do proprietário leva os PDFs do ano e o informe, só os dele", () => {
  const rota = readFileSync("src/app/api/recibos/[relatorio]/route.ts", "utf8");
  const ano = rota.slice(rota.indexOf('if (relatorio === "ano")'), rota.indexOf('return erro(404, "Relatório não encontrado.")'));
  assert.match(ano, /pdfsDosDocumentos\(doAno\.map\(\(r\) => r\.id\)\)/);
  assert.match(ano, /informe-anual-\$\{anoParam\}\.pdf/);
  const recibos = readFileSync("src/lib/data/recibos.ts", "utf8");
  assert.match(recibos, /\.eq\(lado, s\.userId\)\.in\("tipo", TIPOS\)/);
  assert.match(recibos, /const TIPOS: TipoRecibo\[\] = \["recibo_aluguel", "comprovante_caucao", "termo_devolucao_caucao"\]/);
});
