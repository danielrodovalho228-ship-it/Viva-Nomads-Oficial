/*
  E1436 — fatia central (passos 3 a 5, mockups e1436-cadastro-completo, aprovados pelo Daniel em 11/12).
  A. A qualificação separada morre: o quadro "Qualificação, 1 de 5" deixa de existir no fluxo. O anúncio novo começa no
     Passo 1; a avaliação do nível vive dentro do Passo 4 (Detalhes e comodidades). Os links antigos (?qualificacao=1,
     o botão "Qualificação" de Meus imóveis) levam ao nível no Passo 4 — nada se perde: as respostas da qualificação já
     tinham casa no Passo 4 (padrão mínimo, internet, comodidades e o nível).
  Roda: node --test src/lib/anuncio/e1436-fatia-central.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { etapaPedida } from "./cadastro-e1436.ts";
import { ETAPA } from "./etapas-ids.ts";

const ler = (p: string) => readFileSync(join(process.cwd(), "src", p), "utf8");
const pagina = ler("app/(dashboard)/dashboard/imoveis/novo/page.tsx");
const meus = ler("app/(dashboard)/dashboard/imoveis/imoveis-client.tsx");

test("A1. o assistente não tem mais a tela da Qualificação", () => {
  assert.doesNotMatch(pagina, /<Qualificacao\b/);
  assert.doesNotMatch(pagina, /from "\.\/qualificacao"/);
  assert.doesNotMatch(pagina, /mostrarQualificacao/);
  assert.doesNotMatch(pagina, /começa pela qualificação/);
});

test("A2. ?qualificacao=1 (link antigo) abre o Passo 4, onde o nível vive; ?etapa= continua a mandar", () => {
  assert.equal(etapaPedida(null, "1"), ETAPA.detalhes);
  assert.equal(etapaPedida(null, null), null);
  assert.equal(etapaPedida(null, "0"), null);
  assert.equal(etapaPedida("regras", "1"), ETAPA.regras);
  assert.equal(etapaPedida("fotos", null), ETAPA.fotos);
  assert.match(pagina, /etapaPedida\(searchParams\.get\("etapa"\), searchParams\.get\("qualificacao"\)\)/);
  // E o primeiro desenho já nasce no passo pedido (sem saltar do Passo 1).
  assert.match(pagina, /etapaPedida\(paramsIniciais\.get\("etapa"\), paramsIniciais\.get\("qualificacao"\)\)/);
});

test("A3. ?qualificacao=1 abre o bloco do nível (como o link do nível, #nivel-cadastro)", () => {
  assert.match(pagina, /paramsIniciais\.get\("qualificacao"\) === "1"\s*\|\|\s*window\.location\.hash === `#\$\{ANCORA_NIVEL_CADASTRO\}`/);
});

test("A4. Meus imóveis: o rascunho leva ao nível no Passo 4, não às 5 telas", () => {
  assert.doesNotMatch(meus, /qualificacao=1/);
  assert.match(meus, /href=\{destinoNivel\(p\.id, "draft"\)\}[^>]*data-testid="rascunho-nivel"/);
  assert.match(meus, />\s*Nível do anúncio\s*</);
});

/*
  B. O Passo 4 é UMA tela (mockup e1436, Etapa 4): detalhes, camas, comodidades, o padrão mínimo com a contagem visível,
     a internet e as câmeras, a acessibilidade e o bloco do nível ABERTO — "Nível do seu anúncio", o porquê (a área mais
     fraca), "Como chegar ao Conforto" em lista numerada, a linha do Premium, área a área e o avaliador. Abaixo do mínimo
     não publica (a regra de sempre: o padrão mínimo é item da prontidão).
*/
import { resumoDoNivelPasso4 } from "../niveis/resumo-passo4.ts";
import { textoContagemPadrao } from "./cadastro-e1436.ts";

const nivelCadastro = ler("components/niveis/nivel-cadastro.tsx");
const AREAS_CONFORTO = { sono: "premium", clima: "conforto", banho: "conforto", cozinha: "premium", sala: "conforto", trabalho: "essencial", internet: "conforto", lavanderia: "conforto", ruido: "conforto" } as const;

