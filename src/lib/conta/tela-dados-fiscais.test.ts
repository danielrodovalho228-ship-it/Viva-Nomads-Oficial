import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { LINK_DOCUMENTO } from "../documento-pessoa.ts";
import { DESTINOS_DO_MAPA, LACUNAS_DO_MAPA, menuUnico, type ContaDoMenu } from "../menu-unico/menu-unico.ts";
import { tituloDaTelaApp } from "../nav-mobile.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import {
  HREF_DADOS_FISCAIS,
  HREF_EDITAR_DADOS_FISCAIS,
  LEGENDA_DADOS_FISCAIS,
  ROTULO_EDITAR_DADOS_FISCAIS,
  TEXTO_DO_RECIBO,
  TITULO_DADOS_FISCAIS,
  APOIO_TIPO_DONO,
  APOIO_TIPO_MORADOR,
  linhasDosDadosFiscais,
  papelFiscalDoModo,
} from "./tela-dados-fiscais.ts";

/*
  Menu, tela 13 (mockup menu-destinos-celular.html, ramo mockups): Conta › Dados fiscais. O tipo (pessoa física ou
  jurídica), o documento mascarado e o endereço que sai no recibo, com o cartão "O recibo de aluguel". Só LÊ o que a
  Conta › Meus dados já guarda (profiles: person_type, cpf, cnpj); a edição continua no formulário de lá (#documento).
  Sem migração nova e sem o código dos #4621/#4622 (E1460).
  Roda: node --test --experimental-strip-types src/lib/conta/tela-dados-fiscais.test.ts
*/
const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");
const PAGINA = "src/app/(dashboard)/dashboard/conta/dados-fiscais/page.tsx";
const DADOS = "src/lib/data/tela-dados-fiscais.ts";
const CPF = "52998224725";
const CNPJ = "11222333000181";

test("DF-1: pessoa física com CPF — o tipo, o CPF só com o miolo e o endereço do recibo", () => {
  const l = linhasDosDadosFiscais({ person_type: "pf", cpf: CPF }, "dono");
  assert.deepEqual(
    l.map((x) => [x.id, x.rotulo, x.valor, x.tom]),
    [
      ["tipo", "Tipo", "Pessoa física", "ok"],
      ["documento", "CPF", "***.982.247-**", "ok"],
      ["endereco", "Endereço no recibo", null, "neutro"],
    ],
  );
  // Asserção alterada (CD-7, classe C): a apoio do Tipo passou a depender do papel; a do dono continua esta, à letra.
  assert.equal(l[0].apoio, "como você recebe os aluguéis");
  assert.equal(l[1].apoio, "guardado, nunca mostrado por inteiro");
  // O recibo leva o endereço da casa alugada (enderecoDoDocumento em lib/fiscal/documento.ts); não há endereço fiscal
  // da pessoa guardado, e a tela não inventa um campo para ele.
  assert.equal(l[2].apoio, "o do imóvel alugado, em cada recibo");
  assert.equal(l[2].href, null);
});

test("DF-2: pessoa jurídica — CNPJ com a raiz e a razão social", () => {
  const l = linhasDosDadosFiscais({ person_type: "pj", cnpj: CNPJ, company_name: "  Casa Boa   Ltda ", cpf_representante: CPF }, "dono");
  assert.deepEqual(
    l.map((x) => [x.id, x.rotulo, x.valor, x.tom]),
    [
      ["tipo", "Tipo", "Pessoa jurídica", "ok"],
      ["documento", "CNPJ", "11.222.333/****-**", "ok"],
      ["razao", "Razão social", "Casa Boa Ltda", "ok"],
      ["endereco", "Endereço no recibo", null, "neutro"],
    ],
  );
  // PJ sem razão social: a linha diz o que falta, não some.
  const sem = linhasDosDadosFiscais({ person_type: "pj", cnpj: CNPJ, company_name: " " }, "dono");
  assert.deepEqual(sem.find((x) => x.id === "razao")!.valor, "Por informar");
  assert.equal(sem.find((x) => x.id === "razao")!.tom, "atencao");
});

