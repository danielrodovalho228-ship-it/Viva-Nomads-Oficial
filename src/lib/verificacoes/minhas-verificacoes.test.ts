import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { EstadoIdentidade } from "../identidade/estado.ts";
import {
  HREF_MINHAS_VERIFICACOES,
  TITULO_MINHAS_VERIFICACOES,
  linhaDaIdentidadeVerif,
  linhaDoEmail,
  linhaDoTelefone,
  mesAnoDaValidade,
  paraQueServe,
  validadeDaIdentidade,
} from "./minhas-verificacoes.ts";

/*
  Menu, tela 5 (mockup menu-destinos-celular.html, ramo mockups): Ferramentas do morador › Minhas verificações. O
  estado da identidade (fonte única estadoIdentidadeDe), do telefone e do e-mail (situacaoDoInquilino + telefoneConfirmado,
  com a chave SMS_ATIVO), a validade da identidade (CAF_VALIDADE_MESES), o "Para que serve" e "Ver a minha conta".
  Roda: node --test --experimental-strip-types src/lib/verificacoes/minhas-verificacoes.test.ts
*/
const ler = (p: string) => readFileSync(p, "utf8");
const ident = (o: Partial<EstadoIdentidade>): EstadoIdentidade => ({ estado: "em_breve", texto: "", validoAte: null, vencidaEm: null, acao: null, ...o });

test("MV-1: a identidade pela fonte única, com o texto do mockup e sem prometer o que não existe", () => {
  assert.deepEqual(linhaDaIdentidadeVerif(ident({ estado: "confirmada", validoAte: "2027-11-18T12:00:00Z" })), {
    titulo: "Identidade",
    detalhe: "confirmada com documento e selfie",
    estado: "Confirmada",
    tom: "ok",
    href: null,
  });
  const venc = linhaDaIdentidadeVerif(ident({ estado: "vencida", acao: { texto: "Confirmar de novo", href: "/dashboard/verificacao" } }));
  assert.deepEqual([venc.estado, venc.tom, venc.href], ["Vencida", "atencao", "/dashboard/verificacao"]);
  assert.deepEqual([linhaDaIdentidadeVerif(ident({ estado: "conferida_equipe" })).estado, linhaDaIdentidadeVerif(ident({ estado: "conferida_equipe" })).tom], ["Conferida", "ok"]);
  const breve = linhaDaIdentidadeVerif(ident({ estado: "em_breve" }));
  assert.deepEqual([breve.estado, breve.tom, breve.href], ["Por confirmar", "neutro", null]);
  assert.match(breve.detalhe, /nada fica travado/);
  assert.equal(linhaDaIdentidadeVerif(ident({ estado: "simulavel", acao: { texto: "x", href: "/dashboard/verificacao" } })).href, "/dashboard/verificacao");
  for (const l of [linhaDaIdentidadeVerif(null), linhaDaIdentidadeVerif(ident({ estado: "indisponivel" }))]) assert.deepEqual([l.estado, l.tom, l.href], ["Não foi possível ler agora", "neutro", null]);
});

test("MV-2: o telefone segue a regra única e a chave SMS — sem SMS aberto, nada de prometer o código", () => {
  assert.deepEqual(linhaDoTelefone(true, false), { titulo: "Telefone", detalhe: "confirmado por código", estado: "Confirmado", tom: "ok", href: null });
  assert.deepEqual(linhaDoTelefone(true, true).estado, "Confirmado");
  const falta = linhaDoTelefone(false, true);
  assert.deepEqual([falta.estado, falta.tom, falta.href], ["Falta confirmar", "atencao", "/dashboard/conta/dados#celular"]);
  assert.match(falta.detalhe, /código por SMS/);
  const fechado = linhaDoTelefone(false, false);
  assert.deepEqual([fechado.estado, fechado.tom, fechado.href], ["Por confirmar", "neutro", null]);
  assert.match(fechado.detalhe, /ainda não está aberta/);
});

test("MV-3: o e-mail confirmado pelo link; sem ele, o caminho para os Dados", () => {
  assert.deepEqual(linhaDoEmail(true), { titulo: "E-mail", detalhe: "confirmado pelo link", estado: "Confirmado", tom: "ok", href: null });
  const falta = linhaDoEmail(false);
  assert.deepEqual([falta.estado, falta.tom, falta.href], ["Falta confirmar", "atencao", "/dashboard/conta/dados"]);
});

