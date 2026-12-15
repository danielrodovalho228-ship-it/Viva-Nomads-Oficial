/*
  E1486 peça 6 — os degraus do perfil por papel (mockup mockups-perfil-degraus-telefone.html, ecrã 1).
  Regra de fundo do mockup: os degraus e as portas leem da MESMA fonte — o que o perfil diz que falta é exatamente o que a
  candidatura e a publicação vão pedir. A trava confere a lógica pura contra as funções das portas (nome e telefone da
  publicação, documento fiscal da aprovação e do contrato, documentos do morador do contrato) e a fiação no código.
  Roda: node --test --experimental-strip-types src/lib/onboarding/e1486-degraus-papel.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { degrausPorPapel, estadoDoBloco, type FatosPapeis } from "./degraus-papel.ts";
import { perfilDonoCompleto } from "../anuncio/perfil-dono.ts";
import { documentoCompleto } from "../documento-pessoa.ts";
import { documentosInquilinoCompletos } from "../documentos-inquilino.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(p, "utf8"));

/** O exemplo do mockup: conta feita, sem documentos do morador, sem CPF, sem imóvel com documento. */
const EXEMPLO: FatosPapeis = {
  email: "paulo@exemplo.com.br",
  emailConfirmado: true,
  nome: "Paulo Teste",
  telefone: "34991234567",
  temFoto: false,
  linkedin: null,
  documento: null,
  docsMorador: [],
  imovelComDocumentoAprovado: false,
};
const bloco = (f: FatosPapeis, id: string) => degrausPorPapel(f).find((b) => b.id === id)!;
const linha = (f: FatosPapeis, b: string, id: string) => bloco(f, b).linhas.find((l) => l.id === id);

test("DP-1: três blocos, pela ordem e com os títulos do mockup; o exemplo dá os estados do desenho", () => {
  const bs = degrausPorPapel(EXEMPLO);
  assert.deepEqual(bs.map((b) => b.titulo), ["A sua conta", "Para pedir para morar", "Para publicar um imóvel"]);
  assert.deepEqual(bs.map((b) => b.estado), ["Feita", "Falta 1 coisa", "Faltam 2 coisas"]);
  assert.deepEqual(bloco(EXEMPLO, "conta").linhas.map((l) => l.titulo), ["E-mail confirmado", "Nome completo", "Foto", "Telefone guardado"]);
  assert.deepEqual(bloco(EXEMPLO, "morar").linhas.map((l) => l.titulo), ["Nome e telefone", "Documentos do morador"]);
  assert.deepEqual(bloco(EXEMPLO, "publicar").linhas.map((l) => l.titulo), ["Dados fiscais (CPF ou CNPJ)", "Documento do imóvel"]);
  assert.equal(linha(EXEMPLO, "conta", "telefone")!.texto, "(34) 99123-4567. A verificação por código chega em breve e não bloqueia nada até lá.");
  assert.equal(linha(EXEMPLO, "morar", "nome-telefone")!.texto, "Os da sua conta, já feitos.");
  assert.equal(linha(EXEMPLO, "publicar", "documento-imovel")!.texto, "Entra na etapa 9 do anúncio, um por imóvel.");
});

test("DP-2: a mesma fonte das portas — nome e telefone, documento fiscal e documentos do morador", () => {
  const nomes = ["Paulo Teste", "A", "", null, "Maria da Silva"];
  const fones = ["34991234567", "123", "", null, "+5534991234567"];
  for (const nome of nomes)
    for (const telefone of fones) {
      const f = { ...EXEMPLO, nome, telefone };
      const porta = perfilDonoCompleto({ full_name: nome, phone: telefone });
      assert.equal(linha(f, "morar", "nome-telefone")!.feito, porta, `morar ${nome}/${telefone}`);
      // Publicar: a linha só aparece quando a porta da publicação a recusa (o mockup não a mostra feita).
      assert.equal(!!linha(f, "publicar", "nome-telefone"), !porta, `publicar ${nome}/${telefone}`);
    }
  const docs = [null, { person_type: "pf", cpf: "52998224725" }, { person_type: "pf", cpf: "11111111111" }, { person_type: "pj", cnpj: "11222333000181", company_name: "Empresa", cpf_representante: "52998224725" }, { person_type: "pj", cnpj: "11222333000181", company_name: "", cpf_representante: "52998224725" }];
  for (const documento of docs) {
    const f = { ...EXEMPLO, documento };
    assert.equal(linha(f, "publicar", "fiscal")!.feito, documentoCompleto(documento), JSON.stringify(documento));
  }
  for (const tipos of [[], ["identidade"], ["identidade", "renda"], ["identidade", "vinculo"], ["renda", "vinculo"]]) {
    const f = { ...EXEMPLO, docsMorador: tipos };
    assert.equal(linha(f, "morar", "documentos")!.feito, documentosInquilinoCompletos(tipos), tipos.join("+"));
  }
});

