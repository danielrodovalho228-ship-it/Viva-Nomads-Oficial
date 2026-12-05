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
import { FRASE_ENDERECO_EXATO, LARGURA_PROGRESSO, NOMES_ETAPAS, passoDoTopo, textoGuardado, tituloPassoTopo } from "./moldura.ts";
import { TELAS_ASSISTENTE } from "../anuncio/assistente-telas.ts";
import { AJUDA } from "../prototipos/cadastro/textos.ts";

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
  assert.equal(AJUDA[3], FRASE_ENDERECO_EXATO);
  assert.equal(TELAS_ASSISTENTE[2].subtitulo, FRASE_ENDERECO_EXATO);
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
  assert.match(s, /\{passoDoTopo\(p\.n, p\.passos\.length, atual\.nome\)\}/);
  assert.match(s, /data-falta=\{falta \? "1" : undefined\}/);
  assert.match(s, /"aria-current": ehAtual \? \("step" as const\) : undefined/);
  assert.match(s, /border-amber-300 bg-amber-50 text-amber-900/);
  assert.match(s, /border-forest bg-forest text-white/);
  assert.match(s, /<CircleAlert\b/);
  assert.match(s, /<Check\b/);
  assert.match(s, /mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3 sm:px-8/, "a régua das capturas aprovadas");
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
  assert.match(s, /aria-hidden className="h-32"/, "o espaçador reserva o lugar do rodapé");
  assert.doesNotMatch(s, /style=\{/);
});

test("assistente real: a barra do topo na largura da tela, as colunas na régua das capturas, a prévia fixa e o 'Ver prévia'", () => {
  const s = ler(NOVO);
  assert.match(s, /data-testid="v2-topo-faixa" className="-mx-4 -mt-6 sm:-mx-8"/, "a faixa da barra encosta nas bordas da moldura");
  assert.match(s, /className=\{cn\("mx-auto max-w-\[68rem\] py-8", step !== ETAPA\.revisao && "lg:grid lg:grid-cols-\[minmax\(0,1fr\)_22rem\] lg:gap-12"\)\}/, "a régua do protótipo (max-w-6xl menos as margens)");
  assert.match(s, /<aside className="hidden lg:block"[^>]*data-testid="novo-resumo"/);
  assert.match(s, /<div className="sticky top-24">/, "a prévia fica presa abaixo do topo fixo (64 px) e da folga");
  assert.match(s, /<div className="mt-6 lg:hidden" data-testid="previa-ver-passo">\s*<VerPrevia>/);
  assert.match(s, /\{faltaAqui\.length > 0 && step !== ETAPA\.revisao && <ParaPublicarFalta itens=\{faltaAqui\} \/>\}/, "W-2 perto do Continuar; a revisão tem a sua lista");
  assert.match(s, /guardado=\{textoDoSalvamento\}/);
});
