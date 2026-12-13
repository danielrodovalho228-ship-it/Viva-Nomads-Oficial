/*
  E1328 (Cadastro v2, etapa D, Passo 7 — Título e descrição): a fiação do assistente real com a vista aprovada (TituloVista).
   • O cabeçalho do desenho: "Título e descrição" e a linha de ajuda; o passo dentro de v2-conteudo.
   • A vista partilhada pelo protótipo e pelo real: o título até 60 (o do desenho), a descrição até 600, com o contador.
   • A descrição curta diz a frase aprovada junto do campo (ERRO_DA_ETAPA[7]); o mínimo continua o de sempre (60).
   • A "Sugestão" do desenho é a de TÍTULO: pronta e diferente do que está no campo; "Editar e usar" põe-na no título,
     cortada no limite do campo — só no clique do dono (E613). O pedido continua sem gravar nada.
   • W-1: a sugestão de descrição (com o "a caminho" e o aviso do limite) fica num grupo fechado depois do conteúdo, só
     quando há o que dizer; "Usar esta sugestão" só preenche a descrição vazia.
  Roda: node --test src/lib/cadastro-v2/e1328-etapa-d-passo7.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { AJUDA, ERRO_DA_ETAPA, PERGUNTA, TITULO_GRUPOS } from "../prototipos/cadastro/textos.ts";
import { MIN_DESCRICAO } from "../anuncio/prontidao.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(`../../${p}`, import.meta.url), "utf8"));
const PAGINA = ler("app/(dashboard)/dashboard/imoveis/novo/page.tsx");
const PROTO = ler("components/cadastro-v2/etapas-6-10.tsx");
const TELA = ler("app/(dashboard)/dashboard/imoveis/novo/etapa-titulo.tsx");

const blocoPasso7 = () => {
  const i = PAGINA.indexOf("{step === ETAPA.descricao && (");
  assert.ok(i > 0, "o bloco do Passo 7");
  return PAGINA.slice(i, PAGINA.indexOf("{(step === ETAPA.preco || step === ETAPA.disponibilidade) && (", i));
};
const conteudo = () => {
  const b = blocoPasso7();
  return b.slice(b.indexOf('<div data-testid="v2-conteudo">'), b.indexOf("<GruposFechados"));
};
const grupos = () => {
  const b = blocoPasso7();
  return b.slice(b.indexOf("<GruposFechados"));
};

test("o cabeçalho do desenho, com a ajuda; o passo dentro de v2-conteudo, com a vista partilhada", () => {
  assert.equal(PERGUNTA[7], "Título e descrição");
  assert.equal(AJUDA[7], "O título aparece na busca. A descrição, na página do anúncio.");
  // Asserção alterada (E1436 fatia 1, 11/12): um cabeçalho só para as 10 etapas, o do mockup e1436 (título e porquê de ETAPAS_E1436); PERGUNTA/AJUDA ficam no protótipo.
  // Asserção alterada (E1436 fatia central, 13/12: o Passo 4 é uma tela só; o subtítulo "Comodidades · N de 3" morreu): subtitulo={null}.
  assert.match(PAGINA, /<CabecalhoPasso\s+subtitulo=\{null\}\s+pergunta=\{ETAPAS_E1436\[pos\]\.titulo\}\s+ajuda=\{ETAPAS_E1436\[pos\]\.porque\}\s+testidPergunta="passo-titulo"/);
  assert.match(conteudo(), /^<div data-testid="v2-conteudo">\s*<EtapaTitulo\b[^]*\/>\s*<\/div>\s*$/);
  assert.match(PROTO, /export function EtapaTitulo\([^]*?<TituloVista\b/);
  assert.match(TELA, /<TituloVista\b/);
  assert.doesNotMatch(blocoPasso7(), /EtapaEncontramos|parte="descricao"/, "o cartão antigo saiu");
});

test("a descrição curta diz a frase aprovada; o mínimo continua o de sempre", () => {
  assert.equal(MIN_DESCRICAO, 60);
  assert.match(ERRO_DA_ETAPA[7].mensagem, /pelo menos 60 caracteres/);
  assert.match(PAGINA, /if \(s === ETAPA\.descricao && description\.trim\(\)\.length < MIN_DESCRICAO\)\s*e\.descricao = ERRO_DA_ETAPA\[7\]\.mensagem;/);
  assert.match(conteudo(), /erros=\{erros\}/);
  assert.match(TELA, /erro=\{p\.erros\.descricao\}/);
  assert.match(TELA, /erroTitulo=\{p\.erros\.titulo\}/);
});

test("a Sugestão de título: pronta e diferente do campo; 'Editar e usar' põe-na no título, cortada em 60", () => {
  assert.match(conteudo(), /sugestaoTitulo=\{estadoSugestao !== "carregando" && sugestaoTexto && sugestaoTexto\.titulo\.slice\(0, TITULO\.maxTitulo\) !== title \? sugestaoTexto\.titulo : null\}/);
  assert.match(conteudo(), /aoUsarSugestao=\{\(\) => usarSugestao\("titulo"\)\}/);
  const usar = PAGINA.slice(PAGINA.indexOf("function usarSugestao"), PAGINA.indexOf("function usarSugestao") + 600);
  assert.match(usar, /if \(qual === "titulo"\) \{\s*setTitle\(tituloParaUsar\(sugestaoTexto\.titulo, TITULO\.maxTitulo\)\);\s*return;\s*\}/);
  assert.match(TELA, /sugestao=\{p\.sugestaoTitulo\}/);
});

test("digitar tira a marca de sugerido; a descrição continua a desligar o aceite da IA", () => {
  assert.match(conteudo(), /setTitle=\{\(v\) => \{\s*setTitle\(v\);\s*tirarSugestao\("titulo"\);\s*\}\}/);
  assert.match(conteudo(), /setDescription=\{\(v\) => \{\s*camposImovel\.setDescription\(v\);\s*tirarSugestao\("descricao"\);\s*\}\}/);
  assert.match(PAGINA, /setDescription: \(v: string\) => \{\s*setDescription\(v\);\s*setDescricaoGeradaPorIa\(false\);/);
});

test("W-1: a sugestão de descrição num grupo fechado, só quando há o que dizer; 'Usar' só na descrição vazia", () => {
  assert.equal(TITULO_GRUPOS.sugestaoDescricao, "Sugestão para a descrição");
  const g = grupos();
  assert.match(g, /\.\.\.\(estadoSugestao === "carregando" \|\| avisoSugestao \|\| \(sugestaoTexto && !description\.trim\(\)\)\s*\? \[/);
  assert.match(g, /id: "sugestao-descricao",\s*titulo: TITULO_GRUPOS\.sugestaoDescricao/);
  assert.match(g, /descricao=\{sugestaoTexto && !description\.trim\(\) \? sugestaoTexto\.descricao : null\}/);
  assert.match(g, /usar=\{\(\) => usarSugestao\("descricao"\)\}/);
  const usar = PAGINA.slice(PAGINA.indexOf("function usarSugestao"), PAGINA.indexOf("function usarSugestao") + 900);
  assert.match(usar, /const recebe = camposParaUsarSugestao\(textoAtual\.current\);\s*if \(recebe\.descricao\) setDescription\(sugestaoTexto\.descricao\);/);
});

test("DECISÃO do Gerente (dúvida e, #4442): a Sugestão de título pede-se ao entrar também com os campos preenchidos", () => {
  // Os 4 estados das capturas (vazio, meio, pendências, erro): a Sugestão aparece no meio, nas pendências e no erro,
  // com título e descrição já escritos. O passo pede-a ao entrar (uma vez por rascunho), sem olhar para os campos —
  // e continua a não gravar nada: só "Editar e usar" (título) e "Usar esta sugestão" (descrição vazia) a aplicam.
  // Como no protótipo (EtapaTitulo: `r.tipo ? … : null`), sem tipo não há Sugestão — o "vazio" das capturas.
  const i = PAGINA.indexOf("if (step !== ETAPA.descricao || editId || approved !== true || !propertyType) return;");
  assert.ok(i > 0, "o efeito que pede a sugestão ao entrar, só com tipo");
  const fim = PAGINA.indexOf("}, [step, editId, approved, imovelId, propertyType]);", i);
  assert.ok(fim > i, "o efeito volta a correr quando o tipo chega");
  const efeito = PAGINA.slice(i, fim);
  assert.match(efeito, /if \(sugestaoPedidaPara\.current === chave\) return;\n\s+sugestaoPedidaPara\.current = chave;\n\s+void pedirSugestao\(\);/);
  assert.doesNotMatch(efeito, /title|description|pedeSugestaoAoEntrar/, "o pedido não depende do que está nos campos");
  assert.doesNotMatch(PAGINA, /pedeSugestaoAoEntrar/);
});

test("DECISÃO do Gerente (#4442): o erro do Passo 7 segue a captura — sem a caixa 'Para continuar, falta:'", () => {
  // A frase fica junto do campo; a lista do que falta vive no Passo 10 e na Revisão. Nos outros passos a caixa fica (E135).
  assert.match(PAGINA, /\{step !== ETAPA\.descricao && errosDoResumo\(erros\)\.length > 0 && \(\n\s+<div role="alert"[^\n]*data-testid="passo-erros">/);
  // O "Continuar" recusado leva o olho ao campo com erro (nunca um clique mudo), no Passo 7.
  assert.match(PAGINA, /const alvo = step === ETAPA\.descricao \? null : errosDoResumo\(e\)\.length > 0 \? "passo-erros" : "janela-curta";/);
  assert.match(PAGINA, /alvo \? `\[data-testid="\$\{alvo\}"\]` : '\[aria-invalid="true"\]'/);
});

// ── Fugitivos da Pista 3 (#4442): cada mutante troca uma linha e passava. ──
test("H8: só a sugestão da IA marca a descrição como gerada por IA (pede o aceite); a do modelo fixo, não", async () => {
  const { descricaoFicaDaIa } = await import("../anuncio/texto-sugerido.ts");
  assert.equal(descricaoFicaDaIa("modelo", true), false, "o texto pronto não é IA");
  assert.equal(descricaoFicaDaIa("ia", true), true);
  assert.equal(descricaoFicaDaIa("ia", false), false, "a descrição não recebeu a sugestão");
  assert.equal(descricaoFicaDaIa("carregando", true), false);
  const i = PAGINA.indexOf("function usarSugestao");
  const usar = PAGINA.slice(i, PAGINA.indexOf("\n  }\n", i));
  assert.match(usar, /if \(descricaoFicaDaIa\(estadoSugestao, recebe\.descricao\)\) setDescricaoGeradaPorIa\(true\);/);
  assert.equal((usar.match(/setDescricaoGeradaPorIa\(/g) ?? []).length, 1);
});

test("H11 e H15: o Sugerido de cada campo é o seu; 'Editar e usar' chama usarSugestao('titulo')", () => {
  assert.match(conteudo(), /sugeridoTitulo=\{sugerido\("titulo"\)\}\s+sugeridoDescricao=\{sugerido\("descricao"\)\}/);
  assert.match(conteudo(), /aoUsarSugestao=\{\(\) => usarSugestao\("titulo"\)\}/);
  assert.doesNotMatch(conteudo(), /aoUsarSugestao=\{\(\) => setTitle/);
});

test("H17: uma sugestão maior que o limite entra cortada — com o limite + 10, fica exatamente o limite", async () => {
  const { tituloParaUsar } = await import("../anuncio/texto-sugerido.ts");
  const { TITULO } = await import("../prototipos/cadastro/textos.ts");
  const longo = "x".repeat(TITULO.maxTitulo + 10);
  assert.equal(tituloParaUsar(longo, TITULO.maxTitulo), "x".repeat(TITULO.maxTitulo));
  assert.equal(tituloParaUsar(longo, TITULO.maxTitulo).length, TITULO.maxTitulo);
  assert.equal(tituloParaUsar("curto", TITULO.maxTitulo), "curto");
});

test("H17 (protótipo): o 'Editar e usar' do protótipo corta pela mesma função e pelo mesmo limite", () => {
  assert.match(PROTO, /aoUsar=\{\(\) => sugestao && mudar\(\{ titulo: tituloParaUsar\(sugestao, TITULO\.maxTitulo\) \}\)\}/);
  assert.match(PROTO, /import \{ tituloParaUsar \} from "@\/lib\/anuncio\/texto-sugerido";/);
  assert.doesNotMatch(PROTO, /mudar\(\{ titulo: sugestao \}\)/);
});
