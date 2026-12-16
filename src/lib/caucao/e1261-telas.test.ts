/*
  E1261 PR 1 — o lado do dono: o cartão do contrato com o parecer (ESPEC-E1261 v11, secções 3, 10.2 e 10.3; lote 21).
   - R13: "aguardando parecer" com a conferência de saída ainda aberta: o cartão não mostra "Dar o parecer"; a linha do
     lote 21 aparece no lugar dele, com as duas datas;
   - R14: a conferência fecha, ou a janela dela acaba: a linha sai e o botão aparece;
   - R7: fora do regime dos itens, o cartão não oferece o parecer;
   - o formulário usa os textos do coordenador e as ações do ficheiro próprio; a leitura vive no servidor, com a chave dentro.
  Roda: node --test src/lib/caucao/e1261-telas.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const P = (await import("./parecer.ts")) as unknown as Record<string, unknown>;
const ler = (p: string) => (existsSync(p) ? readFileSync(p, "utf8") : "");

test("R7, R13 e R14. o que o cartão do dono mostra: nada fora do regime dos itens; a linha do lote 21 com a conferência aberta; o botão com ela fechada", () => {
  const f = P.oQueOCartaoDoParecerMostra as (p: { podeDar: boolean; conferenciaAberta: boolean }) => string;
  assert.equal(typeof f, "function", "oQueOCartaoDoParecerMostra existe");
  assert.equal(f({ podeDar: false, conferenciaAberta: false }), "nada");
  assert.equal(f({ podeDar: false, conferenciaAberta: true }), "nada");
  assert.equal(f({ podeDar: true, conferenciaAberta: true }), "linha");
  assert.equal(f({ podeDar: true, conferenciaAberta: false }), "botao");
});

test("o componente do parecer: os textos do coordenador, a linha no lugar do botão e as duas ações", () => {
  const c = ler("src/components/caucao/parecer-dono.tsx");
  assert.ok(c, "o componente existe");
  assert.match(c, /oQueOCartaoDoParecerMostra\(/);
  assert.match(c, /linhaParecerAbreEm\(/);
  assert.match(c, /data-testid="parecer-linha-abre-em"/);
  assert.match(c, /data-testid="parecer-dar"/);
  assert.match(c, /textoAguardandoParecerDono\(/);
  for (const t of ["PERGUNTA_PARECER", "RESPOSTAS_PARECER", "LINHA_DESGASTE", "TEXTO_ITEM_SEM_FOTO", "textoConfirmarSemDesconto(", "textoBotaoEnviarParecer("]) assert.ok(c.includes(t), t);
  assert.match(c, /darParecerDaCaucao\(/);
  assert.match(c, /enviarComprovanteDoDesconto\(/);
  assert.match(c, /SeletorArquivo/, "o seletor da casa, não o campo nativo");
  assert.doesNotMatch(c, /type="file"/);
});

test("lote 27: os rótulos do formulário — \"Incluir outro desconto\"; \"Confirmar\" só na janela do \"Sim, sem desconto\"; sem PROPOSTA DE TEXTO", () => {
  const c = ler("src/components/caucao/parecer-dono.tsx");
  assert.ok(c.includes(">\n                  Incluir outro desconto\n") || /Incluir outro desconto/.test(c), "o rótulo novo");
  assert.doesNotMatch(c, /Mais um desconto/, "o rótulo antigo sai");
  const janela = c.slice(c.indexOf('data-testid="parecer-confirmar-sem-desconto"'), c.indexOf('{resposta === "com" && ('));
  assert.match(janela, />\s*Confirmar\s*</, "Confirmar na janela do Sim, sem desconto");
  assert.equal(c.match(/>\s*Confirmar\s*</g)?.length, 1, "e só lá");
  assert.match(c, /textoBotaoEnviarParecer\(\{ n: linhas\.length, pleiteado \}\)/, "o botão final");
  assert.doesNotMatch(c, /PROPOSTA DE TEXTO/, "os rótulos aprovados no lote 27");
  // ASSERÇÃO ALTERADA (vistoria em tudo, decisão do Daniel de 13/12): o rótulo diz Item da vistoria de saída.
  for (const r of ["Item da vistoria de saída", "Foto de entrada", "Tipo", "Valor", "Escolha", "Enviar o comprovante (orçamento ou nota)", "Trocar o comprovante", "Não foi possível enviar o arquivo. Confira o tamanho e tente de novo."]) assert.ok(c.includes(r), r);
});

test("a leitura do parecer: no servidor, com a chave dentro; a página passa-a ao cartão do contrato", () => {
  const l = ler("src/lib/data/parecer-dados.ts");
  assert.ok(l, "a leitura existe");
  assert.match(l, /import "server-only"/);
  assert.match(l, /export async function pareceresDosContratos\(/);
  assert.match(l, /if \(!CAUCAO_PRAZOS_ATIVA \|\| !diaDoCorte\(\)\) return \{\}/, "a chave dentro: sem ela, nada");
  assert.match(l, /podeDarParecer\(/, "a mesma regra do regime da ação");
  assert.match(l, /linkProtegidoDe\(/, "as fotos pelo link protegido");
  const page = ler("src/app/(dashboard)/dashboard/contratos/page.tsx");
  assert.match(page, /pareceresDosContratos\(ids\)/);
  const cli = ler("src/app/(dashboard)/dashboard/contratos/contratos-client.tsx");
  assert.match(cli, /<ParecerDaCaucaoDono[^>]*parecer=\{parecer\}/);
});