test("DF-3: sem nada gravado — 'Por informar', a atenção e o caminho para preencher", () => {
  for (const p of [null, undefined, {}, { person_type: null, cpf: null }, { person_type: "pf", cpf: "123" }]) {
    const l = linhasDosDadosFiscais(p, "dono");
    const doc = l.find((x) => x.id === "documento")!;
    assert.equal(doc.valor, "Por informar", JSON.stringify(p));
    assert.equal(doc.tom, "atencao");
    assert.equal(doc.href, LINK_DOCUMENTO);
  }
  // Sem o tipo gravado, o tipo também está por informar (nunca "Pessoa física" por omissão).
  const t = linhasDosDadosFiscais({ cpf: null }, "dono").find((x) => x.id === "tipo")!;
  assert.deepEqual([t.valor, t.tom, t.href], ["Por informar", "atencao", LINK_DOCUMENTO]);
  // Com o dado, as linhas não levam a lado nenhum: a edição é o botão do fim.
  for (const x of linhasDosDadosFiscais({ person_type: "pf", cpf: CPF }, "dono")) assert.equal(x.href, null, x.id);
});

test("DF-4: o número inteiro nunca sai na tela", () => {
  const tudo = JSON.stringify([
    linhasDosDadosFiscais({ person_type: "pf", cpf: CPF }, "dono"),
    linhasDosDadosFiscais({ person_type: "pj", cnpj: CNPJ, company_name: "X Ltda", cpf_representante: CPF }, "dono"),
    linhasDosDadosFiscais({ person_type: "pf", cpf: "529.982.247-25" }, "dono"),
  ]);
  assert.doesNotMatch(tudo, /52998224725|529\.982\.247-25|11222333000181|0001-81/);
});

test("DF-5: o cartão do recibo diz só o que é verdade hoje, em 'você'", () => {
  // emitir.ts: o recibo de locação sai a cada pagamento e vai por e-mail às duas partes; nota-locacao.ts: a Viva não
  // emite a nota da locação, só o documento da própria taxa.
  assert.match(TEXTO_DO_RECIBO, /A cada pagamento confirmado/);
  assert.match(TEXTO_DO_RECIBO, /recibo de locação/);
  assert.match(TEXTO_DO_RECIBO, /por e-mail aos dois lados/);
  assert.match(TEXTO_DO_RECIBO, /A Viva não emite a nota fiscal da locação/);
  // Nada do que ainda não está na main: o anexo do contador e a pendência dos dados são dos #4622/#4621.
  assert.doesNotMatch(TEXTO_DO_RECIBO, /anex|pendência|contabilidade/i);
  for (const t of [TEXTO_DO_RECIBO, LEGENDA_DADOS_FISCAIS, ROTULO_EDITAR_DADOS_FISCAIS, JSON.stringify(linhasDosDadosFiscais(null, "dono")), JSON.stringify(linhasDosDadosFiscais(null, "morador"))])
    assert.doesNotMatch(t, /\b(tu|teu|tua|teus|tuas|podes|recebes|contigo)\b/i);
  assert.equal(HREF_EDITAR_DADOS_FISCAIS, LINK_DOCUMENTO);
});

