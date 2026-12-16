/*
  Segurança F2b — a confirmação extra chega aos dados fiscais: cadastrar o documento (CPF, ou CNPJ, razão social e CPF
  do representante) e mudar a resposta "emite nota fiscal da locação". Os dois só gravam depois do código da confirmação
  extra (o mesmo da F2a). As colunas fiscais já não se gravam pela sessão (0052: revoke update em profiles), por isso
  não há migração. "Pagar" não tem ação no site (ver Dúvidas do PR).
  Roda: node --test --experimental-strip-types src/lib/seguranca/confirmacao-dinheiro-fiscal.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");
const corpoDe = (src: string, nome: string) => {
  const f = src.slice(src.indexOf(`export async function ${nome}(`));
  return f.slice(0, f.indexOf("\n}\n"));
};

test("CF-1 salvarMeuDocumento: valida, depois o código, depois grava pelo admin", () => {
  const a = ler("src/lib/data/perfil-actions.ts");
  assert.match(a, /export async function salvarMeuDocumento\(input: Omit<DocumentoInput, "tipo"> & \{ emiteNotaLocacao\?: boolean \| null \}, codigo: string\)/);
  const c = corpoDe(a, "salvarMeuDocumento");
  const iVal = c.indexOf("if (!nota.ok) return");
  // Cura da Pista 3 (#4719): a guarda única; a recusa é provada por comportamento em codigo-guarda-acoes.test.ts.
  const iCod = c.indexOf("await exigirCodigoDinheiro(");
  const iEsc = c.indexOf('admin.from("profiles").update(update)');
  assert.ok(iVal > 0 && iCod > iVal && iEsc > iCod, "valida → código → grava");
  assert.match(c, /return \{ ok: false, error: MSG_CODIGO_DINHEIRO \}/);
});

test("CF-2 salvarMinhaNotaLocacao: o código antes de gravar", () => {
  const a = ler("src/lib/data/perfil-actions.ts");
  assert.match(a, /export async function salvarMinhaNotaLocacao\(resposta: boolean, codigo: string\)/);
  const c = corpoDe(a, "salvarMinhaNotaLocacao");
  // Cura da Pista 3 (#4719): a guarda única; a recusa é provada por comportamento em codigo-guarda-acoes.test.ts.
  const iCod = c.indexOf("await exigirCodigoDinheiro(");
  const iEsc = c.indexOf('admin.from("profiles").update({ emite_nota_locacao');
  assert.ok(iCod > 0 && iEsc > iCod, "código → grava");
  assert.match(c, /return \{ ok: false, error: MSG_CODIGO_DINHEIRO \}/);
});

test("CF-3 o passo do código é um componente só, com os textos da confirmação extra", () => {
  const k = ler("src/components/seguranca/confirmar-com-codigo.tsx");
  assert.match(k, /export function ConfirmarComCodigo\(/);
  for (const t of ["confirmacao", "codigo", "confirmar", "outro-codigo", "cancelar"]) assert.match(k, new RegExp(`data-testid=\\{\`\\$\\{prefixo\\}-${t}\`\\}`), t);
  assert.match(k, /\{TEXTOS_CONFIRMAR_DINHEIRO\.explicacao\}/);
  assert.match(k, /normalizarCodigo\(/);
  assert.match(k, /disabled=\{ocupado \|\| !codigoCompleto\(codigo\)\}/);
});

test("CF-4 a seção do documento: valida antes de pedir o código; os dois caminhos levam o código", () => {
  const tudo = ler("src/components/account/conta-secoes.tsx");
  const s = tudo.slice(tudo.indexOf("export function DocumentoPessoa()"));
  assert.match(s, /salvarMeuDocumento\(entradaDoc, codigo\)/);
  assert.match(s, /salvarMinhaNotaLocacao\(notaPendente, codigo\)/);
  assert.match(s, /<ConfirmarComCodigo\s+prefixo="documento"/);
  assert.match(s, /<ConfirmarComCodigo\s+prefixo="nota-locacao"/);
  const salvar = s.slice(s.indexOf("  async function salvar(e: React.FormEvent)"), s.indexOf("  async function salvarNota("));
  assert.ok(salvar.indexOf("validarDocumento(") > 0 && salvar.indexOf("validarDocumento(") < salvar.indexOf("enviarCodigoDeDinheiro()"), "valida antes do código");
  const iRet = salvar.indexOf("if (!v.ok) return setErro(v.erro);");
  assert.ok(iRet > 0 && iRet < salvar.indexOf("enviarCodigoDeDinheiro()"), "o documento inválido para antes do código");
  assert.ok(salvar.indexOf("emiteNotaLocacaoParaGravar(") > 0 && salvar.indexOf("emiteNotaLocacaoParaGravar(") < salvar.indexOf("enviarCodigoDeDinheiro()"));
  const nota = s.slice(s.indexOf("  async function salvarNota("));
  assert.match(nota.slice(0, nota.indexOf("\n  }\n")), /enviarCodigoDeDinheiro\(\)/);
});
