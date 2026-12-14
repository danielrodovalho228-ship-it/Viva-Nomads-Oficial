/*
  E1328 (Cadastro v2, etapa D, Passo 6 — Regras): a fiação do assistente real com a vista aprovada (RegrasVista).
   • O cabeçalho do desenho: "Regras da casa", sem linha de ajuda; o passo dentro de v2-conteudo.
   • A vista partilhada pelo protótipo e pelo real: pets, crianças, fumar e festas, e a entrada; as festas são a regra de
     convivência (ligado = permitidas; desligado = não definida).
   • W-3: "Aceita crianças" nasce desligado (antes nascia ligado), como na captura "vazio".
   • O "Mobiliado" sai do passo: mora no Passo 5 ("Mobiliado completo", E603, uma fonte só).
   • A entrada em falta diz a frase aprovada junto das opções quando o publicar é recusado; o "Continuar" segue livre.
   • W-1: o que só o real tem fica em grupos fechados depois do conteúdo — as condições dos pets (só com pets ligado), a
     convivência (silêncio, visitas, outras regras) e o recado para quem pede (mensagem e o que considerar).
  Roda: node --test src/lib/cadastro-v2/e1328-etapa-d-passo6.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { ERRO_DA_ETAPA, PERGUNTA, REGRAS_GRUPOS } from "../prototipos/cadastro/textos.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const ler = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const PAGINA = ler("app/(dashboard)/dashboard/imoveis/novo/page.tsx");
const PROTO = ler("components/cadastro-v2/etapas-6-10.tsx");
const TELA = ler("app/(dashboard)/dashboard/imoveis/novo/etapa-regras.tsx");

const blocoPasso6 = () => {
  const i = PAGINA.indexOf("{step === ETAPA.regras && (");
  assert.ok(i > 0, "o bloco do Passo 6");
  return PAGINA.slice(i, PAGINA.indexOf("{step === ETAPA.descricao &&", i));
};
const conteudo = () => {
  const b = blocoPasso6();
  return b.slice(b.indexOf('<div data-testid="v2-conteudo">'), b.indexOf("<GruposFechados"));
};

test("o cabeçalho do desenho, sem ajuda; o passo dentro de v2-conteudo, com a vista partilhada", () => {
  assert.equal(PERGUNTA[6], "Regras da casa");
  // Asserção alterada (E1436 fatia 1, 11/12): um cabeçalho só para as 10 etapas, o do mockup e1436 (título e porquê de ETAPAS_E1436); PERGUNTA/AJUDA ficam no protótipo.
  // Asserção alterada (E1436 fatia central, 13/12: o Passo 4 é uma tela só; o subtítulo "Comodidades · N de 3" morreu): subtitulo={null}.
  assert.match(PAGINA, /<CabecalhoPasso\s+subtitulo=\{null\}\s+pergunta=\{ETAPAS_E1436\[pos\]\.titulo\}\s+ajuda=\{ETAPAS_E1436\[pos\]\.porque\}\s+testidPergunta="passo-titulo"/);
  // Asserção alterada (E1436 fatia central, 13/12: no Passo 5 do mockup e1436 as condições dos pets abrem logo abaixo de "Aceita pets", visitas e silêncio ficam à vista e a nota do subaluguel fecha o bloco):
  // a zona comparada abre na vista partilhada e leva também a convivência e a nota.
  assert.match(conteudo(), /^<div data-testid="v2-conteudo">\s*<EtapaRegras\b[^]*?\/>\s*\{\/\*[^]{0,200}\*\/\}\s*<div className="mt-8" data-testid="cadastro-regras-casa">[^]*data-testid="regras-subalugar"[^]*<\/p>\s*<\/div>\s*$/);
  assert.match(PROTO, /export function EtapaRegras\([^]*?<RegrasVista\b/);
  assert.match(TELA, /<RegrasVista\b/);
  assert.doesNotMatch(blocoPasso6(), /EtapaEncontramos|parte="regras"/, "os cartões antigos saíram");
});

test("os interruptores do desenho ligam os campos de sempre; as festas são a convivência (permitidas / não definida)", () => {
  const c = conteudo();
  assert.match(c, /valores=\{\{ pets: petsOk, criancas: childrenAllowed, fumar: smokingAllowed, festas: regrasCasa\.festas === "permitido" \}\}/);
  assert.match(c, /if \(c === "pets"\) setPetsOk\(v\);/);
  assert.match(c, /else if \(c === "criancas"\) setChildrenAllowed\(v\);/);
  assert.match(c, /else if \(c === "fumar"\) setSmokingAllowed\(v\);/);
  assert.match(c, /v \? \{ \.\.\.r, ligados: \{ \.\.\.r\.ligados, festas: true \}, festas: "permitido" \} : desligarRegra\(r, "festas"\)/);
  assert.match(c, /aoTipoEntrada=\{\(t\) => setChegada\(\(c\) => \(\{ \.\.\.c, tipoEntrada: t \}\)\)\}/);
});

test("W-3: 'Aceita crianças' nasce desligado; o 'Mobiliado' saiu do Passo 6 (mora no Passo 5)", () => {
  assert.match(PAGINA, /const \[childrenAllowed, setChildrenAllowed\] = useState\(false\);/);
  const semComentarios = fonteSemComentarios(blocoPasso6());
  assert.doesNotMatch(semComentarios, /furnished|Furnished|Mobiliado|mobiliado/);
  assert.match(PAGINA, /if \(k === "mobiliado"\) setFurnished\(\(v\) => !v\);/, "o 'Mobiliado completo' do Passo 5 segue sendo o interruptor");
});

test("a entrada em falta: a frase aprovada quando o publicar é recusado; o 'Continuar' do passo não recusa", () => {
  assert.equal(ERRO_DA_ETAPA[6].mensagem, "Escolha como se entra no imóvel.");
  assert.match(conteudo(), /erro=\{faltaEntradaAoPublicar && !chegada\.tipoEntrada \? ERRO_DA_ETAPA\[6\]\.mensagem : null\}/);
  assert.match(PAGINA, /if \(falta\) \{\s*if \(!chegada\.tipoEntrada\) setFaltaEntradaAoPublicar\(true\);/);
  const validar = PAGINA.slice(PAGINA.indexOf("function validarEtapa("), PAGINA.indexOf("const faltaNoPasso"));
  assert.doesNotMatch(validar, /ETAPA\.regras|tipoEntrada/);
});

test("W-1: os opcionais do real em grupos fechados, depois do conteúdo — pets só com pets ligado", () => {
  const b = blocoPasso6();
  const grupos = b.slice(b.indexOf("<GruposFechados"));
  // Asserção alterada (E1436 fatia central, 13/12: no Passo 5 do mockup e1436 as condições dos pets abrem logo abaixo de "Aceita pets", visitas e silêncio ficam à vista e a nota do subaluguel fecha o bloco):
  // só "Para quem vai pedir" fica num grupo fechado; as condições dos pets (só com pets ligado) e a convivência abrem.
  assert.deepEqual([...grupos.matchAll(/id: "(\w+)"/g)].map((m) => m[1]), ["pedido"]);
  assert.deepEqual(REGRAS_GRUPOS, { pets: "Condições para pets", convivencia: "Convivência", pedido: "Para quem vai pedir" });
  assert.match(conteudo(), /junto=\{petsOk \? \{ pets: <PetsRegrasCampos value=\{petsRegras\} onChange=\{setPetsRegras\} \/> \} : undefined\}/);
  assert.match(conteudo(), /<RegrasCasaCampos value=\{regrasCasa\} onChange=\{setRegrasCasa\} omitir=\{\["fumo", "festas"\]\} \/>/);
  assert.match(grupos, /<ChegadaEPedidoCampos value=\{chegada\} onChange=\{setChegada\} semTipoEntrada \/>/);
  assert.doesNotMatch(grupos, /aberto:/, "os grupos nascem fechados");
});