test("DF-6: a página só lê; a edição fica em Meus dados; nenhum código do E1460", () => {
  assert.ok(existsSync(new URL(`../../../${PAGINA}`, import.meta.url)));
  const pag = fonteSemComentarios(ler(PAGINA));
  // Asserção alterada (cura CD-1 da Pista 4): a cabeça do mockup (cabecaDoMenu), com o subtítulo só para leitor de tela.
  // Asserção alterada (cura da casca da Conta, SEQ-1): a secção é a da própria tela, não a Dados.
  assert.match(pag, /<CascaConta ativo="dados-fiscais" cabecaDoMenu titulo=\{TITULO_DADOS_FISCAIS\} subtitulo=\{LEGENDA_DADOS_FISCAIS\}>/);
  assert.match(pag, /export const dynamic = "force-dynamic"/);
  assert.match(pag, /variant="fim"/);
  assert.match(pag, /href=\{HREF_EDITAR_DADOS_FISCAIS\}/);
  assert.match(pag, /testId="dados-fiscais-recibo"/);
  assert.doesNotMatch(pag, /<form|Guardar|"use client"/);
  const dados = fonteSemComentarios(ler(DADOS));
  assert.match(dados, /^import "server-only";/);
  assert.match(dados, /\.select\("person_type, cpf, cnpj, company_name"\)/);
  assert.match(dados, /\.eq\("id", user\.id\)/);
  assert.doesNotMatch(dados, /\.(update|insert|upsert|delete)\(/);
  // Uma leitura que falha não vira "Por informar": a tela avisa.
  assert.match(dados, /if \(r\.error\) return \{ falhou: true \};/);
  assert.match(dados, /if \(!admin\) return \{ falhou: true \};/);
  assert.match(pag, /d\.falhou/);
  for (const f of [pag, dados]) assert.doesNotMatch(f, /fiscal\/dados-fiscais|anexo-contador|recibosAEspera/);
});

test("DF-7: o menu leva à tela própria, com o nome dela; a 13 sai das lacunas", () => {
  assert.equal(HREF_DADOS_FISCAIS, "/dashboard/conta/dados-fiscais");
  assert.equal(DESTINOS_DO_MAPA.dadosFiscais, HREF_DADOS_FISCAIS);
  assert.ok(!LACUNAS_DO_MAPA.some((l) => l.tela === 13));
  const conta: ContaDoMenu = { morador: true, proprietario: true, avaliador: false, equipe: false, estadiaAtiva: false, imoveisAtivos: 1, indicacoes: false };
  const folha = menuUnico(conta).itens.find((i) => i.id === "conta")!.filhos!.find((f) => f.id === "dados-fiscais")!;
  assert.deepEqual([folha.rotulo, folha.href], [TITULO_DADOS_FISCAIS, HREF_DADOS_FISCAIS]);
  assert.equal(TITULO_DADOS_FISCAIS, "Dados fiscais");
  assert.equal(tituloDaTelaApp(HREF_DADOS_FISCAIS), "Dados fiscais");
  // Asserção alterada (CC-4b, seguimento da casca, coordenador 16/12): a faixa de Dados dizia "Conta" (pendente de
  // decisão); agora diz o nome de secoes.ts, "Dados". A mesma igualdade exata; o que a linha prende (a tela 13 não
  // empresta o nome a Dados, nem Dados à 13) continua.
  assert.equal(tituloDaTelaApp("/dashboard/conta/dados"), "Dados");
});

/*
  CD-7 (classe C, ordem do Gerente): "como você recebe os aluguéis" só vale para o dono. Para o morador, a apoio do Tipo
  é "como você aparece no recibo como quem paga" (texto do coordenador). O papel é o modo da sessão no servidor
  (resolveInitialMode, o mesmo da casca); sem modo (conta nova) ou com a leitura a falhar, é morador, o papel que toda
  conta tem (estadoDosPapeis). As outras linhas não mudam com o papel.
*/
test("CD-7: a apoio do Tipo segue o papel — dono recebe os aluguéis, morador aparece como quem paga", () => {
  assert.equal(APOIO_TIPO_DONO, "como você recebe os aluguéis");
  assert.equal(APOIO_TIPO_MORADOR, "como você aparece no recibo como quem paga");
  for (const perfil of [{ person_type: "pf", cpf: CPF }, { person_type: "pj", cnpj: CNPJ, company_name: "Casa Boa Ltda" }, null]) {
    const dono = linhasDosDadosFiscais(perfil, "dono");
    const morador = linhasDosDadosFiscais(perfil, "morador");
    assert.equal(dono.find((x) => x.id === "tipo")!.apoio, APOIO_TIPO_DONO, JSON.stringify(perfil));
    assert.equal(morador.find((x) => x.id === "tipo")!.apoio, APOIO_TIPO_MORADOR, JSON.stringify(perfil));
    // Só a apoio do Tipo muda: o resto das linhas é igual para os dois papéis.
    const semApoioDoTipo = (ls: typeof dono) => ls.map((x) => (x.id === "tipo" ? { ...x, apoio: "" } : x));
    assert.deepEqual(semApoioDoTipo(morador), semApoioDoTipo(dono), JSON.stringify(perfil));
  }
});

test("CD-7: o papel fiscal sai do modo da sessão; sem modo, é morador", () => {
  assert.equal(papelFiscalDoModo("owner"), "dono");
  assert.equal(papelFiscalDoModo("tenant"), "morador");
  assert.equal(papelFiscalDoModo(null), "morador");
  assert.equal(papelFiscalDoModo(undefined), "morador");
});

test("CD-7: a tela passa o papel da sessão às linhas (o modo do servidor, com a falha a cair em morador)", () => {
  const pagina = fonteSemComentarios(ler(PAGINA));
  assert.match(pagina, /resolveInitialMode\(\)\.catch\(\(\) => null\)/);
  assert.match(pagina, /linhasDosDadosFiscais\(d\.perfil, papelFiscalDoModo\(modo\)\)/);
});
