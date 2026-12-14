/*
  E1328 (Cadastro v2, etapa D, Passo 5 — Comodidades) — o conteúdo do passo no assistente real, igual ao protótipo aprovado
  (E1325): "Comodidades · N de 3", cada parte com o seu "Continuar":
  5.1 Quartos e camas (contadores só para os quartos declarados, "Adicionar outra cama");
  5.2 o padrão mínimo (os 12 itens, "Estes itens são exigidos para publicar.");
  5.3 os extras por categoria, fechados.
  O protótipo e o assistente desenham com as MESMAS vistas (src/components/cadastro-v2/etapa-comodidades.tsx) e o mesmo
  cabeçalho (cabecalho-passo.tsx); a t2295 compara a tela real com as capturas aprovadas (0,5%).
  Roda: node --test src/lib/cadastro-v2/e1328-etapa-d-passo5.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { fichaVazia } from "../ficha-dentro/ficha-dentro.ts";
import { adicionarCama, camasDaFicha, erroDaParte, mudarCama, mudarTipoCama, parteAoEntrar, parteDaFichaRecusada, parteDepois, parteDoItem } from "./comodidades.ts";

const RAIZ = new URL("../../../", import.meta.url).pathname;
const ler = (f: string) => fonteSemComentarios(readFileSync(RAIZ + f, "utf8"));
const NOVO = "src/app/(dashboard)/dashboard/imoveis/novo/page.tsx";

test("as três partes: Continuar anda 1→2→3 e só a 3.ª sai do passo; Voltar anda 3→2→1 e só a 1.ª sai", () => {
  assert.deepEqual(parteDepois(1, "continuar"), { parte: 2, sai: false });
  assert.deepEqual(parteDepois(2, "continuar"), { parte: 3, sai: false });
  assert.deepEqual(parteDepois(3, "continuar"), { parte: 3, sai: true });
  assert.deepEqual(parteDepois(3, "voltar"), { parte: 2, sai: false });
  assert.deepEqual(parteDepois(2, "voltar"), { parte: 1, sai: false });
  assert.deepEqual(parteDepois(1, "voltar"), { parte: 1, sai: true });
});

test("ao entrar no Passo 5: na parte pedida, ou na 1.ª; só o Voltar do Passo 6 pede a última (os extras)", () => {
  assert.equal(parteAoEntrar(), 1);
  assert.equal(parteAoEntrar(2), 2);
  assert.equal(parteAoEntrar(3), 3);
  const s = ler(NOVO);
  // Asserção alterada (E1436 fatia central, 13/12: o Passo 4 é uma tela só): o "Voltar" do passo seguinte volta ao passo 4 como a qualquer outro, sem pedir parte.
  assert.match(s, /irPara\(Math\.max\(0, step - 1\)\);/, "o Voltar volta ao passo anterior");
  assert.match(s, /if \(i === ETAPA\.comodidades\) setParteComodidades\(parteAoEntrar\(parte\)\);/, "irPara escolhe a parte ao entrar");
  assert.match(s, /irPara\(ETAPA\.comodidades, parteDaFichaRecusada\(fichaParaPublicar\)\);/, "a ficha recusada no Publicar abre a parte do que falta");
});

test("5.1: as camas de cada quarto saem da ficha (E660), uma lista por quarto declarado", () => {
  const f = fichaVazia(2);
  f.quartos[0].camas = [{ tipo: "casal", qtd: 1 }];
  assert.deepEqual(camasDaFicha(f), [[{ tipo: "casal", qtd: 1 }], []]);
});

test("5.1: o contador muda a quantidade; em zero a cama sai da ficha (a ficha só guarda camas que existem)", () => {
  const f = fichaVazia(2);
  f.quartos[0].camas = [{ tipo: "casal", qtd: 1 }, { tipo: "solteiro", qtd: 2 }];
  assert.deepEqual(mudarCama(f, 0, 1, 3).quartos[0].camas, [{ tipo: "casal", qtd: 1 }, { tipo: "solteiro", qtd: 3 }]);
  assert.deepEqual(mudarCama(f, 0, 0, 0).quartos[0].camas, [{ tipo: "solteiro", qtd: 2 }]);
  assert.deepEqual(mudarCama(f, 0, 1, 11).quartos[0].camas[1], { tipo: "solteiro", qtd: 10 }, "no máximo 10, como a ficha");
  assert.deepEqual(f.quartos[0].camas[1], { tipo: "solteiro", qtd: 2 }, "não muda a ficha recebida");
});

test("5.1 (coordenador, 06/12): o sistema NÃO escolhe o tipo — 'Adicionar outra cama' acrescenta só o tipo escolhido", () => {
  let f = fichaVazia(1);
  f = adicionarCama(f, 0, "solteiro");
  assert.deepEqual(f.quartos[0].camas, [{ tipo: "solteiro", qtd: 1 }], "o tipo gravado é o escolhido");
  f = adicionarCama(f, 0, "king");
  assert.deepEqual(f.quartos[0].camas, [{ tipo: "solteiro", qtd: 1 }, { tipo: "king", qtd: 1 }]);
  f = adicionarCama(f, 0, "solteiro");
  assert.deepEqual(f.quartos[0].camas, [{ tipo: "solteiro", qtd: 2 }, { tipo: "king", qtd: 1 }], "o mesmo tipo soma na linha dele");
  // Sem escolha não se grava nada (o tipo é obrigatório; nada de padrão silencioso, família W-3).
  const antes = fichaVazia(1);
  assert.strictEqual(adicionarCama(antes, 0, undefined as unknown as "casal"), antes, "sem tipo: a mesma ficha");
  assert.strictEqual(adicionarCama(antes, 0, "colchao_inflavel" as unknown as "casal"), antes, "tipo fora da ficha: a mesma ficha");
  assert.strictEqual(adicionarCama(antes, 5, "casal"), antes, "quarto que não existe: a mesma ficha");
});

test("5.1: uma cama já acrescentada muda de tipo na própria linha; o tipo que já existe no quarto junta as quantidades", () => {
  const f = fichaVazia(1);
  f.quartos[0].camas = [{ tipo: "casal", qtd: 1 }, { tipo: "solteiro", qtd: 2 }];
  assert.deepEqual(mudarTipoCama(f, 0, 0, "queen").quartos[0].camas, [{ tipo: "queen", qtd: 1 }, { tipo: "solteiro", qtd: 2 }]);
  assert.deepEqual(mudarTipoCama(f, 0, 0, "solteiro").quartos[0].camas, [{ tipo: "solteiro", qtd: 3 }]);
  assert.strictEqual(mudarTipoCama(f, 0, 0, undefined as unknown as "casal"), f, "sem tipo: nada muda");
  assert.deepEqual(f.quartos[0].camas[0], { tipo: "casal", qtd: 1 }, "não muda a ficha recebida");
  // Fugitivo P11 (Pista 3): juntar respeita o teto do contador (10) — 7 + 7 dá 10, nunca 14.
  const cheia = fichaVazia(1);
  cheia.quartos[0].camas = [{ tipo: "casal", qtd: 7 }, { tipo: "solteiro", qtd: 7 }];
  assert.deepEqual(mudarTipoCama(cheia, 0, 1, "casal").quartos[0].camas, [{ tipo: "casal", qtd: 10 }]);
});

test("a ficha recusada no Publicar abre a parte do que falta: as camas (5.1) ou o resto da ficha (5.2)", () => {
  const f = fichaVazia(2);
  assert.equal(parteDaFichaRecusada(f), 1);
  f.quartos[0].camas = [{ tipo: "casal", qtd: 1 }];
  f.quartos[1].camas = [{ tipo: "solteiro", qtd: 1 }];
  // MUDANÇA DECLARADA (E1328, etapa D — decisão do coordenador no #4425): o resto da ficha é obrigatório e mora na 5.2, aberto (era a 5.3).
  assert.equal(parteDaFichaRecusada(f), 2);
});

test("os erros de cada parte (do protótipo): 5.1 a cama que falta (só depois do Publicar recusado); 5.2 e 5.3 a gravação", () => {
  assert.equal(erroDaParte(1, { faltasFicha: true, falhaConforto: false, falhaRascunho: false }), "Cada quarto precisa de pelo menos uma cama.");
  assert.equal(erroDaParte(1, { faltasFicha: false, falhaConforto: true, falhaRascunho: true }), null);
  assert.equal(erroDaParte(2, { faltasFicha: true, falhaConforto: true, falhaRascunho: false }), "Não foi possível guardar a última alteração. Tente de novo.");
  assert.equal(erroDaParte(2, { faltasFicha: true, falhaConforto: false, falhaRascunho: true }), null);
  assert.equal(erroDaParte(3, { faltasFicha: true, falhaConforto: true, falhaRascunho: true }), "Não foi possível guardar a última alteração. Tente de novo.");
  assert.equal(erroDaParte(3, { faltasFicha: true, falhaConforto: true, falhaRascunho: false }), null);
});

test("o 'Resolver' da revisão abre a parte do item (W-1): obrigatórios na 2 (padrão mínimo, internet, privacidade); opcionais na 3", () => {
  for (const k of ["conforto", "internet", "privacidade"]) assert.equal(parteDoItem(k), 2, k);
  for (const k of ["refazer_foto_quarto", "proximidades_endereco"]) assert.equal(parteDoItem(k), 3, k);
  assert.equal(parteDoItem("outra"), 1);
  // MUDANÇA DECLARADA (E1328, etapa D — decisão do coordenador no #4425): a ficha vai à parte do que falta dela (camas 5.1, resto 5.2).
  assert.match(ler(NOVO), /function resolverItem\(item: ItemProntidao\) \{\s*(?:\/\/[^\n]*\n\s*)*irPara\(item\.etapa, item\.etapa === ETAPA\.comodidades \? \(item\.key === "ficha" \? parteDaFichaRecusada\(fichaDentro\) : parteDoItem\(item\.key\)\) : undefined\);/);
});

test("o assistente real desenha o Passo 5 com as vistas e o cabeçalho do protótipo (a mesma peça)", () => {
  const s = ler(NOVO);
  assert.match(s, /from "@\/components\/cadastro-v2\/etapa-comodidades"/);
  assert.match(s, /from "@\/components\/cadastro-v2\/cabecalho-passo"/);
  // Asserção alterada (E1436 fatia 1, 11/12): um cabeçalho só para as 10 etapas, o do mockup e1436 (título e porquê de ETAPAS_E1436); PERGUNTA/AJUDA ficam no protótipo. As três partes das comodidades seguem no subtítulo.
  // Asserção alterada (E1436 fatia central, 13/12: o Passo 4 é uma tela só; o subtítulo "Comodidades · N de 3" morreu): subtitulo={null}.
  assert.match(s, /<CabecalhoPasso\s+subtitulo=\{null\}\s+pergunta=\{ETAPAS_E1436\[pos\]\.titulo\}\s+ajuda=\{ETAPAS_E1436\[pos\]\.porque\}\s+testidPergunta="passo-titulo"/);
  for (const v of ["QuartosECamasVista", "PadraoMinimoVista", "ObrigatoriosVista", "ExtrasVista", "GruposFechados"]) assert.match(s, new RegExp(`<${v}\\b`), `${v} no assistente`);
  // Asserção alterada (E1436 fatia central, 13/12: o Passo 4 é uma tela só): as três secções seguem como destinos do "Resolver" (v2-parte-N),
  // todas à vista, sem "parteComodidades === N &&".
  assert.doesNotMatch(s, /parteComodidades === [123] &&/);
  assert.match(s, /data-testid="v2-parte-1">[\s\S]{0,6000}<QuartosECamasVista/);
  assert.match(s, /data-testid="v2-parte-2">[\s\S]{0,400}<PadraoMinimoVista/);
  // 5.3: os grupos do tipo do imóvel (E111-A), não o catálogo inteiro.
  assert.match(s, /<ExtrasVista\s+grupos=\{comodidadesDoTipo\(propertyType\)\}/);
  // Coordenador (06/12, regra W-1): o passo INTEIRO fica na zona comparada (v2-conteudo); nada abaixo dela, fora da comparação.
  const passo = s.slice(s.indexOf("{step === ETAPA.comodidades && ("), s.indexOf("{step === ETAPA.regras && ("));
  // Asserção alterada (E1436 fatia central, 13/12: o Passo 4 é uma tela só): a zona comparada já não leva a parte.
  assert.match(passo, /^\{step === ETAPA\.comodidades && \(\s*(?:\/\/[^\n]*\n\s*)*<div data-testid="v2-conteudo" className="space-y-8">/);
  assert.doesNotMatch(s, /comodidades-complementos/);
  // 5.2: a internet e a privacidade (obrigatórias para publicar) ao lado do padrão mínimo, sobre o rascunho de verdade.
  assert.match(passo, /<ObrigatoriosVista\s+mbps=\{internetMbps\}[\s\S]{0,200}setInternetMbps\(v\);[\s\S]{0,80}semInternet=\{semInternet\}\s+privacidade=\{privacidade\}[\s\S]{0,200}setPrivacidade\(v\);/);
  // 5.3: os opcionais em grupos fechados — o nível (abre pelo link), perto, acessibilidade.
  // MUDANÇA DECLARADA (E1328, etapa D — decisão do coordenador no #4425): a ficha saiu do grupo fechado para a 5.2 (e1328-etapa-d-passo5-decisoes).
  assert.doesNotMatch(passo, /id: "dentro"/);
  // Asserção alterada (E1436 fatia central, 13/12: o Passo 4 é uma tela só): o nível está ABERTO no passo (já não é grupo fechado).
  assert.doesNotMatch(passo, /id: "nivel"/);
  assert.match(passo, /data-testid="passo4-nivel">[\s\S]{0,300}<NivelNoCadastro /);
  assert.match(passo, /id: "perto",[\s\S]{0,200}<EtapaEncontramos parte="comodidades" \{\.\.\.camposImovel\} comodidadesDetectadas=\{comodidadesDetectadas\} soPerto \/>/);
  // Asserção alterada (E1436 fatia central, 13/12: o Passo 4 é uma tela só): a acessibilidade está ABERTA no passo, como no mockup.
  assert.match(passo, /data-testid="passo4-acessibilidade">[\s\S]{0,300}<EstruturaAcessibilidade propertyId=\{imovelId\} \/>/);
  assert.doesNotMatch(passo, /<ProntoParaTrabalhar|<LegendaObrigatorio/, "a internet e a legenda moram na vista da 5.2");
  // Asserção alterada (E1436 fatia central, 13/12: a qualificação separada morreu; o nível vive no Passo 4): o link antigo ?qualificacao=1 abre o nível como o #nivel-cadastro.
  // Asserção alterada (E1436 fatia central, 13/12: o Passo 4 é uma tela só e o nível está aberto): já não há setAbrirNivel; a parte 3 é o ponto onde rolar.
  assert.match(s, /if \(!\(paramsIniciais\.get\("qualificacao"\) === "1" \|\| window\.location\.hash === `#\$\{ANCORA_NIVEL_CADASTRO\}`\)\) return;[\s\S]{0,250}setParteComodidades\(3\);\s*\}, \[\]\);/);
  // Asserção alterada (E1436 fatia central, 13/12: o Passo 4 é uma tela só): o Continuar e o Voltar do rodapé já não
  // passam pelas partes — saem do passo como em qualquer outro.
  assert.doesNotMatch(s, /parteDepois\(/, "o rodapé não anda por partes");
  // Os dados de cada parte: as camas da ficha (E660), o padrão mínimo gravado (59-C1), as comodidades do rascunho.
  assert.match(s, /<QuartosECamasVista\s+quartos=\{camasDaFicha\(fichaDentro\)\}\s+erro=\{erroDaParte\(1, \{ faltasFicha: mostrarFaltasFicha,/);
  assert.match(s, /setFichaDentro\(\(f\) => mudarCama\(f, q, k, n\)\)/);
  // Coordenador (06/12): o tipo é o escolhido na vista — a página passa-o tal e qual, sem padrão.
  assert.match(s, /aoAdicionar=\{\(q, t\) => \{\s*editouRef\.current = true;\s*setFichaDentro\(\(f\) => adicionarCama\(f, q, t\)\);/);
  assert.match(s, /aoMudarTipo=\{\(q, k, t\) => \{\s*editouRef\.current = true;\s*setFichaDentro\(\(f\) => mudarTipoCama\(f, q, k, t\)\);/);
  assert.match(s, /escolha=\{escolhaCama\}\s+aoEscolha=\{setEscolhaCama\}/);
  assert.match(s, /erro=\{erroDaParte\(2, \{ faltasFicha: false, falhaConforto: conf\.salvamento\?\.estado === "erro",/);
  assert.match(s, /escolhidos=\{new Set\(Object\.keys\(amenityKeys\)\.filter\(\(k\) => amenityKeys\[k\]\)\)\}\s+erro=\{erroDaParte\(3, \{ faltasFicha: false, falhaConforto: false, falhaRascunho: saveStatus === "error" \}\)\}/);
  // O resto da ficha (ar, enxoval, cozinha) continua no passo, sem repetir as camas.
  // MUDANÇA DECLARADA (E1328, etapa D — decisão do coordenador no #4425): agora na 5.2, pela vista dos obrigatórios (ficha={fichaDentro}).
  assert.match(s, /ficha=\{fichaDentro\}\s+aoFicha=\{\(f\) => \{\s*editouRef\.current = true;\s*setFichaDentro\(f\);/);
  assert.match(ler("src/components/anuncio/ficha-dentro-campos.tsx"), /\{!semCamas && <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">/);
});

test("o protótipo usa as mesmas vistas e o mesmo cabeçalho (nada de cópia que derive)", () => {
  const proto = ler("src/components/cadastro-v2/etapa-comodidades.tsx");
  for (const v of ["QuartosECamasVista", "PadraoMinimoVista", "ExtrasVista"]) assert.match(proto, new RegExp(`return \\(?\\s*(?:<>\\s*)?<${v}\\b`), `o protótipo devolve ${v}`);
  // W-1: o protótipo cresce com as mesmas peças — a 5.2 com os obrigatórios, a 5.3 com os grupos fechados e a ficha real.
  assert.match(proto, /<\/PadraoMinimoVista>|<PadraoMinimoVista[\s\S]*?\/>\s*<ObrigatoriosVista mbps=\{mbps\}/);
  assert.match(proto, /<ExtrasVista[\s\S]*?\/>\s*<GruposFechados/);
  // MUDANÇA DECLARADA (E1328, etapa D — decisão do coordenador no #4425): a ficha real vai na 5.2 do protótipo, dentro de ObrigatoriosVista.
  assert.match(proto, /<FichaDentroCampos ficha=\{p\.ficha\} onChange=\{p\.aoFicha\} mostrarFaltas=\{p\.mostrarFaltasFicha \?\? false\} semCamas \/>/);
  assert.match(proto, /aoPrivacidade=\{setPrivacidade\} ficha=\{ficha\} aoFicha=\{setFicha\} \/>/);
  // As camas do protótipo andam pelas mesmas regras puras (nada de "solteiro" posto pelo sistema).
  assert.match(proto, /aoAdicionar=\{\(q, t\) => setFicha\(\(f\) => adicionarCama\(f, q, t\)\)\}/);
  assert.doesNotMatch(proto, /tipo: "solteiro" as const/);
  const moldura = ler("src/components/cadastro-v2/moldura.tsx");
  assert.match(moldura, /<CabecalhoPasso subtitulo=\{p\.subtitulo\} pergunta=\{p\.pergunta\} ajuda=\{p\.ajuda\} \/>/);
  assert.match(moldura, /data-testid="v2-conteudo"/);
});

test("ponto 3 (coordenador, 06/12): sem o 'Confirmo todos' no assistente, a página 'Padrão mínimo' continua à mão no anúncio publicado (editor, Nível)", () => {
  const ed = ler("src/app/(dashboard)/dashboard/imoveis/[id]/editar/editar-client.tsx");
  const secao = ed.slice(ed.indexOf("function SecaoNivel("), ed.indexOf("function", ed.indexOf("function SecaoNivel(") + 10));
  assert.match(secao, /<Link href=\{`\/dashboard\/imoveis\/\$\{propertyId\}\/conforto`\}[^>]*data-testid="editar-link-padrao-minimo"[^>]*>\s*Padrão mínimo da Viva/);
  // A página continua a ter o "Confirmo todos" (o assistente marca item a item, como o protótipo).
  assert.match(ler("src/app/(dashboard)/dashboard/imoveis/[id]/conforto/form-conforto.tsx"), /<ChecklistConforto\b/);
  assert.match(ler("src/components/conforto/checklist-conforto.tsx"), /Confirmo todos/);
});
