/*
  E82-A + E91 + E95 (/buscar clean, mockup BUSCA-CARD): uma linha de pílulas, a contagem simples acima da lista,
  Local único, "Descrever o que procuro" numa folha e a bolha da Viva fora da busca.
  Roda: node --test src/lib/busca/e82-busca-clean.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { ORDEM_PILULAS, valorDaPilula } from "./pilulas.ts";
import { contagemDaBusca } from "./titulo-busca.ts";
import { FILTROS_PAINEL_VAZIOS } from "./painel-filtros.ts";

const ler = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const busca = ler("app/(public)/buscar/search-client.tsx");
const barra = ler("components/busca/barra-pilulas.tsx");

// Asserção alterada (E1390, 10/12): a barra à FF substitui a linha de pílulas — cartão da barra (voltar · cidade e
// resumo · filtros) e linha de controles (Quartos e banheiros · Pets · busca guardada · Mapa no computador). Tipo,
// Preço, Nível e Ordenar moram na folha "Filtros". UMA barra para celular e computador, como antes; a ordem antiga
// das pílulas segue só no módulo de rótulos (ORDEM_PILULAS).
test("uma barra e uma linha de controles, na ordem da FF", () => {
  assert.deepEqual([...ORDEM_PILULAS], ["datas", "local", "tipo", "preco", "nivel", "mais", "ordenar", "mapa"]);
  const ordem = [...barra.matchAll(/data-testid="(barra-voltar|barra-local|barra-resumo|pilula-mais|pilula-quartos|pilula-pets|pilula-mapa)"/g)].map((m) => m[1]);
  assert.deepEqual(ordem, ["barra-voltar", "barra-local", "barra-resumo", "pilula-mais", "pilula-quartos", "pilula-pets", "pilula-mapa"]);
  assert.ok(barra.indexOf("<SalvarBusca") > barra.indexOf('data-testid="pilula-pets"') && barra.indexOf("<SalvarBusca") < barra.indexOf('data-testid="pilula-mapa"'));
  assert.equal((busca.match(/<BarraPilulas/g) ?? []).length, 1);
});

test("pílula ativa mostra o valor; inativa, o rótulo", () => {
  const f = { ...FILTROS_PAINEL_VAZIOS };
  for (const id of ["datas", "local", "tipo", "preco", "nivel", "ordenar"] as const) assert.equal(valorDaPilula(id, f, {}), null, id);
  assert.equal(valorDaPilula("preco", { ...f, maxPrice: 3500 }, {}), "Até R$ 3.500");
  assert.equal(valorDaPilula("tipo", { ...f, tipo: "apartamento" }, {}), "Apartamento");
  assert.equal(valorDaPilula("nivel", { ...f, nivelMin: "conforto" }, {}), "Conforto+");
  assert.equal(valorDaPilula("nivel", { ...f, nivelMin: "premium" }, {}), "Premium");
  // I1 (substitui o E105): a pílula Datas diz o período inteiro — a entrada e a duração escolhida.
  assert.equal(valorDaPilula("datas", { ...f, entrada: "2026-11-05", periodo: 120 }, {}), "Entrada 05/11 · 3–4 meses");
  assert.equal(valorDaPilula("datas", { ...f, periodo: 120 }, {}), "3–4 meses");
  assert.equal(valorDaPilula("local", f, { local: "  Uberlândia " }), "Uberlândia");
  // Local é ÚNICO: com "Perto de", a mesma pílula mostra o destino (sem segundo cartão de destino na página).
  // E921: o destino sozinho ordena (não filtra) — o rótulo diz isso; "até N min" filtra.
  assert.equal(valorDaPilula("local", f, { local: "Uberlândia", perto: "HC-UFU" }), "Por tempo até HC-UFU");
  assert.equal(valorDaPilula("ordenar", f, { ordem: "Menor preço" }), "Menor preço");
});

test("E91: a linha da contagem substitui o título grande", () => {
  assert.equal(contagemDaBusca({ n: 15, local: "Uberlândia" }), "15 imóveis em Uberlândia");
  assert.equal(contagemDaBusca({ n: 1, local: "Centro" }), "1 imóvel em Centro");
  assert.equal(contagemDaBusca({ n: 7 }), "7 imóveis");
  assert.equal(contagemDaBusca({ n: 0, local: "Uberlândia" }), "Nenhum imóvel com estes filtros");
  const linha = busca.slice(busca.indexOf('data-testid="linha-contagem"'), busca.indexOf("{descreverAberto && ("));
  // Asserção alterada (E1417, 13/12): a contagem da Sugestão A é discreta (texto pequeno, text-sm), sozinha na linha.
  assert.match(linha, /<h1 className="text-sm font-semibold tabular-nums text-ink" data-testid="titulo-busca">/);
  // Asserção alterada (E1390, 10/12): o "Salvar busca" saiu da linha da contagem para o botão redondo da barra.
  assert.doesNotMatch(linha, /<SalvarBusca versao=\{versaoBusca\} \/>/);
  // Asserção alterada (E1417, 13/12): "Descrever o que procuro" saiu da linha (o bloco inteiro saiu, Sugestão A).
  assert.doesNotMatch(linha, /data-testid="abrir-descrever"|Descrever o que procuro/);
  assert.doesNotMatch(busca, /<TituloBusca|BannerBusca|text-3xl/);
  assert.doesNotMatch(ler("app/(public)/buscar/page.tsx"), /TituloBusca|<Banner/);
});

test("E82-A: 'Onde você vai trabalhar ou estudar?' e a caixa 'Descreva o lugar ideal' saem da página", () => {
  // Asserção alterada (E1397, 11/12): por ordem expressa do E1397, a pergunta e os pontos (UFU campus, Portal) saem de
  // vez — nem página nem painel; a busca escolhe a cidade na folha "Buscar". O destino só chega pela URL.
  assert.doesNotMatch(fonteSemComentarios(busca), /<CampoDestino|painelLocal=|Onde você vai trabalhar ou estudar/);
  assert.doesNotMatch(fonteSemComentarios(barra), /Onde você vai trabalhar ou estudar|<CampoDestino/);
  // A descrição só abre numa folha; nada de botão "Aplicar nos filtros" solto na página.
  assert.equal((busca.match(/<DescricaoBusca /g) ?? []).length, 1);
  assert.match(busca, /<BottomSheet open onClose=\{\(\) => setDescreverAberto\(false\)\} title="Descrever o que procuro"[^>]*testId="folha-descrever">\s*<DescricaoBusca key=\{reinicioDescricao\}/);
  assert.doesNotMatch(busca, /Aplicar nos filtros/);
  // Asserção alterada (E1395, 11/12): o mockup aprovado do E1390 não tem a descrição no topo da folha Filtros — ela ficava
  // duplicada (folha e página). Fica uma porta só, a linha "Descrever o que procuro" sob o título da página.
  assert.doesNotMatch(busca, /data-testid="folha-descreva"/);
  // Asserção alterada (E1417, 13/12): a Sugestão A tirou a porta "Descrever o que procuro" de baixo do título; a folha
  // fica no código, mas nada a abre na tela (ver as Dúvidas do PR do E1417).
  assert.equal((busca.match(/setDescreverAberto\(true\)/g) ?? []).length, 0);
  assert.doesNotMatch(busca, /data-testid="abrir-descrever"/);
});

test("E95: a bolha 'Fale com a Viva' não cobre a busca; a ajuda fica como link no fim", () => {
  const chat = ler("components/ajuda/viva-chat.tsx");
  assert.match(chat.split("\n").find((l) => l.includes("const ESCONDER")) ?? "", /"\/buscar"/);
  assert.match(busca, /data-testid="buscar-ajuda"/);
});

test("E82-A: a folha de filtros recomeça com os filtros da URL, mesmo aberta antes de a URL ser lida", () => {
  assert.match(busca, /<FolhaFiltros\s+key=\{JSON\.stringify\(filtrosPainel\)\}\s+inicial=\{filtrosPainel\}/);
});

test("E82-A: 'Mais filtros' conta os filtros que só existem na folha (Pronto para Morar inclusive)", () => {
  // ASSERÇÃO ALTERADA (I1, opção (a) do coordenador): a Estadia saiu da folha para a pílula Datas — deixa de contar aqui.
  // Asserção alterada (E1390, 10/12): o número do ícone de filtros é contarFiltrosPainel (tudo o que mora na folha,
  // Pronto para Morar inclusive) menos a duração e as datas flexíveis, que moram na linha de resumo da barra.
  const conta = busca.slice(busca.indexOf("const secundariosAtivos"), busca.indexOf(";", busca.indexOf("const secundariosAtivos")));
  assert.match(conta, /contarFiltrosPainel\(filtrosPainel\) - \(filtrosPainel\.periodo \? 1 : 0\) - \(filtrosPainel\.entrada && filtrosPainel\.datasFlexiveis \? 1 : 0\)/);
  assert.match(ler("lib/busca/painel-filtros.ts"), /f\.readyToLiveOnly/);
});

// Asserção alterada (E1390, 10/12): a regra do E105 continua — cada filtro num lugar só —, com os lugares da barra à FF:
// a duração e a entrada na linha de resumo da barra (painel das datas); Preço, Tipo, Nível, Quartos, Comodidades,
// Acessibilidade, Só na Viva e Ordenar na folha "Filtros"; nada disso repetido na barra.
test("E105: cada filtro num lugar só — datas na linha de resumo da barra; Preço, Tipo, Nível e o resto na folha", () => {
  const folha = ler("components/busca/painel-filtros-celular.tsx");
  const semComentario = fonteSemComentarios(folha);
  for (const fora of [/Entrada em/, /OPCOES_ESTADIA/, /titulo="Estadia"/, /"periodo", o\.valor/]) assert.doesNotMatch(semComentario, fora, String(fora));
  for (const fica of ["Preço", "Tipo de imóvel", "Quartos e banheiros", "Comodidades", "Acessibilidade", "Só na Viva", "Ordenar", "Contrato"]) assert.match(folha, new RegExp(`titulo="${fica}"`), fica);
  // Asserção alterada (E1397, 11/12): a duração e a entrada moram agora em "Quando?" da folha "Buscar" (folha-busca.tsx);
  // a barra só mostra o resumo. O "Orçamento mensal" da folha Buscar é ordem expressa do E1397 (estrutura do FF) e
  // escreve o MESMO filtro de preço da folha Filtros (maxPrice) — não é um segundo filtro.
  const barraSem = fonteSemComentarios(barra);
  const buscaSem = fonteSemComentarios(ler("components/busca/folha-busca.tsx"));
  assert.equal((buscaSem.match(/OPCOES_ESTADIA\.map/g) ?? []).length, 1);
  const datas = buscaSem.slice(buscaSem.indexOf('data-testid="painel-pilula-datas"'));
  assert.ok(datas.includes("cinzaEstadia.map"));
  // Asserção alterada (E1407, 11/12): o orçamento escreve o MESMO estado de preço (teto e mínimo), com as opções da folha Filtros.
  assert.match(buscaSem, /muda\(orcamentoDoValor\(e\.target\.value\)\)/);
  assert.doesNotMatch(fonteSemComentarios(busca), /OPCOES_ESTADIA/);
  for (const fora of [/OPCOES_ESTADIA|OPCOES_PRECO|OPCOES_TIPO|NIVEIS\b/, /pilula\("(tipo|preco|nivel|ordenar)"\)/]) assert.doesNotMatch(barraSem, fora, String(fora));
});

test("E105: 'Limpar tudo' é botão de contorno, por baixo do 'Mostrar N imóveis'", () => {
  const folha = ler("components/busca/painel-filtros-celular.tsx");
  assert.match(folha, /data-testid="limpar-tudo"\s+className=\{buttonClasses\(\{ variant: "secondary"/);
  // Asserção alterada (E1395, 11/12): o rodapé do mockup aprovado do E1390 empilha — "Mostrar N imóveis" por cima,
  // "Limpar tudo" por baixo (antes: lado a lado, Limpar à esquerda).
  assert.match(folha, /<div className="flex flex-col gap-3">\s*<button[\s\S]*?data-testid="aplicar-filtros"[\s\S]*?data-testid="limpar-tudo"[\s\S]*?Limpar tudo/);
});

test("E106: 'Publicar pedido' na linha da contagem, como texto secundário (o cartão do fim da lista fica)", () => {
  const linha = busca.slice(busca.indexOf('data-testid="linha-contagem"'), busca.indexOf("{descreverAberto && ("));
  // Asserção alterada (E1417, 13/12): o "Publicar pedido" da linha saiu (Sugestão A): o pedido é o cartão do fim da lista,
  // que passa a aparecer sempre que há resultados. A linha da contagem continua sem botão nenhum.
  assert.doesNotMatch(linha, /data-testid="linha-publicar-pedido"/);
  assert.doesNotMatch(linha, /buttonClasses\(/, "nenhum botão (muito menos um 2º primário) na linha da contagem");
  assert.match(busca, /testId="busca-cartao-pedido"/);
});

test("E106: o 'Tempo máximo até o trabalho' aparece ao abrir o Local, desabilitado com a dica até haver destino", () => {
  const campo = ler("components/busca/campo-destino.tsx");
  assert.match(campo, /export const ROTULO_TEMPO_MAXIMO = "Tempo máximo até o trabalho";/);
  assert.match(campo, /\{destino \? \([\s\S]*data-testid="destino-opcoes"[\s\S]*\) : \([\s\S]*data-testid="destino-ate-espera"[\s\S]*disabled[\s\S]*\{DICA_TEMPO_SEM_DESTINO\}/);
  assert.match(campo, /export const DICA_TEMPO_SEM_DESTINO = "escolha um destino";/);
});