test("MV-4: a validade só com a identidade confirmada, em mês/ano, sem perder um dia numa data sem hora", () => {
  assert.equal(mesAnoDaValidade("2027-11-30"), "11/2027");
  assert.equal(mesAnoDaValidade("2027-12-01"), "12/2027");
  // Um instante segue o fuso de Brasília: 01/12 01h UTC ainda é 30/11 em São Paulo.
  assert.equal(mesAnoDaValidade("2027-12-01T01:00:00Z"), "11/2027");
  assert.equal(mesAnoDaValidade("2027-11-18T12:00:00+00:00"), "11/2027");
  assert.equal(mesAnoDaValidade("2027-13-01"), "");
  assert.equal(mesAnoDaValidade(null), "");
  assert.deepEqual(validadeDaIdentidade(ident({ estado: "confirmada", validoAte: "2027-11-18T12:00:00Z" })), { titulo: "Validade da identidade", detalhe: "vale por 12 meses", valor: "até 11/2027" });
  assert.equal(validadeDaIdentidade(ident({ estado: "confirmada", validoAte: null })), null);
  for (const e of ["vencida", "em_breve", "simulavel", "conferida_equipe", "indisponivel"] as const) assert.equal(validadeDaIdentidade(ident({ estado: e, validoAte: "2027-11-18T12:00:00Z" })), null, e);
  assert.equal(validadeDaIdentidade(null), null);
});

test("MV-5: Para que serve diz o que é verdade hoje (o selo e o pedido de moradia), com 'você'", () => {
  assert.match(paraQueServe(false), /^O selo que viaja com você mostra só o que está confirmado\./);
  assert.match(paraQueServe(false), /pedido de moradia só chega aos proprietários com o e-mail confirmado\.$/);
  assert.match(paraQueServe(true), /com o e-mail e o telefone confirmados\.$/);
  for (const t of [paraQueServe(true), paraQueServe(false)]) {
    assert.doesNotMatch(t, /\b(podes|contigo|teu|tua)\b/);
    assert.doesNotMatch(t, /perguntas|assinar contratos/);
  }
});