test("B1. o porquê do nível: a área mais fraca, por extenso", () => {
  const r = resumoDoNivelPasso4({ nivel: "essencial", proximo: "conforto", porArea: AREAS_CONFORTO, falta: [] });
  assert.equal(r.frase, "Hoje o seu anúncio está em Essencial, por causa da área de trabalho.");
  const duas = resumoDoNivelPasso4({ nivel: "essencial", proximo: "conforto", porArea: { ...AREAS_CONFORTO, internet: "essencial" }, falta: [] });
  assert.equal(duas.frase, "Hoje o seu anúncio está em Essencial, por causa das áreas de trabalho e internet.");
  // Todas no mesmo nível: não há "por causa".
  const iguais = resumoDoNivelPasso4({ nivel: "conforto", proximo: "premium", porArea: Object.fromEntries(Object.keys(AREAS_CONFORTO).map((a) => [a, "conforto"])) as never, falta: [] });
  assert.equal(iguais.frase, "Hoje o seu anúncio está em Conforto.");
  // Abaixo do mínimo: não publica, e a frase diz isso.
  const abaixo = resumoDoNivelPasso4({ nivel: "em_adequacao", proximo: "essencial", porArea: { ...AREAS_CONFORTO, sono: "em_adequacao" }, falta: [] });
  assert.equal(abaixo.frase, "Abaixo do Essencial: o anúncio não publica até as 12 declarações do padrão mínimo estarem confirmadas.");
});

test("B2. 'Como chegar ao Conforto': um passo por item, numerado, com a prova certa (foto, medição, ruído)", () => {
  const r = resumoDoNivelPasso4({
    nivel: "essencial",
    proximo: "conforto",
    porArea: AREAS_CONFORTO,
    falta: [
      { area: "trabalho", itens: [{ chave: "mesa_trabalho", rotulo: "Mesa e cadeira de trabalho", prova: "foto" }] },
      { area: "internet", itens: [{ chave: "internet_medida_quarto", rotulo: "Internet medida no quarto", prova: "medida" }, { chave: "internet_medida_trabalho", rotulo: "Internet medida no trabalho", prova: "medida" }] },
      { area: "ruido", itens: [{ chave: "ruido_controlado", rotulo: "Ruído controlado", prova: "ruido" }] },
    ],
  });
  assert.equal(r.comoChegarTitulo, "Como chegar ao Conforto");
  assert.deepEqual(r.comoChegar, [
    "Tire a foto de mesa e cadeira de trabalho, no imóvel, pelo celular.",
    "Meça a internet no imóvel, pelo celular, para a área de internet entrar na conta.",
    "Responda às perguntas do ruído do endereço.",
  ]);
  const premium = resumoDoNivelPasso4({ nivel: "conforto", proximo: "premium", porArea: AREAS_CONFORTO, falta: [] });
  assert.equal(premium.comoChegarTitulo, "Como chegar ao Premium");
  const topo = resumoDoNivelPasso4({ nivel: "premium", proximo: null, porArea: AREAS_CONFORTO, falta: [] });
  assert.equal(topo.comoChegarTitulo, null);
  assert.deepEqual(topo.comoChegar, []);
});

test("B3. a linha do Premium nomeia as áreas que têm de subir; área a área com o nível de cada uma", () => {
  const r = resumoDoNivelPasso4({ nivel: "essencial", proximo: "conforto", porArea: AREAS_CONFORTO, falta: [] });
  assert.equal(r.premium, "Para o Premium, todas as áreas têm de estar em Premium. Hoje faltam clima, banho, sala, trabalho, internet, lavanderia e ruído subirem.");
  const uma = resumoDoNivelPasso4({ nivel: "conforto", proximo: "premium", porArea: { ...Object.fromEntries(Object.keys(AREAS_CONFORTO).map((a) => [a, "premium"])), sala: "conforto" } as never, falta: [] });
  assert.equal(uma.premium, "Para o Premium, todas as áreas têm de estar em Premium. Hoje falta a sala subir.");
  assert.equal(resumoDoNivelPasso4({ nivel: "premium", proximo: null, porArea: AREAS_CONFORTO, falta: [] }).premium, null);
  assert.deepEqual(r.areas.slice(0, 2), [
    { area: "sono", texto: "Sono: Premium" },
    { area: "clima", texto: "Clima: Conforto" },
  ]);
  assert.equal(resumoDoNivelPasso4({ nivel: "em_adequacao", proximo: "essencial", porArea: { ...AREAS_CONFORTO, banho: "em_adequacao" }, falta: [] }).areas[2].texto, "Banho: abaixo do Essencial");
});

