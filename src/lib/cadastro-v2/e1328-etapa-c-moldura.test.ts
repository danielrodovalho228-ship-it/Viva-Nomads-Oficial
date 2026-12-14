/*
  E1328 (Cadastro v2, etapa C) — a MOLDURA das telas novas no assistente real, igual à do protótipo aprovado:
  1. a barra do topo "N de 10 · Nome" com os 10 passos e o âmbar do W-2 onde falta algo para publicar;
  2. no computador, duas colunas (formulário + prévia fixa); no telemóvel, "Ver prévia" abre a prévia numa folha;
  3. o rodapé fixo com "Voltar", "Guardado há N s", "Continuar" e a barra do passo; "Para publicar, falta:" perto dele;
  4. a frase nova do endereço no Passo 3 (do coordenador), no protótipo e no assistente real.
  Os DOIS desenham com os mesmos componentes (src/components/cadastro-v2): a fidelidade nasce da mesma peça, e a spec
  t2280 compara a tela real com as capturas aprovadas (0,5%).
  Roda: node --test src/lib/cadastro-v2/e1328-etapa-c-moldura.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { AJUDA_ENDERECO, FRASE_ENDERECO_EXATO, LARGURA_PROGRESSO, NOMES_ETAPAS, passoDoTopo, textoGuardado, tituloPassoTopo } from "./moldura.ts";
import { TELAS_ASSISTENTE } from "../anuncio/assistente-telas.ts";
import { AJUDA } from "../prototipos/cadastro/textos.ts";
import { ETAPAS_E1436 } from "../anuncio/cadastro-e1436.ts";

const RAIZ = new URL("../../../", import.meta.url).pathname;
const ler = (f: string) => fonteSemComentarios(readFileSync(RAIZ + f, "utf8"));
const NOVO = "src/app/(dashboard)/dashboard/imoveis/novo/page.tsx";
const PROTO = "src/components/cadastro-v2/moldura.tsx";
const TOPO = "src/components/cadastro-v2/topo-passos.tsx";
const RODAPE = "src/components/cadastro-v2/rodape-cadastro.tsx";

test("textos da moldura: a barra do topo e o 'Guardado há' (segundos, minutos, depois a hora)", () => {
  assert.equal(passoDoTopo(3, 10, NOMES_ETAPAS[2]), "3 de 10 · Endereço");
  assert.equal(NOMES_ETAPAS.length, 10);
  assert.equal(textoGuardado(2, "10:15"), "Guardado há 2 s");
  assert.equal(textoGuardado(0, null), "Guardado há 0 s");
  assert.equal(textoGuardado(59.9, null), "Guardado há 59 s");
  assert.equal(textoGuardado(60, null), "Guardado há 1 min");
  assert.equal(textoGuardado(3599, null), "Guardado há 59 min");
  assert.equal(textoGuardado(3600, "10:15"), "Guardado às 10:15");
  assert.equal(textoGuardado(-5, null), "Guardado há 0 s", "relógio adiantado não dá número negativo");
  assert.equal(textoGuardado(Number.NaN, null), "Guardado há 0 s");
  assert.equal(Object.keys(LARGURA_PROGRESSO).length, 10);
  assert.equal(LARGURA_PROGRESSO[10], "w-full");
  assert.equal(tituloPassoTopo({ n: 2, nome: "Fotos", estado: "falta", faltam: ["Mais 3 fotos", "Capa"] }), "Fotos: Mais 3 fotos; Capa");
  assert.equal(tituloPassoTopo({ n: 1, nome: "Tipo", estado: "feito", faltam: [] }), "Tipo");
});

test("a frase nova do endereço no Passo 3, no protótipo e no assistente real (sem 'fechar contrato')", () => {
  assert.equal(FRASE_ENDERECO_EXATO, "O endereço exato só aparece depois que você aceita a candidatura ou confirma uma visita presencial.");
  // E1432: a ajuda do Passo 3 do protótipo diz o que fazer; a regra (FRASE_ENDERECO_EXATO) fica na vista pública da etapa.
  assert.equal(AJUDA_ENDERECO, "Digite o CEP ou o começo do endereço. A Viva preenche o resto para você.");
  // Asserção alterada (Dúvida 9 do #4699, opção (a) do Gerente, 13/12): fica o texto aprovado do E1436. A linha de base do
  // Passo 3 (o protótipo, de onde saem as capturas passo-03 da t2300) passa a ter o porquê do E1436 no cabeçalho e a frase do
  // endereço exato no topo do bloco, como o real. Antes: assert.equal(AJUDA[3], AJUDA_ENDERECO).
  assert.equal(AJUDA[3], ETAPAS_E1436.find((e) => e.id === "endereco")!.porque);
  assert.match(readFileSync(`${RAIZ}src/components/cadastro-v2/etapas-1-4.tsx`, "utf8"), /data-testid="endereco-exato-protegido"[^>]*>\{FRASE_ENDERECO_EXATO\}<\/p>/);
  // Asserção alterada (E1436 fatia 1, 11/12; merge da main 13/12): no real, o endereço é o Passo 2 com o porquê do mockup (não a
  // AJUDA_ENDERECO do E1432); a frase fica no topo do bloco do endereço.
  assert.match(ler(NOVO), /data-testid="endereco-exato-protegido"[^>]*>\{FRASE_ENDERECO_EXATO\}<\/p>/);
  assert.notEqual(TELAS_ASSISTENTE[1].subtitulo, TELAS_ASSISTENTE[2].subtitulo);
  assert.doesNotMatch(AJUDA[3], /fechar contrato/);
});

test("protótipo e assistente real desenham a moldura com as MESMAS peças", () => {
  for (const f of [PROTO, NOVO]) {
    const s = ler(f);
    assert.match(s, /<TopoPassos\b/, `${f}: barra do topo`);
    assert.match(s, /<RodapeCadastro\b/, `${f}: rodapé`);
    assert.match(s, /<ParaPublicarFalta\b/, `${f}: Para publicar, falta`);
    assert.match(s, /<VerPrevia\b/, `${f}: Ver prévia`);
  }
  const novo = ler(NOVO);
  assert.match(novo, /from "@\/components\/cadastro-v2\/topo-passos"/);
  assert.match(novo, /from "@\/components\/cadastro-v2\/rodape-cadastro"/);
  assert.match(novo, /from "@\/components\/cadastro-v2\/para-publicar-falta"/);
  assert.match(novo, /from "@\/components\/cadastro-v2\/ver-previa"/);
  assert.doesNotMatch(novo, /<IndicePassos\b|<RodapeAssistente\b/, "o índice e o rodapé antigos saem dos passos");
  assert.doesNotMatch(novo, /data-testid="cadastro-linha-selo"/, "o selo acima do título sai: o estado do salvamento mora no rodapé");
});

test("barra do topo: 'N de 10 · Nome', os 10 passos, âmbar onde falta (W-2), ✓ no feito, o atual em verde", () => {
  const s = ler(TOPO);
  assert.match(s, /aria-label="Passos do cadastro"/);
  assert.match(s, /data-testid="v2-topo"/);
  // Asserção alterada (E1436 fatia 1, 11/12): o real passa o texto "Etapa N de 10 · Nome" do mockup; o protótipo segue com passoDoTopo.
  assert.match(s, /\{p\.texto \?\? passoDoTopo\(p\.n, p\.passos\.length, atual\.nome\)\}/);
  assert.match(s, /data-falta=\{falta \? "1" : undefined\}/);
  assert.match(s, /"aria-current": ehAtual \? \("step" as const\) : undefined/);
  assert.match(s, /border-amber-300 bg-amber-50 text-amber-900/);
  assert.match(s, /border-forest bg-forest text-white/);
  assert.match(s, /<CircleAlert\b/);
  assert.match(s, /<Check\b/);
  // Asserção alterada (E1436 fatia 1, 12/12): a régua é a mesma; com o texto "Etapa N de 10 · Nome" o texto e as pílulas
  // ficam em coluna (altura estável, a t646), e sem texto (protótipo) segue a linha que quebra.
  assert.match(s, /"mx-auto flex max-w-6xl gap-3 px-4 py-3 sm:px-8", p\.texto \? "flex-col items-start gap-2" : "flex-wrap items-center"/, "a régua das capturas aprovadas");
});

test("rodapé: Voltar e 'Guardado' à esquerda, um só primário à direita, a barra do passo N/10, fixo na largura toda", () => {
  const s = ler(RODAPE);
  assert.match(s, /vn-rodape-fluxo fixed inset-x-0/);
  assert.match(s, /role="progressbar" aria-label="Progresso do cadastro"/);
  assert.match(s, /LARGURA_PROGRESSO\[p\.n\]/);
  assert.match(s, /const ids = \{ rodape: "v2-rodape", voltar: "v2-voltar", guardado: "v2-guardado", \.\.\.p\.ids \};/);
  assert.match(s, /data-testid=\{ids\.guardado\}/);
  assert.equal((s.match(/data-testid=\{ids\.voltar\}/g) ?? []).length, 2, "o Voltar, link ou botão");
  assert.match(s, /mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-8/);
  // Asserção alterada (E1436 fatia 1, 11/12): com a faixa "Guardado automaticamente" o rodapé cresce.
  assert.match(s, /aria-hidden className=\{p\.faixa \? "h-40" : "h-32"\}/, "o espaçador reserva o lugar do rodapé (e da faixa)");
  assert.doesNotMatch(s, /style=\{/);
});

test("assistente real: a barra do topo na largura da tela, as colunas na régua das capturas, a prévia fixa e o 'Ver prévia'", () => {
  const s = ler(NOVO);
  assert.match(s, /data-testid="v2-topo-faixa" className="-mx-4 -mt-6 sm:-mx-8"/, "a faixa da barra encosta nas bordas da moldura");
  // MUDANÇA DECLARADA (E1328, etapa D — Passo 10): a grade com a prévia fixa vale também na revisão (captura a 1440).
  assert.match(s, /className="mx-auto max-w-\[68rem\] py-8 lg:grid lg:grid-cols-\[minmax\(0,1fr\)_22rem\] lg:gap-12"/, "a régua do protótipo (max-w-6xl menos as margens)");
  assert.match(s, /<aside className="hidden lg:block"[^>]*data-testid="novo-resumo"/);
  assert.match(s, /<div className="sticky top-24">/, "a prévia fica presa abaixo do topo fixo (64 px) e da folga");
  assert.match(s, /<div className="mt-6 lg:hidden" data-testid="previa-ver-passo">\s*<VerPrevia>/);
  assert.match(s, /\{faltaAqui\.length > 0 && step !== ETAPA\.revisao && <ParaPublicarFalta itens=\{faltaAqui\} \/>\}/, "W-2 perto do Continuar; a revisão tem a sua lista");
  assert.match(s, /guardado=\{textoDoSalvamento\}/);
});

// Decisão do Gerente sobre a t2123 (mordida da Pista 3, 05/12): depois de o dono confirmar, o assistente e o cartão de
// Meus imóveis leem o MESMO número, da MESMA função única das pendências (pendenciasParaPublicar, E1323) e com o mesmo
// texto (textoFaltamItens). No assistente, o número mora na prévia do anúncio (coluna fixa; no telemóvel, a folha do
// "Ver prévia") — fora da barra do topo e do rodapé, que seguem iguais às capturas aprovadas.
test("t2123: o assistente mostra o mesmo 'Faltam N itens · N%' do cartão de Meus imóveis, da mesma função", () => {
  const novo = ler(NOVO);
  const previa = ler("src/app/(dashboard)/dashboard/imoveis/novo/previa-anuncio.tsx");
  const cartao = ler("src/app/(dashboard)/dashboard/imoveis/imoveis-client.tsx");
  assert.match(novo, /const pendencias = pendenciasParaPublicar\(prontidao\);/);
  assert.match(novo, /pronto=\{editingId \? null : \{ total: pendencias\.total, pct: pendencias\.pct \}\}/);
  assert.match(previa, /data-testid="previa-faltam">\s*\{textoFaltamItens\(p\.pronto\.total\)\}/);
  assert.match(previa, /data-testid="previa-pct">\s*\{p\.pronto\.pct\}%/);
  assert.match(previa, /import \{ textoFaltamItens \} from "@\/lib\/anuncio\/cartao-rascunho";/);
  assert.match(cartao, /const pend = comp \? pendenciasParaPublicar\(comp\) : null;/);
  // Asserção alterada (E1425, telas 6 e 7, decisão do Gerente de 13/12/2026): o cartão de Meus imóveis nomeia o passo que falta, da mesma função
  // (pendenciasParaPublicar); a prévia do assistente segue com a contagem. A percentagem continua a mesma nos dois.
  assert.match(cartao, /data-testid="cartao-faltam">\s*\{textoPassoQueFalta\(pend\)\}/);
  assert.match(cartao, /data-testid="cartao-pct">\s*\{pend\.pct\}%/);
});

// Mordida da Pista 3 (05/12): os fugitivos da moldura que a varredura de mutação achou — a tabela da barra, os nomes, e a
// forma exata do que a página passa à moldura (o clique da barra, o estado do salvamento, o Continuar e o Publicar).
test("a tabela da barra do passo (N décimos) e os nomes curtos das 10 etapas, exatos", () => {
  assert.deepEqual(LARGURA_PROGRESSO, { 1: "w-1/10", 2: "w-2/10", 3: "w-3/10", 4: "w-4/10", 5: "w-5/10", 6: "w-6/10", 7: "w-7/10", 8: "w-8/10", 9: "w-9/10", 10: "w-full" });
  assert.deepEqual([...NOMES_ETAPAS], ["Tipo", "Fotos", "Endereço", "Detalhes", "Comodidades", "Regras", "Título e descrição", "Preço", "Disponibilidade", "Revisão"]);
});

test("a página: o clique na barra vai ao passo, o salvamento diz os três estados, o Continuar e o Publicar seguem as regras", () => {
  const s = ler(NOVO);
  assert.match(s, /onIr=\{\(n\) => \{\s*setErros\(\{\}\);\s*setPendenciaSaida\(null\);\s*irPara\(n - 1\);\s*\}\}/, "o passo N é a posição N − 1");
  assert.match(
    s,
    /const textoDoSalvamento =\s*saveStatus === "saved" && salvoEmMs != null \? \(\s*<GuardadoHa key=\{salvoEmMs\} desde=\{salvoEmMs\} hora=\{savedAt \|\| null\} \/>\s*\) : saveStatus === "saving" \? \(\s*"Salvando…"\s*\) : saveStatus === "error" \? \(\s*saveErro \? `Não foi possível salvar: \$\{saveErro\}` : "Sem conexão — não salvo"\s*\) : null;/,
  );
  assert.match(s, /guardadoErro=\{saveStatus === "error"\}/);
  assert.match(s, /ids=\{\{ rodape: "assistente-rodape", voltar: "cadastro-voltar", guardado: "estado-salvamento" \}\}/);
  assert.match(s, /estadoGuardado=\{saveStatus\}/);
  const prim = s.slice(s.indexOf("<RodapeCadastro"), s.indexOf("{/* E193:"));
  assert.match(prim, /pos < ULTIMA_ETAPA \? \(\s*<Button\s+size="lg"\s+(?:\/\/[^\n]*\n\s*)*onMouseDown=\{\(e\) => e\.preventDefault\(\)\}\s+onClick=\{avancarEtapa\}/, "E135: o Continuar não rouba o foco");
  assert.match(prim, /<Button size="lg" onMouseDown=\{\(e\) => e\.preventDefault\(\)\} onClick=\{\(\) => publish\(false\)\} disabled=\{publishing \|\| !podePublicar\} title=\{motivoTravado \?\? undefined\} className="shrink-0" data-testid="publicar-anuncio">/);
});

test("o relógio do 'Guardado há' anda de segundo em segundo e para quando a peça sai; 'Ver prévia' abre a folha da casa", () => {
  const g = ler("src/components/cadastro-v2/guardado-ha.tsx");
  assert.match(g, /const t = setInterval\(\(\) => setAgora\(Date\.now\(\)\), 1000\);\s*return \(\) => clearInterval\(t\);/);
  assert.match(ler("src/components/cadastro-v2/ver-previa.tsx"), /<BottomSheet open=\{aberta\} onClose=\{\(\) => setAberta\(false\)\} title=\{VER_PREVIA\} testId="v2-folha-previa">/);
});

/*
  Segunda mordida da Pista 3 (05/12), t474 a 390: o "Ver no tamanho real" abre de DENTRO da folha do "Ver prévia" (E1328),
  e a folha da casa (z-[90]) ficava por cima da prévia em tamanho real (z-50) — o "Fechar" nunca recebia o toque. A prévia
  em tamanho real sobe acima da folha; e o Esc fecha só ela (a camada de cima), não a folha por baixo também.
*/
test("t474: a prévia em tamanho real fica por cima da folha do 'Ver prévia' e o Esc fecha só ela", () => {
  const z = (src: string, re: RegExp) => Number(src.match(re)?.[1]);
  const folha = fonteSemComentarios(readFileSync(new URL("../../components/ui/bottom-sheet.tsx", import.meta.url), "utf8"));
  const real = fonteSemComentarios(readFileSync(new URL("../../app/(dashboard)/dashboard/imoveis/novo/previa-tamanho-real.tsx", import.meta.url), "utf8"));
  const zFolha = z(folha, /"fixed inset-0 z-\[(\d+)\] flex items-end justify-center"/);
  const zReal = z(real, /className="fixed inset-0 z-\[(\d+)\] overflow-y-auto bg-white" data-testid="previa-tamanho-real"/);
  assert.ok(Number.isFinite(zFolha) && Number.isFinite(zReal), "as duas camadas têm z explícito");
  assert.ok(zReal > zFolha, `a prévia em tamanho real (z ${zReal}) por cima da folha (z ${zFolha})`);
  // O Esc: ouvido na captura, para antes de chegar ao da folha (que ouve no borbulhar).
  assert.match(real, /if \(e\.key !== "Escape"\) return;\s*e\.stopPropagation\(\);\s*setAberto\(false\);/);
  assert.match(real, /document\.addEventListener\("keydown", fechar, true\);/);
  assert.match(real, /document\.removeEventListener\("keydown", fechar, true\);/);
  assert.match(folha, /document\.addEventListener\("keydown", onKey\);/);
});