test("MV-6: o menu leva à tela própria; a página lê pelas fontes únicas e tem o frame do menu", () => {
  assert.equal(HREF_MINHAS_VERIFICACOES, "/dashboard/verificacoes");
  // Asserção alterada (nota C do coordenador, 17/12, PROPOSTA DE TEXTO): "As minhas verificações" passa a "Minhas verificações".
  // Asserção alterada (§34, PR de textos, 17/12): "Minhas verificações" passa a "Selos do perfil".
  assert.equal(TITULO_MINHAS_VERIFICACOES, "Selos do perfil");
  const menu = ler("src/lib/menu-unico/menu-unico.ts");
  assert.match(menu, /verificacoes: HREF_MINHAS_VERIFICACOES, \/\/ 5/);
  const p = ler("src/app/(dashboard)/dashboard/verificacoes/page.tsx");
  // Asserção alterada (§34, PR de textos, 17/12): a tela ganha a frase de topo (subtitulo).
  assert.match(p, /<TelaDoFim titulo=\{TITULO_MINHAS_VERIFICACOES\} subtitulo=\{SUBTITULO_MINHAS_VERIFICACOES\} testId="tela-verificacoes">/);
  assert.match(p, /await minhasVerificacoes\(\)/);
  for (const id of ["verificacoes-lista", "verificacoes-identidade", "verificacoes-telefone", "verificacoes-email", "verificacoes-validade", "verificacoes-para-que", "verificacoes-ver-conta"])
    assert.match(p, new RegExp(`"${id}"`), id);
  assert.match(p, /<ButtonLink href=\{HREF_VER_CONTA\} variant="fim"/);
  assert.match(p, /className=\{cn\("block font-semibold", COR_DO_FIM\.tinta, LETRA_DO_FIM\.rotulo\)\}/);
  const d = ler("src/lib/data/minhas-verificacoes.ts");
  assert.match(d, /estadoIdentidade\(admin, user\.id\)/);
  assert.match(d, /situacaoDoInquilino\(admin, user\.id\)/);
  assert.match(d, /telefoneConfirmado\(/);
  assert.match(d, /lerChaveSms\(\)/);
});

test("MV-7: a faixa do app diz o nome da tela e o Voltar leva a letra do mockup", async () => {
  const { tituloDaTelaApp } = await import("../nav-mobile.ts");
  assert.equal(tituloDaTelaApp(HREF_MINHAS_VERIFICACOES), TITULO_MINHAS_VERIFICACOES);
  assert.equal(tituloDaTelaApp("/dashboard/verificacao"), "Verificação");
  const { voltarDoFim, painelMostraVoltar } = await import("../navegacao/voltar-painel.ts");
  assert.equal(painelMostraVoltar(HREF_MINHAS_VERIFICACOES), true);
  assert.equal(voltarDoFim(HREF_MINHAS_VERIFICACOES), true);
});

/*
  E1492 (decisão do Daniel, 14/12; ordem do Gerente): a tela 5 e a tela 12 têm nomes parecidos e conteúdos diferentes.
  A tela 5 é o ESTADO das verificações da pessoa (identidade, telefone, e-mail, validade); a tela 12 são os DOCUMENTOS
  da conta e dos imóveis (Conta › Documentos e verificação, #4768). A tela 5 não lista documento de casa nenhum e diz
  onde eles moram; a tela 12, quando estiver na árvore, não lista telefone nem e-mail.
*/
test("MV-8 (E1492): a tela 5 é o estado das verificações, distinta da tela 12, e aponta para onde moram os documentos", async () => {
  const { HREF_DOCUMENTOS_DA_CONTA, NOTA_DOCUMENTOS } = await import("./minhas-verificacoes.ts");
  assert.equal(HREF_DOCUMENTOS_DA_CONTA, "/dashboard/conta/documentos-e-verificacao");
  // Asserção alterada (§34, PR de textos, 17/12): "Documentos e verificação" passa a "Documentos".
  assert.equal(NOTA_DOCUMENTOS, "Os documentos da conta e das suas casas ficam em Conta › Documentos.");
  // Nome distinto: nem "Documentos" no título da tela 5, nem o título da tela 12.
  assert.doesNotMatch(TITULO_MINHAS_VERIFICACOES, /documento/i);
  assert.notEqual(TITULO_MINHAS_VERIFICACOES, "Documentos e verificação");
  // Conteúdo distinto: só as quatro linhas do estado, nenhuma de documento de casa ou de matrícula.
  const modulo = ler("src/lib/verificacoes/minhas-verificacoes.ts");
  const titulos = [...modulo.matchAll(/const titulo = "([^"]+)"|titulo: "([^"]+)"/g)].map((m) => m[1] ?? m[2]);
  assert.deepEqual([...new Set(titulos)].sort(), ["E-mail", "Identidade", "Telefone", "Validade da identidade"]);
  const p = ler("src/app/(dashboard)/dashboard/verificacoes/page.tsx");
  assert.doesNotMatch(p, /statusPorImovel|qualification_checklists|matr[ií]cula|documentos-casa/);
  assert.doesNotMatch(ler("src/lib/data/minhas-verificacoes.ts"), /properties|qualification_checklists|statusPorImovel/);
  // A ponte para a tela 12, no fim do "Para que serve".
  assert.match(p, /<Link href=\{HREF_DOCUMENTOS_DA_CONTA\}[^>]*data-testid="verificacoes-documentos">/);
  // Asserção alterada (prova ao vivo do Gerente, 15/12, item 2): a ponte diz "das suas casas" só a quem tem casa; o texto
  // vem de notaDocumentos(v.dono) (antes, {NOTA_DOCUMENTOS} para toda a gente).
  assert.match(p, /\{notaDocumentos\(v\.dono\)\}/);
  // O par: quando a tela 12 estiver na árvore (#4768), ela não lista telefone nem e-mail, que são da tela 5.
  const t12 = "src/lib/conta/documentos-e-verificacao.ts";
  if ((await import("node:fs")).existsSync(t12)) {
    const doze = ler(t12);
    assert.doesNotMatch(doze, /titulo = "Telefone"|titulo = "E-mail"|titulo: "Telefone"|titulo: "E-mail"/);
    // Asserção alterada (cura da casca da Conta, SEQ-1): o nome da 12 vem de secoes.ts (a fonte única), que é a
    // "Documentos e verificação" do mockup.
    assert.match(doze, /TITULO_DOCUMENTOS_E_VERIFICACAO = itemDaSecao\("documentos-e-verificacao"\)\.rotulo;/);
    // Asserção alterada (§34, PR de textos, 17/12): "Documentos e verificação" passa a "Documentos".
    assert.match(ler("src/lib/conta/secoes.ts"), /id: "documentos-e-verificacao", rotulo: "Documentos"/);
  }
});

test("MV-9 (CD-6, veredito da Pista 4): a pílula do estado segue a .pill do mockup — 11,5 px, borda de 1,5 px, sem ícone — dentro das travas da casa", () => {
  const p = ler("src/app/(dashboard)/dashboard/verificacoes/page.tsx");
  // Sem ícone: com ele, "confirmada com documento e selfie" quebrava em duas linhas.
  assert.doesNotMatch(p, /lucide-react/);
  assert.doesNotMatch(p, /<Icone/);
  // A base (.pill): 11,5 px e borda de 1,5 px; o peso e o espaço ficam na grade e nos pesos da casa (Prompt 45).
  assert.match(p, /const PILULA = "inline-block shrink-0 rounded-full border-\[1\.5px\] px-3 py-1 text-\[11\.5px\] font-semibold"/);
  // .pill.ok: borda contínua #9FD3AE e fundo #EEFAF1 (a tinta #0B5136 é só do Button, MU-7).
  assert.match(p, /ok: "border-solid border-\[#9fd3ae\] bg-\[#eefaf1\] text-forest"/);
  // .pill.warn: a borda tracejada da base em #E5C07B, fundo #FDF6E3, tinta âmbar #92400E (amber-800).
  assert.match(p, /atencao: "border-dashed border-\[#e5c07b\] bg-\[#fdf6e3\] text-amber-800"/);
  // .pill (neutra): tracejada #7BA7AD, sem fundo (a tinta #0A5C63 é só do VoltarPainel, MU-10).
  assert.match(p, /neutro: cn\("border-dashed border-\[#7ba7ad\]", COR_DO_FIM\.apoio\)/);
  assert.match(p, /className=\{cn\(PILULA, TOM_DA_PILULA\[linha\.tom\]\)\} data-testid=\{`\$\{testid\}-estado`\}>\{linha\.estado\}<\/span>/);
});

/*
  Prova ao vivo do Gerente (15/12, conta inquilino1, item 2): o rodapé da tela 5 dizia a todos "os documentos da conta e
  das suas casas", e quem não tem casa nenhuma lia uma frase que não é sua. Ter casa é o fato único da conta
  (temImovelAnunciado: já anunciou um imóvel, a mesma leitura do menu).
*/
test("MV-10 (prova ao vivo, item 2): a ponte para a tela 12 fala das casas só a quem as tem", async () => {
  const { NOTA_DOCUMENTOS, NOTA_DOCUMENTOS_MORADOR, notaDocumentos } = await import("./minhas-verificacoes.ts");
  assert.equal(notaDocumentos(true), NOTA_DOCUMENTOS);
  assert.equal(notaDocumentos(false), NOTA_DOCUMENTOS_MORADOR);
  // Asserção alterada (§34, PR de textos, 17/12): "Documentos e verificação" passa a "Documentos".
  assert.equal(NOTA_DOCUMENTOS_MORADOR, "Os documentos da sua conta ficam em Conta › Documentos.");
  assert.doesNotMatch(notaDocumentos(false), /casa|imóve/i);
  // O nome do destino vem da fonte dele (nota do Gerente, 15/12: um nome por destino, sem escrever à mão).
  const { fonteSemComentarios } = await import("../fonte-sem-comentarios.ts");
  // Asserção alterada (§34, PR de textos, 17/12): o nome novo, "Documentos", também não se escreve à mão aqui.
  assert.equal(fonteSemComentarios(ler("src/lib/verificacoes/minhas-verificacoes.ts")).match(/Documentos e verificação|"Documentos"|› Documentos/g), null);
  // A leitura: o fato único do menu, sem ler as casas aqui (E1492: a tela 5 não lista documento de casa nenhum).
  const dados = ler("src/lib/data/minhas-verificacoes.ts");
  assert.match(dados, /import \{ temImovelAnunciado \} from "@\/lib\/data\/menu-actions";/);
  assert.match(dados, /dono: boolean;/);
  assert.match(dados, /temImovelAnunciado\(\)/);
});