test("B4. o padrão mínimo diz a contagem à vista: 'N de 12 confirmadas. Faltam N.'", () => {
  assert.equal(textoContagemPadrao(9, 12), "9 de 12 confirmadas. Faltam 3.");
  assert.equal(textoContagemPadrao(11, 12), "11 de 12 confirmadas. Falta 1.");
  assert.equal(textoContagemPadrao(12, 12), "12 de 12 confirmadas.");
  assert.match(pagina, /data-testid="conforto-contagem"[^>]*>\s*\{textoContagemPadrao\(/);
});

test("B5. o Passo 4 é uma tela só: as peças todas juntas, sem 'Comodidades · N de 3' e sem as partes no Continuar", () => {
  assert.doesNotMatch(pagina, /parteComodidades === [123] &&/);
  assert.doesNotMatch(pagina, /COMODIDADES\.parte\(parteComodidades\)/);
  assert.doesNotMatch(pagina, /parteDepois\(/);
  const passo = pagina.slice(pagina.indexOf("{step === ETAPA.comodidades && ("), pagina.indexOf("{step === ETAPA.regras && ("));
  for (const v of ["<EtapaDetalhes", "<QuartosECamasVista", "<ExtrasVista", "<PadraoMinimoVista", "<ObrigatoriosVista", "<EstruturaAcessibilidade", "<NivelNoCadastro"]) assert.ok(passo.includes(v), v);
  // A ordem do mockup: detalhes, comodidades, padrão mínimo, acessibilidade, nível.
  const ordem = ["<EtapaDetalhes", "<ExtrasVista", "<PadraoMinimoVista", "<EstruturaAcessibilidade", "<NivelNoCadastro"].map((v) => passo.indexOf(v));
  assert.deepEqual([...ordem].sort((a, b) => a - b), ordem);
});

test("B6. o nível e a acessibilidade ficam abertos (fora dos grupos fechados); o 'Resolver' rola até a secção", () => {
  const passo = pagina.slice(pagina.indexOf("{step === ETAPA.comodidades && ("), pagina.indexOf("{step === ETAPA.regras && ("));
  assert.doesNotMatch(passo, /id: "nivel"/);
  assert.doesNotMatch(passo, /id: "acessibilidade"/);
  assert.match(passo, /data-testid="passo4-nivel"/);
  assert.match(pagina, /document\.querySelector\(`\[data-testid="v2-parte-\$\{[a-zA-Z]+\}"\]`\)\?\.scrollIntoView/);
});

test("B7. o bloco do nível segue o mockup: título, porquê, como chegar numerado, Premium, área a área e o avaliador", () => {
  assert.match(nivelCadastro, />\s*Nível do seu anúncio\s*</);
  assert.match(nivelCadastro, /O nível conquista-se, e vale o da área mais fraca\./);
  assert.match(nivelCadastro, /data-testid="nivel-cadastro-porque"/);
  assert.match(nivelCadastro, /<ol[^>]*data-testid="nivel-como-chegar"/);
  assert.match(nivelCadastro, /data-testid="nivel-premium"/);
  assert.match(nivelCadastro, /data-testid="nivel-por-area"/);
  assert.match(nivelCadastro, /Prefere que um avaliador da Viva vá ao imóvel e comprove o nível por você\?/);
  assert.match(nivelCadastro, /href="\/ajuda\/fale-com-a-viva"[^>]*data-testid="nivel-avaliador"/);
  assert.match(nivelCadastro, /resumoDoNivelPasso4\(/);
});
