/*
  E1328 (Cadastro v2, etapa D, Passo 1 — Tipo): a fiação do assistente real com a vista aprovada (TipoVista).
   • W-3 (nada nasce decidido): o cadastro novo começa SEM tipo — nem no estado inicial, nem ao recomeçar; a edição carrega
     o tipo gravado. O "Continuar" sem tipo recusa com a frase aprovada, junto da lista.
   • O cabeçalho do desenho: a pergunta e a linha de ajuda; o passo inteiro dentro de v2-conteudo.
   • W-1: nada fora do bloco — o cartão do documento (TravasDePublicacao) e os atalhos (matrícula, importar, ajuda) saem
     de cima e de baixo dos tipos para os grupos fechados, na ordem do protótipo; quem chega por "Pedir ajuda para
     publicar" (?ajuda=1) encontra o grupo da ajuda aberto.
  Roda: node --test src/lib/cadastro-v2/e1328-etapa-d-passo1.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { TIPO } from "../prototipos/cadastro/textos.ts";

const ler = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const PAGINA = ler("app/(dashboard)/dashboard/imoveis/novo/page.tsx");
const TELA = ler("app/(dashboard)/dashboard/imoveis/novo/etapa-tipo.tsx");
const PROTO = ler("components/cadastro-v2/etapas-1-4.tsx");

/** O bloco do Passo 1 no assistente real (de "step === ETAPA.tipo && (" ao próximo passo). */
const blocoPasso1 = () => {
  const i = PAGINA.indexOf("{step === ETAPA.tipo && (");
  assert.ok(i > 0, "o bloco do Passo 1");
  return PAGINA.slice(i, PAGINA.indexOf("{step === ETAPA.endereco && (", i));
};

test("W-3: o cadastro novo nasce sem tipo (estado inicial e recomeço); a edição carrega o tipo gravado", () => {
  assert.match(PAGINA, /const \[propertyType, setPropertyType\] = useState\(""\);/);
  assert.doesNotMatch(PAGINA, /setPropertyType\("apartamento"\)/, "nenhum recomeço volta a marcar Apartamento");
  assert.match(PAGINA, /setPropertyType\(p\.propertyType \|\| ""\);/, "o imóvel gravado traz o próprio tipo");
});

test("'Continuar' sem tipo recusa com a frase aprovada; a frase vai para a lista dos tipos", () => {
  assert.match(PAGINA, /if \(s === ETAPA\.tipo && !propertyType\) e\.tipo = ERRO_DA_ETAPA\[1\]\.mensagem;/);
  assert.match(blocoPasso1(), /<EtapaTipo\s+tipo=\{propertyType\}\s+onTipo=\{escolherTipo\}\s+sugerido=\{camposImovel\.tipoSugerido\}\s+erro=\{erros\.tipo \?\? null\}\s*\/>/);
  // Escolher um tipo apaga o erro dele na hora (como o protótipo e como os campos do endereço), não só no próximo Continuar.
  assert.match(PAGINA, /const escolherTipo = \(v: string\) => \{\s*camposImovel\.setPropertyType\(v\);\s*setErros\(\(e\) => semErro\(e, "tipo"\)\);\s*\};/);
});

