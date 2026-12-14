/*
  E1328 (Cadastro v2, etapa D, Passo 4 — Detalhes): a fiação do assistente real com a vista aprovada (DetalhesVista).
   • O cabeçalho do desenho: "Como é o imóvel?" e "Conte só o que o morador vai usar."; o passo dentro de v2-conteudo;
     sem a legenda do asterisco, sem o título "Características" nem o lembrete de editar depois (o desenho não os tem).
   • A vista partilhada pelo protótipo e pelo real: quartos, banheiros, a área, pessoas e vagas; a área que falta diz a
     frase aprovada ("A área precisa ser maior que 0 m²."); banheiros e pessoas seguem recusando o vazio.
   • W-3: nada nasce decidido — chegar ao passo já não põe a sugestão no "Pessoas" (E259 6); o vazio mostra 0 e continua
     não preenchido.
   • W-1: o que só o real tem (a marca de sugerido da IA, a de veio da matrícula) fica junto do contador; os campos da
     chácara (obrigatórios para publicar esse tipo) ficam dentro do passo, só para a chácara.
  Roda: node --test src/lib/cadastro-v2/e1328-etapa-d-passo4.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { AJUDA, ERRO_DA_ETAPA, PERGUNTA } from "../prototipos/cadastro/textos.ts";

const ler = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const PAGINA = ler("app/(dashboard)/dashboard/imoveis/novo/page.tsx");
const TELA = ler("app/(dashboard)/dashboard/imoveis/novo/etapa-detalhes.tsx");
const VISTA = ler("components/cadastro-v2/etapa-detalhes.tsx");
const PROTO = ler("components/cadastro-v2/etapas-1-4.tsx");

const blocoPasso4 = () => {
  // Asserção alterada (E1436 fatia 1, 11/12): detalhes e comodidades são uma etapa só; os detalhes abrem a 1.ª parte.
  // Asserção alterada (E1436 fatia central, 13/12: o Passo 4 é uma tela só): os detalhes abrem a secção v2-parte-1 do
  // passo, antes das camas — já não há "parteComodidades === 1".
  const i = PAGINA.indexOf('data-testid="v2-parte-1">');
  assert.ok(i > 0, "o bloco do Passo 4");
  return PAGINA.slice(i, PAGINA.indexOf("<QuartosECamasVista", i));
};
const irPara = () => PAGINA.slice(PAGINA.indexOf("function irPara("), PAGINA.indexOf("// IA das fotos (prompt 10)"));

test("o cabeçalho do desenho (pergunta e ajuda); o passo dentro de v2-conteudo; sem legenda, título antigo ou lembrete", () => {
  assert.equal(PERGUNTA[4], "Como é o imóvel?");
  assert.equal(AJUDA[4], "Conte só o que o morador vai usar.");
  // Asserção alterada (E1436 fatia 1, 11/12): o cabeçalho é o do mockup e1436; o bloco dos detalhes fica por cima das comodidades.
  // O cabeçalho do real é um só, o do mockup e1436 (ver e1436-fatia1-ordem.test.ts); PERGUNTA/AJUDA ficam no protótipo.
  // Asserção alterada (E1436 fatia central, 13/12: o Passo 4 é uma tela só; o subtítulo "Comodidades · N de 3" morreu): subtitulo={null}.
  assert.match(PAGINA, /<CabecalhoPasso\s+subtitulo=\{null\}\s+pergunta=\{ETAPAS_E1436\[pos\]\.titulo\}/);
  // Asserção alterada (E1436 fatia central, 13/12: o Passo 4 é uma tela só): o bloco dos detalhes abre a secção v2-parte-1.
  assert.match(blocoPasso4(), /^data-testid="v2-parte-1">\s*<div className="space-y-6" data-testid="v2-bloco-detalhes">\s*<EtapaDetalhes\b/);
  assert.doesNotMatch(blocoPasso4(), /EtapaEncontramos|parte="espaco"/, "o cartão de linhas antigo saiu");
  assert.doesNotMatch(PAGINA, /<LegendaObrigatorio/);
  assert.doesNotMatch(TELA + VISTA, /TITULO_CARACTERISTICAS|ESPACO_EDITAR_DEPOIS|espaco-editar-depois|caracteristicas-titulo/);
});

test("o protótipo e o real usam a mesma vista", () => {
  const proto = PROTO.slice(PROTO.indexOf("export function EtapaDetalhes"));
  assert.match(proto.slice(0, proto.indexOf("\n}\n")), /<DetalhesVista\b/);
  assert.match(TELA, /<DetalhesVista\b/);
  assert.doesNotMatch(TELA, /<input|<Contador\b|<label/, "o real não desenha campo por fora da vista");
});

test("a área que falta diz a frase aprovada; banheiros e pessoas seguem recusando o vazio", () => {
  assert.equal(ERRO_DA_ETAPA[4].mensagem, "A área precisa ser maior que 0 m².");
  assert.equal(ERRO_DA_ETAPA[4].campo, "area");
  const v = PAGINA.slice(PAGINA.indexOf("if (s === ETAPA.detalhes) {"), PAGINA.indexOf("if (s === ETAPA.descricao"));
  assert.match(v, /if \(\(Number\(areaM2\) \|\| 0\) <= 0\) e\.area = ERRO_DA_ETAPA\[4\]\.mensagem;/);
  assert.match(v, /if \(\(Number\(bathrooms\) \|\| 0\) < 1\) e\.banheiros = /);
  assert.match(v, /if \(\(Number\(maxGuests\) \|\| 0\) < 1\) e\.capacidade = /);
  assert.match(blocoPasso4(), /erros=\{\{ banheiros: erros\.banheiros, area: erros\.area, pessoas: erros\.capacidade \}\}/);
});

test("W-3: chegar ao passo não decide o \"Pessoas\" (sem a sugestão do E259 6); o vazio mostra 0 e não grava", () => {
  assert.doesNotMatch(irPara(), /setMaxGuests|capacidadeSugerida|"capacidade"/);
  assert.doesNotMatch(irPara(), /ETAPA\.detalhes/);
  assert.match(TELA, /placeholder|numeroDoCampo/);
  assert.doesNotMatch(TELA, /set(MaxGuests|Bedrooms|Bathrooms|AreaM2|ParkingSpots)\([^)]*\)\s*;?\s*$/m, "renderizar não grava nada");
});

test("W-1: as marcas do real junto do contador; a chácara dentro do passo, só para a chácara", () => {
  assert.match(TELA, /junto\[c\] = <Sugerido \/>/);
  assert.match(TELA, /daMatricula\?\.has\("vagas"\)\) junto\.vagas = <VeioDaMatricula \/>/);
  assert.match(TELA, /daMatricula\?\.has\("area"\)\) junto\.area = <VeioDaMatricula \/>/);
  assert.match(blocoPasso4(), /\{ehChacara\(propertyType\) && \(\s*<CamposChacara /);
});
