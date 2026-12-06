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
import { adicionarCama, camasDaFicha, erroDaParte, mudarCama, parteAoEntrar, parteDepois, parteDoItem } from "./comodidades.ts";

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
  assert.match(s, /irPara\(Math\.max\(0, step - 1\), step - 1 === ETAPA\.comodidades \? 3 : undefined\)/, "o Voltar do Passo 6 abre os extras");
  assert.match(s, /if \(i === ETAPA\.comodidades\) setParteComodidades\(parteAoEntrar\(parte\)\);/, "irPara escolhe a parte ao entrar");
  assert.match(s, /irPara\(ETAPA\.comodidades, 1\);/, "a ficha recusada no Publicar abre as camas");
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

test("5.1: 'Adicionar outra cama' põe o próximo tipo que o quarto ainda não tem, com 1 (na ordem da ficha)", () => {
  let f = fichaVazia(1);
  f = adicionarCama(f, 0);
  assert.deepEqual(f.quartos[0].camas, [{ tipo: "casal", qtd: 1 }]);
  f = adicionarCama(f, 0);
  assert.deepEqual(f.quartos[0].camas.map((c) => c.tipo), ["casal", "queen"]);
  for (let i = 0; i < 10; i++) f = adicionarCama(f, 0);
  assert.deepEqual(f.quartos[0].camas.map((c) => c.tipo), ["casal", "queen", "king", "solteiro", "beliche", "sofa_cama"], "sem repetir o tipo");
});

test("os erros de cada parte (do protótipo): 5.1 a cama que falta (só depois do Publicar recusado); 5.2 e 5.3 a gravação", () => {
  assert.equal(erroDaParte(1, { faltasFicha: true, falhaConforto: false, falhaRascunho: false }), "Cada quarto precisa de pelo menos uma cama.");
  assert.equal(erroDaParte(1, { faltasFicha: false, falhaConforto: true, falhaRascunho: true }), null);
  assert.equal(erroDaParte(2, { faltasFicha: true, falhaConforto: true, falhaRascunho: false }), "Não foi possível guardar a última alteração. Tente de novo.");
  assert.equal(erroDaParte(2, { faltasFicha: true, falhaConforto: false, falhaRascunho: true }), null);
  assert.equal(erroDaParte(3, { faltasFicha: true, falhaConforto: true, falhaRascunho: true }), "Não foi possível guardar a última alteração. Tente de novo.");
  assert.equal(erroDaParte(3, { faltasFicha: true, falhaConforto: true, falhaRascunho: false }), null);
});

test("o 'Resolver' da revisão abre a parte do item: padrão mínimo e fotos do nível na 2; internet, privacidade e perto na 3", () => {
  assert.equal(parteDoItem("conforto"), 2);
  assert.equal(parteDoItem("refazer_foto_quarto"), 2);
  for (const k of ["internet", "privacidade", "proximidades_endereco"]) assert.equal(parteDoItem(k), 3, k);
  assert.equal(parteDoItem("outra"), 1);
  assert.match(ler(NOVO), /function resolverItem\(item: ItemProntidao\) \{\s*irPara\(item\.etapa, item\.etapa === ETAPA\.comodidades \? parteDoItem\(item\.key\) : undefined\);/);
});

test("o assistente real desenha o Passo 5 com as vistas e o cabeçalho do protótipo (a mesma peça)", () => {
  const s = ler(NOVO);
  assert.match(s, /from "@\/components\/cadastro-v2\/etapa-comodidades"/);
  assert.match(s, /from "@\/components\/cadastro-v2\/cabecalho-passo"/);
  assert.match(s, /<CabecalhoPasso\s+subtitulo=\{COMODIDADES\.parte\(parteComodidades\)\}\s+pergunta=\{meta\.title\}\s+testidPergunta="passo-titulo"/);
  for (const v of ["QuartosECamasVista", "PadraoMinimoVista", "ExtrasVista"]) assert.match(s, new RegExp(`<${v}\\b`), `${v} no assistente`);
  assert.match(s, /parteComodidades === 1 &&[\s\S]{0,200}<QuartosECamasVista/);
  assert.match(s, /parteComodidades === 2 &&[\s\S]{0,400}<PadraoMinimoVista/);
  assert.match(s, /parteComodidades === 3 &&[\s\S]{0,400}<ExtrasVista/);
  // 5.3: os grupos do tipo do imóvel (E111-A), não o catálogo inteiro.
  assert.match(s, /<ExtrasVista\s+grupos=\{comodidadesDoTipo\(propertyType\)\}/);
  // O bloco aprovado fica sozinho na zona comparada (v2-conteudo); o resto do passo real vem depois dela.
  assert.match(s, /data-testid="v2-conteudo"/);
  assert.match(s, /data-testid="comodidades-complementos"/);
  // O Continuar e o Voltar do rodapé passam pelas partes.
  for (const acao of ["continuar", "voltar"]) {
    assert.match(
      s,
      new RegExp(`if \\(step === ETAPA\\.comodidades[^{]*\\{\\s*(?://[^\\n]*\\n\\s*)*const d = parteDepois\\(parteComodidades, "${acao}"\\);\\s*if \\(!d\\.sai\\) \\{\\s*setParteComodidades\\(d\\.parte\\);[\\s\\S]{0,160}?return;`),
      `o ${acao} das partes troca a parte e fica no passo`,
    );
  }
  // Os dados de cada parte: as camas da ficha (E660), o padrão mínimo gravado (59-C1), as comodidades do rascunho.
  assert.match(s, /<QuartosECamasVista\s+quartos=\{camasDaFicha\(fichaDentro\)\}\s+erro=\{erroDaParte\(1, \{ faltasFicha: mostrarFaltasFicha,/);
  assert.match(s, /setFichaDentro\(\(f\) => mudarCama\(f, q, k, n\)\)/);
  assert.match(s, /setFichaDentro\(\(f\) => adicionarCama\(f, q\)\)/);
  assert.match(s, /erro=\{erroDaParte\(2, \{ faltasFicha: false, falhaConforto: conf\.salvamento\?\.estado === "erro",/);
  assert.match(s, /escolhidos=\{new Set\(Object\.keys\(amenityKeys\)\.filter\(\(k\) => amenityKeys\[k\]\)\)\}\s+erro=\{erroDaParte\(3, \{ faltasFicha: false, falhaConforto: false, falhaRascunho: saveStatus === "error" \}\)\}/);
  // 5.1: o resto da ficha (ar, enxoval, cozinha) continua no passo, sem repetir as camas.
  assert.match(s, /<FichaDentroCampos ficha=\{fichaDentro\} onChange=\{setFichaDentro\} mostrarFaltas=\{mostrarFaltasFicha\} semCamas \/>/);
  assert.match(ler("src/components/anuncio/ficha-dentro-campos.tsx"), /\{!semCamas && <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">/);
});

test("o protótipo usa as mesmas vistas e o mesmo cabeçalho (nada de cópia que derive)", () => {
  const proto = ler("src/components/cadastro-v2/etapa-comodidades.tsx");
  for (const v of ["QuartosECamasVista", "PadraoMinimoVista", "ExtrasVista"]) assert.match(proto, new RegExp(`return \\(?\\s*<${v}\\b`), `o protótipo devolve ${v}`);
  const moldura = ler("src/components/cadastro-v2/moldura.tsx");
  assert.match(moldura, /<CabecalhoPasso subtitulo=\{p\.subtitulo\} pergunta=\{p\.pergunta\} ajuda=\{p\.ajuda\} \/>/);
  assert.match(moldura, /data-testid="v2-conteudo"/);
});