test("o cabeçalho do desenho (pergunta e ajuda) e o passo inteiro dentro de v2-conteudo", () => {
  // Asserção alterada (E1436 fatia 1, 11/12): um cabeçalho só para as 10 etapas, o do mockup e1436 (título e porquê de ETAPAS_E1436); PERGUNTA/AJUDA ficam no protótipo.
  assert.match(PAGINA, /<CabecalhoPasso\s+subtitulo=\{step === ETAPA\.detalhes \? COMODIDADES\.parte\(parteComodidades\) : null\}\s+pergunta=\{ETAPAS_E1436\[pos\]\.titulo\}\s+ajuda=\{ETAPAS_E1436\[pos\]\.porque\}\s+testidPergunta="passo-titulo"/);
  assert.match(blocoPasso1(), /^\{step === ETAPA\.tipo && \(\s*<div data-testid="v2-conteudo">/);
});

test("a tela real desenha com a TipoVista, a lista única dos tipos e o estado da identidade (fonte única)", () => {
  assert.match(TELA, /<TipoVista\s+tipos=\{TIPOS_ASSISTENTE\}\s+escolhido=\{tipo \|\| null\}/);
  assert.match(TELA, /useEstadoIdentidade\(\)/);
  assert.match(TELA, /chave \? ESTADO_IDENTIDADE\[chave\] : "Identidade"/);
  assert.doesNotMatch(TELA, /Ver mais tipos|TIPOS_A_VISTA/, "os nove tipos à vista, como no desenho");
});

test("W-1: o documento e os atalhos moram nos grupos fechados, depois do bloco, na ordem do protótipo", () => {
  const b = blocoPasso1();
  const ids = [...b.matchAll(/id: "(documento|matricula|importar|ajuda)"/g)].map((m) => m[1]);
  assert.deepEqual(ids, ["documento", "matricula", "importar", "ajuda"]);
  for (const id of ids) assert.match(b, new RegExp(`id: "${id}",\\s*titulo: TIPO\\.grupos\\.${id},`));
  assert.ok(b.indexOf("<EtapaTipo") < b.indexOf("<GruposFechados"), "os grupos depois dos tipos");
  assert.doesNotMatch(b, /<TravasDePublicacao documento=\{docEstado\} \/>/, "o cartão do documento já não fica acima dos tipos");
  assert.doesNotMatch(b, /<AtalhosCadastro/, "a linha dos atalhos já não fica abaixo dos tipos");
  assert.match(b, /aberto: pediuAjudaNaUrl\(/, "?ajuda=1 abre o grupo da ajuda");
  // O protótipo desenha os mesmos grupos, na mesma ordem, com os mesmos títulos.
  assert.match(PROTO, /\(\["documento", "matricula", "importar", "ajuda"\] as const\)\.map\(\(id\) => \(\{ id, titulo: TIPO\.grupos\[id\]/);
  assert.deepEqual(Object.keys(TIPO.grupos), ["documento", "matricula", "importar", "ajuda"]);
});

test("o servidor não publica o anúncio novo sem tipo (quem salta o Passo 1 pelo importar ou pela matrícula)", async () => {
  const { recusaDasRespostas } = await import("../anuncio/nada-nasce-decidido.ts");
  const respondido = { ownershipType: "own", availableFrom: "2027-01-10", utilitiesMode: "real", utilitiesEstimate: 0 };
  assert.equal(recusaDasRespostas({ jaPublicado: false, ...respondido, propertyType: "casa" }), null);
  assert.equal(recusaDasRespostas({ jaPublicado: false, ...respondido, propertyType: "" }), "Ainda falta para publicar: o tipo do imóvel (Passo 1).");
  assert.equal(recusaDasRespostas({ jaPublicado: false, ...respondido, propertyType: "  " }), "Ainda falta para publicar: o tipo do imóvel (Passo 1).");
  // O anúncio já publicado tem o tipo gravado; quem não manda o campo não é julgado por ele.
  assert.equal(recusaDasRespostas({ jaPublicado: true, ...respondido, propertyType: "" }), null);
  assert.equal(recusaDasRespostas({ jaPublicado: false, ...respondido }), null);
  // As duas portas da publicação mandam o tipo à barreira.
  const ACOES = ler("lib/data/actions.ts");
  assert.equal(ACOES.match(/semRespostas = recusaDasRespostas\(\{\n\s+jaPublicado: [^\n]+\n\s+propertyType: input\.propertyType,/g)?.length, 2);
});

test("a leitura das fotos só sugere o tipo quando ele está vazio: preenche o vazio, nunca troca o escolhido (nem 'Apartamento')", async () => {
  // Defeito da mordida da pilha (#4431): o tipo nasce vazio (W-3), mas a sugestão ainda tratava "apartamento" como "não
  // escolhido" — nunca preenchia o vazio e trocava um "Apartamento" escolhido de propósito.
  const { tipoSugeridoParaAplicar } = await import("../anuncio/nada-nasce-decidido.ts");
  const validos = ["apartamento", "casa", "studio"];
  assert.equal(tipoSugeridoParaAplicar("", "casa", validos), "casa", "o vazio recebe a sugestão");
  assert.equal(tipoSugeridoParaAplicar("", "apartamento", validos), "apartamento", "também quando a sugestão é Apartamento");
  assert.equal(tipoSugeridoParaAplicar("apartamento", "casa", validos), null, "Apartamento escolhido fica");
  assert.equal(tipoSugeridoParaAplicar("studio", "casa", validos), null, "qualquer tipo escolhido fica");
  assert.equal(tipoSugeridoParaAplicar("", "castelo", validos), null, "tipo fora da lista não entra");
  assert.equal(tipoSugeridoParaAplicar("", undefined, validos), null, "sem sugestão, nada");
  // A página aplica a sugestão por esta regra, e mais nenhuma comparação com "apartamento".
  const i = PAGINA.indexOf("function aplicarSugestao(");
  const corpo = PAGINA.slice(i, PAGINA.indexOf("\n  }\n", i));
  assert.match(corpo, /const tipoDaFoto = tipoSugeridoParaAplicar\(propertyType, d\.tipo, PROPERTY_TYPES\.map\(\(t\) => t\.value\)\);\n\s+if \(tipoDaFoto\) \{\n\s+setPropertyType\(tipoDaFoto\);\n\s+marcados\.push\("tipo"\);/, "P1m5: o tipo aplicado pela sugestão entra nos marcados (o selo Sugerido)");
  assert.doesNotMatch(corpo, /"apartamento"/);
});

test("fugitivos da Pista 3 (#4431): P1d, P1k — a falta do tipo à frente das outras; o rascunho sem tipo fica vazio", async () => {
  const { recusaDasRespostas } = await import("../anuncio/nada-nasce-decidido.ts");
  // P1d: sem tipo e com pelo menos uma falta, a lista exata começa pelo rótulo do tipo.
  assert.equal(
    recusaDasRespostas({ jaPublicado: false, ownershipType: "own", availableFrom: "2027-01-10", propertyType: "" }),
    "Ainda falta para publicar: o tipo do imóvel (Passo 1); Estimativa de consumo.",
  );
  assert.equal(
    recusaDasRespostas({ jaPublicado: false, ownershipType: null, propertyType: "" }),
    "Ainda falta para publicar: o tipo do imóvel (Passo 1); Quem opera o imóvel; Quando o imóvel fica livre; Estimativa de consumo.",
  );
  // P1k: o rascunho sem tipo abre sem tipo — nem pelo draft_data, nem pelo imóvel gravado, nem no ensaio do protótipo.
  assert.match(PAGINA, /if \(s\(d\.propertyType\)\) setPropertyType\(d\.propertyType as string\);/);
  assert.equal(PAGINA.match(/setPropertyType\([^)]*"apartamento"[^)]*\)/g), null, "nenhum caminho põe Apartamento por defeito");
  assert.equal(PAGINA.match(/setPropertyType\([^)]*\|\|\s*"[a-z_]+"\)/g), null, "nenhum tipo de reserva");
  const { rascunhoDoEstado } = await import("../prototipos/cadastro/fixtures.ts");
  assert.equal(rascunhoDoEstado("vazio").tipo, null);
});