test("DP-3: o estado conta só o que falta e é exigido; foto e LinkedIn são opcionais e nunca contam", () => {
  assert.equal(estadoDoBloco("conta", 0), "Feita");
  assert.equal(estadoDoBloco("morar", 0), "Tudo pronto");
  assert.equal(estadoDoBloco("publicar", 1), "Falta 1 coisa");
  assert.equal(estadoDoBloco("publicar", 3), "Faltam 3 coisas");
  const tudo: FatosPapeis = { ...EXEMPLO, temFoto: true, documento: { person_type: "pf", cpf: "52998224725" }, docsMorador: ["identidade", "renda"], imovelComDocumentoAprovado: true };
  assert.deepEqual(degrausPorPapel(tudo).map((b) => b.faltam), [0, 0, 0]);
  const semNada: FatosPapeis = { ...EXEMPLO, emailConfirmado: false, nome: null, telefone: null, linkedin: false };
  assert.equal(bloco(semNada, "conta").faltam, 3, "e-mail, nome e telefone (a foto e o LinkedIn não contam)");
  assert.equal(bloco(semNada, "conta").estado, "Faltam 3 coisas");
  assert.equal(bloco(semNada, "publicar").faltam, 3, "nome e telefone, fiscal, documento do imóvel");
  assert.ok(linha(semNada, "conta", "foto")!.opcional && linha(semNada, "conta", "linkedin")!.opcional);
});

test("DP-4: o que falta leva direto a onde se resolve; o que está feito não tem ação", () => {
  const semNada: FatosPapeis = { ...EXEMPLO, nome: null, telefone: null };
  assert.deepEqual(linha(semNada, "conta", "nome")!.acao, { rotulo: "Preencher", href: "/dashboard/conta/perfil" });
  assert.deepEqual(linha(semNada, "conta", "telefone")!.acao, { rotulo: "Informar", href: "/dashboard/conta/dados#celular" });
  assert.deepEqual(linha(EXEMPLO, "conta", "foto")!.acao, { rotulo: "Adicionar", href: "/dashboard/conta/perfil" });
  assert.deepEqual(linha(EXEMPLO, "morar", "documentos")!.acao, { rotulo: "Enviar", href: "/dashboard/candidaturas" });
  assert.deepEqual(linha(EXEMPLO, "publicar", "fiscal")!.acao, { rotulo: "Preencher", href: "/dashboard/conta/dados#documento" });
  assert.equal(linha(EXEMPLO, "publicar", "documento-imovel")!.acao, null, "o documento entra no anúncio, não na Conta");
  for (const b of degrausPorPapel({ ...EXEMPLO, temFoto: true })) for (const l of b.linhas) if (l.feito) assert.equal(l.acao, null, `${b.id}/${l.id}`);
});

test("DP-5: LinkedIn só com a chave ligada (null = linha some); o selo diz \"LinkedIn conectado\", nunca \"verificado\"", () => {
  assert.equal(linha(EXEMPLO, "conta", "linkedin"), undefined);
  const ligado = linha({ ...EXEMPLO, linkedin: true }, "conta", "linkedin")!;
  assert.equal(ligado.selo, "LinkedIn conectado");
  assert.equal(ligado.acao, null);
  const desligado = linha({ ...EXEMPLO, linkedin: false }, "conta", "linkedin")!;
  assert.equal(desligado.acao?.rotulo, "Conectar");
  assert.doesNotMatch(JSON.stringify(degrausPorPapel({ ...EXEMPLO, linkedin: true })), /verificad/i);
});

test("DP-6: a fiação — a tela lê os blocos do servidor, que leem a mesma fonte; as portas seguem nas mesmas funções", () => {
  const tela = ler("src/components/account/degraus-perfil.tsx");
  assert.match(tela, /meusDegrausPorPapel\(\)/);
  assert.match(tela, /data-testid="degraus-perfil"/);
  assert.match(tela, /data-testid="degraus-perfil-tentar"/);
  assert.match(tela, /PERFIL_ATUALIZADO/);
  assert.match(tela, /O seu perfil/);
  const acao = ler("src/lib/data/papeis-actions.ts");
  const corpo = acao.slice(acao.indexOf("export async function meusDegrausPorPapel"));
  assert.match(corpo, /degrausPorPapel\(/);
  assert.match(corpo, /from\("documentos_inquilino"\)/);
  assert.match(corpo, /from\("qualification_checklists"\)/);
  // Achado 61: cada leitura falhada (perfil, documentos do morador, imóveis) lança — nunca vira "falta".
  const fim = corpo.indexOf("\n}\n");
  const so = corpo.slice(0, fim);
  for (const r of [/if \(error\) throw new Error/, /if \(docs\.error\) throw new Error/, /if \(imoveis\.error\) throw new Error/]) assert.match(so, r);
  assert.match(ler("src/lib/data/actions.ts"), /perfilDonoCompleto\(/, "a porta da publicação");
  assert.match(ler("src/lib/data/documentos-admin.ts"), /motivoBloqueioAprovacao\(/, "a porta da aprovação do documento");
  const pura = ler("src/lib/onboarding/degraus-papel.ts");
  for (const f of ["perfilDonoCompleto(", "documentoCompleto(", "documentosInquilinoCompletos("]) assert.ok(pura.includes(f), f);
});
