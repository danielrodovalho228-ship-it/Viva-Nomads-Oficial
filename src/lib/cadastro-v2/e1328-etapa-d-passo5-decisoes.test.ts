/*
  E1328 (Cadastro v2, etapa D, Passo 5) — as decisões do coordenador sobre as dúvidas do #4425 (o delta dos fugitivos):
  1a. W-3 na foto: "Pela sua foto, parece que o imóvel tem isto. Confirme o que estiver certo." — o que a leitura das
      fotos sugere aparece POR MARCAR; só o toque do proprietário marca (o mutante que marca sozinho morre aqui).
  2.  A ficha (E660, obrigatória para publicar) sai do grupo fechado: 5.2, aberta, ao lado do padrão mínimo, e entra na
      lista do que falta. Nenhum item obrigatório para publicar fica dentro de um grupo fechado (W-1).
  3.  "Pronto para trabalhar de casa" saiu: os itens são a categoria "Trabalho" dos extras. Trava reformulada pelo
      coordenador: (a) nenhum dado gravado se perde; (b) a etiqueta de ninguém muda (igual à main, anúncios semeados).
  4.  A internet do Passo 5 é o número declarado (5.2), que resolve o item "internet" da prontidão; a medição é prova
      opcional e o anúncio mostra o número medido quando há medição.
  Roda: node --test src/lib/cadastro-v2/e1328-etapa-d-passo5-decisoes.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { fichaVazia } from "../ficha-dentro/ficha-dentro.ts";
import { parteDaFichaRecusada, porMarcar } from "./comodidades.ts";
import { prontidaoAnuncio, ROTULO_FALTA_INTERNET, type FatosAnuncio } from "../anuncio/prontidao.ts";
import { fatosDoRascunho } from "../anuncio/fatos-do-rascunho.ts";
import { ETAPA } from "../anuncio/etapas-ids.ts";
import { COMODIDADES } from "../prototipos/cadastro/textos.ts";
import { pendenciasDoEnsaio, rascunhoDoEstado } from "../prototipos/cadastro/fixtures.ts";
import { AMENITY_GROUPS } from "../amenities.ts";
import { ESSENCIAIS_TRABALHO, OPCIONAIS_TRABALHO } from "../anuncio/sugestoes-cadastro.ts";
import { tagHomeOffice, type QualityState } from "../qualification.ts";
import { textoInternet } from "../internet-medida.ts";

const RAIZ = new URL("../../../", import.meta.url).pathname;
const ler = (f: string) => fonteSemComentarios(readFileSync(RAIZ + f, "utf8"));
const NOVO = "src/app/(dashboard)/dashboard/imoveis/novo/page.tsx";
const VISTAS = "src/components/cadastro-v2/etapa-comodidades.tsx";

/** O corpo de uma função da página (do cabeçalho até a chave que a fecha, pela contagem das chaves). */
function corpo(s: string, cabecalho: string): string {
  const i = s.indexOf(cabecalho);
  assert.ok(i >= 0, `achar ${cabecalho}`);
  let n = 0;
  for (let j = s.indexOf("{", i); j < s.length; j++) {
    if (s[j] === "{") n++;
    else if (s[j] === "}" && --n === 0) return s.slice(i, j + 1);
  }
  throw new Error(`sem fim: ${cabecalho}`);
}

/** Cada bloco <GruposFechados …/> de um arquivo, com o conteúdo inteiro dos grupos. */
function blocosFechados(s: string): string[] {
  const out: string[] = [];
  for (let i = s.indexOf("<GruposFechados"); i >= 0; i = s.indexOf("<GruposFechados", i + 1)) {
    const fim = s.indexOf("]}\n", i);
    assert.ok(fim > i, "fim do bloco dos grupos");
    out.push(s.slice(i, fim));
  }
  return out;
}

const BASE: FatosAnuncio = {
  enderecoOk: true, detalhesOk: true, periodoOk: true, fotos: 8, titulo: "Apto", preco: 2900, garantiaOk: true, sublocacaoOk: true,
  privacidadeOk: true, documento: "approved", descricao: "x".repeat(60), selo: false, video: false,
};

// ── 1a. W-3: nada fica marcado por causa da foto ───────────────────────────────────────────────────────────────────────
test("1a: o texto da foto é o do coordenador, numa fonte só", () => {
  assert.equal(COMODIDADES.sugeridasFoto, "Pela sua foto, parece que o imóvel tem isto. Confirme o que estiver certo.");
  const sug = ler("src/components/niveis/sugestoes-fotos.tsx");
  assert.match(sug, /\{COMODIDADES\.sugeridasFoto\}/, "o bloco da detecção usa o mesmo texto");
  assert.doesNotMatch(sug, /Encontramos isto numa foto sua/);
});

test("1a: porMarcar — só o que vale para o tipo e ainda não está marcado, sem repetir", () => {
  const marcadas: Record<string, boolean> = { wifi: true };
  const vale = (k: string) => k !== "elevador";
  assert.deepEqual(porMarcar(["wifi", "maquina_lavar", "elevador", "maquina_lavar"], (k) => !!marcadas[k], vale), ["maquina_lavar"]);
  assert.deepEqual(porMarcar([], () => false, () => true), []);
});

test("1a (mutante que marca sozinho): a leitura das fotos NÃO marca comodidade nem o mobiliado — só sugere", () => {
  const s = ler(NOVO);
  const aplicar = corpo(s, "function aplicarSugestao(");
  assert.doesNotMatch(aplicar, /setAmenityKeys/, "a leitura das fotos não marca comodidade");
  assert.doesNotMatch(aplicar, /setFurnished/, "a leitura das fotos não marca o mobiliado");
  assert.doesNotMatch(aplicar, /marcados\.push\("mobiliado"\)/);
  assert.match(aplicar, /setComodidadesSugeridas\(\(s\) =>\s*porMarcar\(\[\.\.\.s, \.\.\.daFoto\], marcado, \(k\) => comodidadeValeParaTipo\(k, tipoEfetivo\)\)\)/);
  assert.match(aplicar, /const daFoto = \[\.\.\.\(d\.comodidades \?\? \[\]\), \.\.\.\(d\.mobiliado === true \? \["mobiliado"\] : \[\]\)\];/);
});

test("1a: as sugestões da foto aparecem por marcar (Passo 2, grupo 'O que achamos nas fotos'); o toque marca (é edição); 'Não é isso' tira da lista", () => {
  const s = ler(NOVO);
  // MUDANÇA DECLARADA (E1328, etapa D — Passo 2): as sugestões das fotos moram no Passo 2; a lista da leitura vai com elas.
  const passo = s.slice(s.indexOf("{step === ETAPA.fotos && ("), s.indexOf("{step === ETAPA.detalhes && ("));
  const p5 = s.slice(s.indexOf("{step === ETAPA.comodidades && ("), s.indexOf("{step === ETAPA.regras && ("));
  assert.doesNotMatch(p5, /<SugeridasDaFotoVista|<SugestoesDasFotos/, "nada das fotos no Passo 5");
  assert.match(passo, /<SugeridasDaFotoVista\s+itens=\{sugeridasPorMarcar\.map\(\(k\) => \(\{ chave: k, rotulo: AMENITY_LABEL\[k\] \?\? k \}\)\)\}/);
  assert.match(passo, /aoMarcar=\{\(k\) => \{\s*editouRef\.current = true;\s*if \(k === "mobiliado"\) setFurnished\(true\);\s*else setAmenityKeys\(\(a\) => \(\{ \.\.\.a, \[k\]: true \}\)\);/);
  assert.match(passo, /aoDescartar=\{\(k\) => \{\s*editouRef\.current = true;\s*setComodidadesSugeridas\(\(l\) => l\.filter\(\(x\) => x !== k\)\);/);
  assert.match(s, /const sugeridasPorMarcar = porMarcar\(comodidadesSugeridas, marcado, \(k\) => comodidadeValeParaTipo\(k, propertyType\)\);/);
  assert.match(s, /const marcado = \(k: string\) => \(k === "mobiliado" \? furnished : !!amenityKeys\[k\]\);/);
  // Uma frase só por cima das duas listas: com a lista da leitura à vista, o bloco da detecção não repete o título.
  assert.match(passo, /<SugestoesDasFotos[\s\S]{0,120}semTitulo=\{sugeridasPorMarcar\.length > 0\}/);
});

// ── 2. A ficha obrigatória: 5.2, aberta, e na lista do que falta ─────────────────────────────────────────────────────
test("2 (W-1): nenhum item obrigatório para publicar fica dentro de um grupo fechado — no assistente e no protótipo", () => {
  const obrigatorios = /FichaDentroCampos|PadraoMinimoVista|ObrigatoriosVista|QuartosECamasVista|PrivacidadeCampos|internetMbps|aoMbps/;
  for (const f of [NOVO, VISTAS, "src/app/(dashboard)/dashboard/imoveis/novo/etapa-fotos.tsx"]) {
    for (const b of blocosFechados(ler(f))) assert.doesNotMatch(b, obrigatorios, `${f}: obrigatório num grupo fechado`);
  }
  assert.ok(blocosFechados(ler(NOVO)).length >= 1 && blocosFechados(ler(VISTAS)).length >= 1, "os blocos foram achados (a trava não é vazia)");
  assert.doesNotMatch(ler(NOVO), /id: "dentro"/, "o grupo da ficha saiu");
});

test("2: a ficha mora na vista da 5.2 (a mesma peça no assistente e no protótipo), aberta", () => {
  const v = ler(VISTAS);
  const obrig = v.slice(v.indexOf("export function ObrigatoriosVista("), v.indexOf("export function GruposFechados("));
  assert.match(obrig, /<div className="rounded-lg border border-line bg-white p-4" data-testid="v2-ficha">\s*<FichaDentroCampos ficha=\{p\.ficha\} onChange=\{p\.aoFicha\} mostrarFaltas=\{p\.mostrarFaltasFicha \?\? false\} semCamas \/>/);
  const s = ler(NOVO);
  assert.match(s, /<ObrigatoriosVista\s+mbps=\{internetMbps\}[\s\S]{0,800}ficha=\{fichaDentro\}\s+aoFicha=\{\(f\) => \{\s*editouRef\.current = true;\s*setFichaDentro\(f\);\s*\}\}\s+mostrarFaltasFicha=\{mostrarFaltasFicha\}/);
  assert.match(v, /<ObrigatoriosVista mbps=\{mbps\} aoMbps=\{setMbps\} semInternet=\{false\} privacidade=\{privacidade\} aoPrivacidade=\{setPrivacidade\} ficha=\{ficha\} aoFicha=\{setFicha\} \/>/);
});

test("2: a prontidão tem o item da ficha (O que tem dentro), no Passo 5, enquanto faltar alguma resposta", () => {
  const sem = prontidaoAnuncio({ ...BASE, fichaFaltam: 3 });
  const item = sem.obrigatorios.find((i) => i.key === "ficha");
  assert.deepEqual(item, { key: "ficha", label: "O que tem dentro", ok: false, etapa: ETAPA.comodidades, detalhe: "faltam 3 itens" });
  assert.equal(prontidaoAnuncio({ ...BASE, fichaFaltam: 1 }).obrigatorios.find((i) => i.key === "ficha")?.detalhe, "falta 1 item");
  assert.equal(prontidaoAnuncio({ ...BASE, fichaFaltam: 0 }).obrigatorios.find((i) => i.key === "ficha"), undefined);
  assert.equal(prontidaoAnuncio(BASE).obrigatorios.find((i) => i.key === "ficha"), undefined, "ausente = não se aplica");
  assert.equal(sem.podePublicar, false);
});

test("2: o rascunho é a fonte (E556) — a ficha do draft_data decide; anúncio publicado e rascunho antigo sem ficha, não", () => {
  const f = fichaVazia(2);
  assert.equal(fatosDoRascunho({ fichaDentro: f }, BASE).fichaFaltam, 6, "2 quartos sem cama nem ar (4), roupa de cama e banho, cozinha");
  const completa = { ...f, enxoval: true, cozinhaEquipada: false, quartos: f.quartos.map((q) => ({ ...q, camas: [{ tipo: "casal" as const, qtd: 1 }], arCondicionado: false })) };
  assert.equal(fatosDoRascunho({ fichaDentro: completa }, BASE).fichaFaltam, 0);
  assert.equal(fatosDoRascunho({ fichaDentro: f }, BASE, { publicado: true }).fichaFaltam, undefined);
  assert.equal(fatosDoRascunho({ title: "x" }, BASE).fichaFaltam, undefined);
  // O assistente passa a ficha do rascunho à mesma função.
  assert.match(ler(NOVO), /videoUrl, videoArquivo, internetMbps, photos, manualProximities, fichaDentro,/);
});

test("2: o 'Resolver' da ficha abre a parte do que falta — camas (5.1) ou o resto (5.2, aberto); nunca a 5.3", () => {
  const f = fichaVazia(1);
  assert.equal(parteDaFichaRecusada(f), 1);
  f.quartos[0].camas = [{ tipo: "casal", qtd: 1 }];
  assert.equal(parteDaFichaRecusada(f), 2);
  assert.match(ler(NOVO), /item\.key === "ficha" \? parteDaFichaRecusada\(fichaDentro\) : parteDoItem\(item\.key\)/);
});

test("2: o protótipo lista a ficha no 'Para publicar, falta:' enquanto não está respondida", () => {
  // MUDANÇA DECLARADA (E1328, decisão do coordenador de 06/12): a lista do protótipo é a da função única, com a frase
  // da prontidão real (o rótulo da ficha e quantas respostas faltam).
  const ficha = (e: "vazio" | "meio" | "pendencias") => (pendenciasDoEnsaio(rascunhoDoEstado(e))[5] ?? []).filter((t) => t.startsWith("O que tem dentro"));
  assert.deepEqual(ficha("vazio"), ["O que tem dentro (falta 1 item)"]);
  assert.deepEqual(ficha("meio"), ["O que tem dentro (faltam 2 itens)"]);
  assert.deepEqual(ficha("pendencias"), []);
});

// ── 3. A etiqueta "Para trabalhar de casa" (trava reformulada pelo coordenador) ──────────────────────────────────────
// Não se prova que itens marcados dão a etiqueta (ela nasce da qualificação; passaria por coincidência). Prova-se:
//  (a) nenhum dado gravado se perde — os itens de trabalho de um anúncio antigo aparecem marcados nos extras "Trabalho"
//      (a renderização está em e1328-passo5.render.test.ts; aqui, os caminhos que levam os itens gravados até lá);
//  (b) a mudança não altera a etiqueta de ninguém — o resultado de tagHomeOffice é igual ao da main, num conjunto de
//      anúncios semeados com e sem qualificação e com e sem itens.
test("3a: os itens de trabalho são a categoria 'Trabalho' dos extras (as mesmas chaves, nada some)", () => {
  const trabalho = AMENITY_GROUPS.find((g) => g.category === "trabalho");
  assert.equal(trabalho?.label, "Trabalho");
  const chaves = new Set(trabalho!.items.map((i) => i.key));
  for (const e of [...ESSENCIAIS_TRABALHO, ...OPCIONAIS_TRABALHO]) assert.ok(chaves.has(e.chave), e.chave);
});

test("3a: o que está gravado chega marcado aos extras — rascunho, anúncio publicado e o que se grava de volta", () => {
  const s = ler(NOVO);
  // Rascunho: as comodidades gravadas voltam como estão.
  assert.match(s, /if \(d\.amenityKeys && typeof d\.amenityKeys === "object"\) setAmenityKeys\(d\.amenityKeys as Record<string, boolean>\);/);
  // Anúncio publicado: os rótulos gravados voltam a chaves.
  assert.match(s, /setAmenityKeys\(Object\.fromEntries\(amenityKeysFromLabels\(p\.amenities \|\| \[\]\)\.map\(\(k\) => \[k, true\]\)\)\);/);
  // A 5.3 mostra marcado tudo o que está em amenityKeys, nos grupos do tipo.
  assert.match(s, /<ExtrasVista\s+grupos=\{comodidadesDoTipo\(propertyType\)\}\s+escolhidos=\{new Set\(Object\.keys\(amenityKeys\)\.filter\(\(k\) => amenityKeys\[k\]\)\)\}/);
  // E grava-se de volta como antes.
  assert.match(s, /amenityKeys: Object\.keys\(amenityKeys\)\.filter\(\(k\) => amenityKeys\[k\]\),/);
});

/** O resultado da main (origin/main efc84c1), corrido com o tagHomeOffice dela sobre as mesmas sementes. */
const ETIQUETA_NA_MAIN: Record<string, boolean> = {
  "sem|nenhum": false, "sem|essenciais": false, "sem|todos": false,
  "incompleta|nenhum": false, "incompleta|essenciais": false, "incompleta|todos": false,
  "internet_fraca|nenhum": false, "internet_fraca|essenciais": false, "internet_fraca|todos": false,
  "completa|nenhum": true, "completa|essenciais": true, "completa|todos": true,
};
const Q0 = { hasHomeOffice: false, hasDesk: false, hasChair: false, internetTier: "basica" };
const QUALIFICACOES: Record<string, QualityState | null> = {
  sem: null,
  incompleta: { ...Q0, hasHomeOffice: true, hasDesk: true, internetTier: "trabalho_remoto" } as unknown as QualityState,
  internet_fraca: { ...Q0, hasHomeOffice: true, hasDesk: true, hasChair: true } as unknown as QualityState,
  completa: { ...Q0, hasHomeOffice: true, hasDesk: true, hasChair: true, internetTier: "trabalho_remoto" } as unknown as QualityState,
};
const ITENS: Record<string, string[]> = {
  nenhum: [],
  essenciais: ESSENCIAIS_TRABALHO.map((e) => e.chave),
  todos: [...ESSENCIAIS_TRABALHO, ...OPCIONAIS_TRABALHO].map((e) => e.chave),
};

test("3b: a etiqueta de cada anúncio semeado é a mesma da main — com e sem qualificação, com e sem itens", () => {
  for (const [nq, quality] of Object.entries(QUALIFICACOES)) {
    for (const [ni, itens] of Object.entries(ITENS)) {
      const amenityKeys = Object.fromEntries(itens.map((k) => [k, true]));
      // Qualificação → sessionStorage (qualificar-client: tHome = tagHomeOffice(quality)).
      const guardado = quality ? JSON.stringify({ tHome: tagHomeOffice(quality) }) : null;
      // Publicar (novo/page.tsx): o q nasce sem etiqueta e lê só a qualificação guardada; as comodidades vão à parte.
      let q = { score: 0, tHome: false, tWork: false, tCondo: false };
      if (guardado) q = { ...q, ...JSON.parse(guardado) };
      const payload = { tagHomeOffice: q.tHome, amenityKeys: Object.keys(amenityKeys).filter((k) => amenityKeys[k]) };
      // Servidor (saveQualification): tag_home_office = tagHomeOffice(quality).
      const servidor = quality ? tagHomeOffice(quality) : false;
      const chave = `${nq}|${ni}`;
      assert.equal(payload.tagHomeOffice, ETIQUETA_NA_MAIN[chave], `publicar: ${chave}`);
      assert.equal(servidor, ETIQUETA_NA_MAIN[chave], `qualificação: ${chave}`);
      assert.equal(payload.amenityKeys.length, itens.length, `os itens seguem gravados: ${chave}`);
    }
  }
});

test("3b: o caminho da etiqueta é o mesmo da simulação acima — nasce da qualificação e não lê as comodidades", () => {
  const s = ler(NOVO);
  assert.match(s, /let q = \{ score: 0, tHome: false, tWork: false, tCondo: false \};\s*try \{\s*const raw = sessionStorage\.getItem\("vivanomads-qualification"\);\s*if \(raw\) q = \{ \.\.\.q, \.\.\.JSON\.parse\(raw\) \};/);
  assert.match(s, /tagHomeOffice: q\.tHome,/);
  assert.match(s, /tagHomeOffice: qual\.tHome,/);
  assert.doesNotMatch(s, /tHome:[^,\n]*amenit/i, "a etiqueta não lê as comodidades");
  const cli = ler("src/app/(dashboard)/qualificar/qualificar-client.tsx");
  assert.match(cli, /const tHome = tagHomeOffice\(quality\);/);
  assert.match(cli, /"vivanomads-qualification",\s*JSON\.stringify\(\{ eligible, score, baseBadge, tHome, tWork, tCondo \}\)/);
  assert.match(ler("src/lib/data/actions.ts"), /tag_home_office: tagHomeOffice\(quality\),/);
  assert.match(ler("src/lib/qualification.ts"), /return q\.hasHomeOffice && q\.hasDesk && q\.hasChair && internetWorksForRemote\(q\.internetTier\);/);
});

// E4 e E6 (re-mordida da Pista 3 na e009c66): os regexes acima procuram a etiqueta escrita como propriedade; uma
// atribuição nova (tirar a etiqueta dos itens, no cliente ao publicar ou no servidor ao criar o anúncio) passava.
// Cura: LISTA FECHADA de linhas. Cada linha que nomeia a etiqueta, nos caminhos do cadastro e no servidor, é uma
// destas, literal; uma linha a mais, a menos ou mudada falha.
/** As linhas (sem comentários, aparadas) que nomeiam a etiqueta num conjunto de pastas, como "ficheiro: linha". */
function linhasDaEtiqueta(pastas: string[], padrao: RegExp): string[] {
  const out: string[] = [];
  for (const pasta of pastas) {
    for (const rel of readdirSync(RAIZ + pasta, { recursive: true }) as string[]) {
      const f = `${pasta}/${rel}`;
      if (!/\.tsx?$/.test(f) || /\.test\.|render-harness/.test(f)) continue;
      for (const l of ler(f).split("\n")) if (padrao.test(l)) out.push(`${f}: ${l.trim()}`);
    }
  }
  return out.sort();
}

test("E4: no cliente, ao publicar, a etiqueta só tem as duas escritas que vêm da qualificação (lista fechada)", () => {
  const linhas = linhasDaEtiqueta(
    ["src/app/(dashboard)/dashboard/imoveis", "src/app/(dashboard)/qualificar", "src/components/cadastro-v2", "src/lib/cadastro-v2"],
    /tagHomeOffice|tHome/,
  );
  const N = "src/app/(dashboard)/dashboard/imoveis/novo";
  const Q = "src/app/(dashboard)/qualificar/qualificar-client.tsx";
  assert.deepEqual(
    linhas,
    [
      // As DUAS escritas ao publicar (rascunho e envio), ambas lidas da qualificação.
      `${N}/page.tsx: tagHomeOffice: qual.tHome,`,
      `${N}/page.tsx: tagHomeOffice: q.tHome,`,
      // De onde vêm: o estado e o sessionStorage da qualificação.
      `${N}/page.tsx: const [qual, setQual] = useState({ baseBadge: false, tHome: false, tWork: false });`,
      `${N}/page.tsx: let q = { score: 0, tHome: false, tWork: false, tCondo: false };`,
      `${N}/page.tsx: setQual({ baseBadge: !!q.baseBadge, tHome: !!q.tHome, tWork: !!q.tWork });`,
      `${N}/page.tsx: setQual({ baseBadge: !!q.baseBadge, tHome: !!q.tHome, tWork: !!q.tWork });`,
      `${N}/page.tsx: qualTHome: qual.tHome,`,
      `${N}/painel-qualificacao.tsx: onSalva: (r: { elegivel: boolean; selo: boolean; tHome: boolean; tWork: boolean }) => void;`,
      // A edição do publicado devolve a etiqueta que já está gravada.
      "src/app/(dashboard)/dashboard/imoveis/[id]/editar/editar-client.tsx: tagHomeOffice: property.tagHomeOffice,",
      // A qualificação, a única que calcula a etiqueta.
      `${Q}: tagHomeOffice,`,
      `${Q}: onSalva?: (r: { elegivel: boolean; selo: boolean; tHome: boolean; tWork: boolean }) => void;`,
      `${Q}: const tHome = tagHomeOffice(quality);`,
      `${Q}: JSON.stringify({ eligible, score, baseBadge, tHome, tWork, tCondo })`,
      `${Q}: onSalva?.({ elegivel: eligible, selo: baseBadge, tHome, tWork });`,
      `${Q}: earned={tHome}`,
    ].sort(),
  );
});

// E4f e E4f2 (quarta volta da Pista 3, ORDEM-DUET-2043): um ajudante numa pasta de componentes do anúncio — fora das
// pastas varridas — ligava a etiqueta a partir dos itens com mesa, e o gravar do anúncio novo espalhava o resultado
// (E4f2: o mesmo com o nome da coluna montado aos pedaços). Cura: a varredura olha TODO o código da aplicação (src/),
// sem distinguir maiúsculas; a lista esperada não muda. E os espalhamentos no gravar e no atualizar são lista fechada
// (teste "E4f" abaixo), que apanha o ajudante mesmo quando o nome da coluna não aparece inteiro.
test("E6: no servidor, as linhas que gravam a etiqueta são exatamente as três de hoje (lista fechada)", () => {
  const linhas = linhasDaEtiqueta(["src"], /tag_home_office/i);
  assert.deepEqual(
    linhas,
    [
      // As TRÊS escritas: a qualificação (saveQualification), criar o anúncio ao publicar e atualizá-lo.
      "src/lib/data/actions.ts: tag_home_office: tagHomeOffice(quality),",
      "src/lib/data/actions.ts: tag_home_office: input.tagHomeOffice ?? false,",
      "src/lib/data/actions.ts: tag_home_office: input.tagHomeOffice ?? false,",
      // Só leituras daqui para baixo.
      'src/lib/data/properties.ts: "ready_to_live_score, tag_home_office, tag_work_located, tag_condo_approved, " +',
      "src/lib/data/properties.ts: tag_home_office: boolean | null;",
      "src/lib/data/properties.ts: tagHomeOffice: row.tag_home_office ?? false,",
      'src/lib/data/ranking.ts: admin.from("properties").select("id, tag_home_office").in("id", ids),',
      "src/lib/data/ranking.ts: for (const t of (tags ?? []) as { id: string; tag_home_office: boolean | null }[]) {",
      'src/lib/data/ranking.ts: homeOffice: t.tag_home_office ? (dono && boaParaVideochamada(rodada(dono)) ? "medido" : "informado") : null,',
    ].sort(),
  );
  // E o que o servidor grava ao criar e ao atualizar é o que o cliente mandou (input.tagHomeOffice), sem mais nada:
  // as linhas de input.tagHomeOffice em actions.ts são as duas escritas e o campo do tipo.
  assert.deepEqual(
    ler("src/lib/data/actions.ts").split("\n").filter((l) => /tagHomeOffice/.test(l)).map((l) => l.trim()),
    ["tagHomeOffice,", "tag_home_office: tagHomeOffice(quality),", "tagHomeOffice?: boolean;", "tag_home_office: input.tagHomeOffice ?? false,", "tag_home_office: input.tagHomeOffice ?? false,"],
  );
});

// E6c (terceira volta da Pista 3, ORDEM-DUET-2040): uma migração nova com um gatilho no banco ligava a etiqueta (quando
// há comodidade de mesa), seguindo as regras da casa — e a trava acima só olha o código da aplicação. Cura: LISTA
// FECHADA das linhas das migrações que tocam na etiqueta (hoje 25), e das do caminho de produção (aplicar-NNNN.sql,
// hoje 12): uma linha a mais, a menos ou mudada falha.
/** As linhas (aparadas) que nomeiam a coluna da etiqueta nos .sql de uma pasta, como "ficheiro: linha". */
function linhasSqlDaEtiqueta(pasta: string, nome: RegExp): string[] {
  const out: string[] = [];
  // E6e (quarta volta, ORDEM-DUET-2043): o banco não distingue maiúsculas (NEW.TAG_HOME_OFFICE é a mesma coluna), por isso
  // a varredura também não distingue — nem no nome da coluna, nem no nome dos ficheiros.
  for (const rel of (readdirSync(RAIZ + pasta) as string[]).filter((f) => nome.test(f))) {
    for (const l of readFileSync(`${RAIZ}${pasta}/${rel}`, "utf8").split("\n")) if (/tag_home_office/i.test(l)) out.push(`${pasta}/${rel}: ${l.trim()}`);
  }
  return out.sort();
}

// ASSERÇÃO ALTERADA (E1415, 11/12): +1 linha — a 0388 refaz compatibilidade_pedidos a partir da 0285 e repete a mesma
// LEITURA da etiqueta (a necessidade "home office" do pedido); nenhum gatilho, nenhuma escrita na coluna.
test("E6c: as migrações que tocam na etiqueta são exatamente as de hoje (lista fechada, 26 linhas)", () => {
  const mig = linhasSqlDaEtiqueta("supabase/migrations", /\.sql$/i);
  assert.equal(mig.length, 26);
  assert.deepEqual(mig, [
    "supabase/migrations/0007_round7_badges_operator.sql: add column tag_home_office boolean not null default false,",
    "supabase/migrations/0007_round7_badges_operator.sql: add column tag_home_office boolean not null default false,   -- \"Para trabalhar de casa\"",
    "supabase/migrations/0053_p0_seguranca_revokes.sql: ready_to_live_score, tag_home_office, tag_work_located, tag_condo_approved,",
    "supabase/migrations/0056_p1_integridade_limites.sql: new.tag_home_office     := coalesce(q.tag_home_office, false);",
    "supabase/migrations/0056_p1_integridade_limites.sql: qc.tag_home_office, qc.tag_work_located, qc.tag_condo_approved",
    "supabase/migrations/0060_qualificacao_por_imovel.sql: new.tag_home_office     := coalesce(q.tag_home_office, false);",
    "supabase/migrations/0060_qualificacao_por_imovel.sql: qc.tag_home_office, qc.tag_work_located, qc.tag_condo_approved",
    "supabase/migrations/0063_dinheiro_regras.sql: new.tag_home_office     := coalesce(q.tag_home_office, false);",
    "supabase/migrations/0063_dinheiro_regras.sql: new.tag_home_office     := false;",
    "supabase/migrations/0063_dinheiro_regras.sql: new.tag_home_office     := old.tag_home_office;",
    "supabase/migrations/0063_dinheiro_regras.sql: qc.tag_home_office, qc.tag_work_located, qc.tag_condo_approved",
    "supabase/migrations/0064_pedido_compatibilidade.sql: then case when coalesce(f.tag_home_office, false) then 20 else 0 end",
    "supabase/migrations/0065_correcoes_revisao.sql: then case when coalesce(f.tag_home_office, false) then 20 else 0 end",
    "supabase/migrations/0120_portao_publicacao.sql: new.tag_home_office     := coalesce(q.tag_home_office, false);",
    "supabase/migrations/0120_portao_publicacao.sql: new.tag_home_office     := false;",
    "supabase/migrations/0120_portao_publicacao.sql: new.tag_home_office     := old.tag_home_office;",
    "supabase/migrations/0120_portao_publicacao.sql: qc.tag_home_office, qc.tag_work_located, qc.tag_condo_approved",
    "supabase/migrations/0184_pedido_moradia_completo.sql: (coalesce(pr.tag_home_office, false)",
    "supabase/migrations/0202_local_de_trabalho.sql: (coalesce(pr.tag_home_office, false)",
    "supabase/migrations/0208_pedido_internet.sql: (coalesce(pr.tag_home_office, false)",
    "supabase/migrations/0285_documento_vigente.sql: (coalesce(pr.tag_home_office, false)",
    "supabase/migrations/0285_documento_vigente.sql: new.tag_home_office     := coalesce(q.tag_home_office, false);",
    "supabase/migrations/0285_documento_vigente.sql: new.tag_home_office     := false;",
    "supabase/migrations/0285_documento_vigente.sql: new.tag_home_office     := old.tag_home_office;",
    "supabase/migrations/0285_documento_vigente.sql: qc.tag_home_office, qc.tag_work_located, qc.tag_condo_approved",
    "supabase/migrations/0388_avisos_do_pedido_e1415.sql: (coalesce(pr.tag_home_office, false)",
  ].sort());
});

// ASSERÇÃO ALTERADA (E1415, 11/12): +1 linha — o aplicar-0388, a mesma leitura da 0388 (sem gatilho, sem escrita).
test("E6c: o caminho de produção (aplicar-NNNN.sql) também só tem as linhas de hoje (lista fechada, 13 linhas)", () => {
  const apl = linhasSqlDaEtiqueta("supabase/producao", /^aplicar-.*\.sql$/i);
  assert.equal(apl.length, 13);
  assert.deepEqual(apl, [
    "supabase/producao/aplicar-0120.sql: new.tag_home_office     := coalesce(q.tag_home_office, false);",
    "supabase/producao/aplicar-0120.sql: new.tag_home_office     := false;",
    "supabase/producao/aplicar-0120.sql: new.tag_home_office     := old.tag_home_office;",
    "supabase/producao/aplicar-0120.sql: qc.tag_home_office, qc.tag_work_located, qc.tag_condo_approved",
    "supabase/producao/aplicar-0184.sql: (coalesce(pr.tag_home_office, false)",
    "supabase/producao/aplicar-0202.sql: (coalesce(pr.tag_home_office, false)",
    "supabase/producao/aplicar-0208.sql: (coalesce(pr.tag_home_office, false)",
    "supabase/producao/aplicar-0285.sql: (coalesce(pr.tag_home_office, false)",
    "supabase/producao/aplicar-0285.sql: new.tag_home_office     := coalesce(q.tag_home_office, false);",
    "supabase/producao/aplicar-0285.sql: new.tag_home_office     := false;",
    "supabase/producao/aplicar-0285.sql: new.tag_home_office     := old.tag_home_office;",
    "supabase/producao/aplicar-0285.sql: qc.tag_home_office, qc.tag_work_located, qc.tag_condo_approved",
    "supabase/producao/aplicar-0388.sql: (coalesce(pr.tag_home_office, false)",
  ].sort());
});

// E4d (terceira volta da Pista 3, ORDEM-DUET-2040): um ajudante novo numa pasta que a lista do E4 não varre ligava a
// etiqueta a partir dos itens, e o publicar chamava-o numa linha sem os nomes da etiqueta (um espalhamento no payload,
// por exemplo). Cura: NO PUBLICAR, a qualificação só tem as duas escritas que já existem — lista fechada das linhas do
// publish() que tocam no payload, na qualificação (q) ou no envio; dos espalhamentos do payload; e de quem escreve a
// qualificação guardada no navegador. Os ajudantes espalhados não nomeiam a etiqueta.
test("E4d: no publicar, a qualificação só chega ao payload pelas duas escritas de hoje (lista fechada)", () => {
  const s = ler(NOVO);
  const ini = s.indexOf("  async function publish(");
  const corpo = s.slice(ini, s.indexOf("\n  }\n", ini));
  assert.ok(ini > 0 && corpo.length > 1000, "o publish() achado");
  const linhas = corpo.split("\n").map((l) => l.trim()).filter((l) => /\bpayload\b|\bq\b|sessionStorage|createProperty|updateProperty|\bqual\b/.test(l));
  assert.deepEqual(linhas, [
    "let q = { score: 0, tHome: false, tWork: false, tCondo: false };",
    'const raw = sessionStorage.getItem("vivanomads-qualification");',
    "if (raw) q = { ...q, ...JSON.parse(raw) };",
    "const payload = {",
    "readyToLiveScore: q.score,",
    "tagHomeOffice: q.tHome,",
    "tagWorkLocated: q.tWork,",
    "tagCondoApproved: q.tCondo,",
    "const res = targetId ? await updateProperty(targetId, payload) : await createProperty(payload);",
  ]);
  const literal = corpo.slice(corpo.indexOf("const payload = {"), corpo.indexOf("\n    };", corpo.indexOf("const payload = {")));
  assert.deepEqual(
    literal.split("\n").map((l) => l.trim()).filter((l) => l.startsWith("...")),
    ["...payloadDaChegada(chegada),", "...(conf.mexido ? { confortoConfirmados: conforto, confortoMexido: true } : {}),", "...camposDaIa({ geradoPorIa: descricaoGeradaPorIa, titulo: title, descricao: description, original: textoIaOriginal ?? undefined }),"],
  );
  for (const f of ["src/components/anuncio/chegada-e-pedido-campos.tsx", "src/lib/anuncio/termo-ia.ts", "src/lib/anuncio/regras-casa-form.ts"]) {
    assert.doesNotMatch(ler(f), /tagHomeOffice|tHome|tag_home_office|homeOffice/i, `${f}: o ajudante do payload não toca na etiqueta`);
  }
  // Quem escreve a qualificação guardada: só a página da qualificação (e as duas leituras do assistente).
  const guardada: string[] = [];
  for (const pasta of ["src"]) {
    for (const rel of readdirSync(RAIZ + pasta, { recursive: true }) as string[]) {
      const f = `${pasta}/${rel}`;
      if (!/\.tsx?$/.test(f) || /\.test\.|render-harness/.test(f)) continue;
      for (const l of ler(f).split("\n")) if (/vivanomads-qualification/.test(l)) guardada.push(`${f}: ${l.trim()}`);
    }
  }
  assert.deepEqual(guardada.sort(), [
    'src/app/(dashboard)/dashboard/imoveis/novo/page.tsx: const raw = sessionStorage.getItem("vivanomads-qualification");',
    'src/app/(dashboard)/dashboard/imoveis/novo/page.tsx: const raw = sessionStorage.getItem("vivanomads-qualification");',
    'src/app/(dashboard)/qualificar/qualificar-client.tsx: "vivanomads-qualification",',
  ]);
});

// E4f/E4f2 (quarta volta da Pista 3, ORDEM-DUET-2043): o que o gravar do anúncio novo (createProperty) e o atualizar
// (updateProperty) espalham nas linhas que vão ao banco é lista fechada — um ajudante novo espalhado (que ligasse a
// etiqueta, com o nome da coluna inteiro ou aos pedaços) é uma linha a mais e falha.
test("E4f: os espalhamentos no gravar e no atualizar do anúncio são exatamente os de hoje (lista fechada)", () => {
  const acoes = ler("src/lib/data/actions.ts");
  const espalhamentos = (fn: string) => {
    const i = acoes.indexOf(`export async function ${fn}(`);
    assert.ok(i > 0, `${fn} achada`);
    return acoes.slice(i, acoes.indexOf("\nexport ", i + 10)).split("\n").filter((l) => /\.\.\.(?=[\w(])/.test(l)).map((l) => l.trim());
  };
  const comuns = [
    "...colunaEnderecoExato(input.enderecoExato),",
    "...colunaAirbnb(input.airbnbMonthlyPrice),",
    "...colunasDeOperacao(input.ownershipType, input.subleaseAuthorized),",
  ];
  assert.deepEqual(espalhamentos("createProperty"), [
    ...comuns,
    "...colunaVideoArquivo(input.videoArquivo, user.id),",
    ".update({ regras_casa: regras, ...(fumante !== undefined ? { smoking_allowed: fumante } : {}) })",
  ]);
  assert.deepEqual(espalhamentos("updateProperty"), [
    ...comuns,
    "...(caminhoDoDono(input.subleaseDocUrl, user.id) ? { sublease_doc_url: input.subleaseDocUrl } : {}),",
    '...(input.ownershipType === "managed" && !input.subleaseDocTipo ? {} : { sublease_doc_tipo: tipoDocParaGravar(input.ownershipType, input.subleaseDocTipo) }),',
    "...colunaVideoArquivo(input.videoArquivo, user.id),",
    ".update({ regras_casa: regras, ...(fumante !== undefined ? { smoking_allowed: fumante } : {}) })",
    "const { chacara: _ignorada, pagamento: pagamentoEnviado, ...novos } = normalizarDetalhes(input.detalhesAnuncio) ?? {};",
    ".update({ detalhes_anuncio: normalizarDetalhes({ ...novos, ...(chacaraGravada ? { chacara: chacaraGravada } : {}), ...(pagamento ? { pagamento } : {}) }) })",
    // ASSERÇÃO ALTERADA (Central, fatia 1b, 12/12/2026): o "active" do publicar só para o já publicado (pausado); o
    // anúncio novo vai para a revisão da Central. Não toca na etiqueta.
    '...(anuncioNovo ? {} : { status: "active", draft_data: null }),',
    "...(cepDoRascunho ? { cep_proximidades: cepDoRascunho } : {}),",
    "...colunasDasRespostasDoRascunho({ jaPublicado: jaFoiPublicado(antes), pedido: input, rascunho }),",
  ]);
});

// E4f3 (quinta volta da Pista 3, ORDEM-DUET-2046): o ajudante com o nome da coluna aos pedaços, aplicado numa gravação À
// PARTE no criar do anúncio (`await supabase.from("properties").update(ajudante(...))`), não é espalhamento e passava
// o E4f. Cura: LISTA FECHADA de tudo o que no criar e no atualizar do anúncio toca no banco — cada linha que grava
// (.insert/.update/.upsert/.delete/.rpc) e cada linha que usa ou entrega um cliente do banco (o do dono, `supabase`,
// e o da chave de serviço, `admin`/`adm`/createAdminClient). Uma gravação nova, mesmo sem nomear a coluna, é uma linha
// a mais e falha. (O gatilho do banco já reescreve a etiqueta nas gravações do dono; o alcance real é a chave de serviço.)
/** As linhas (sem comentários, aparadas) de uma função de actions.ts que gravam no banco ou usam um cliente dele. */
function escritasAoBanco(fn: string): string[] {
  const acoes = ler("src/lib/data/actions.ts");
  const i = acoes.indexOf(`export async function ${fn}(`);
  assert.ok(i > 0, `${fn} achada`);
  const corpo = acoes.slice(i, acoes.indexOf("\nexport ", i + 10));
  const toca = /\.(insert|update|upsert|delete|rpc)\s*\(|\b(supabase|adm|admin|createClient|createAdminClient)\b/;
  return corpo.split("\n").map((l) => l.trim()).filter((l) => l && toca.test(l));
}

// ASSERÇÃO ALTERADA (Central, fatia 1b, 12/12/2026): o criar deixa de gravar o estado ("active" ao publicar) — publicar
// envia o anúncio novo para a revisão pela função do banco (enviar_anuncio_para_revisao, que só insere a revisão e não
// toca nos imóveis). Duas linhas saem, uma entra: 33 → 32.
test("E4f3: as escritas ao banco no criar do anúncio são exatamente as de hoje (lista fechada, 32 linhas)", () => {
  assert.deepEqual(escritasAoBanco("createProperty"), [
    "const supabase = await createClient();",
    "if (!supabase) return { ok: true, demo: true };",
    "} = await supabase.auth.getUser();",
    "const { data: perfil, error: ePerfil } = await supabase.from(\"profiles\").select(\"full_name, phone\").eq(\"id\", user.id).maybeSingle();",
    "const fechada = await cidadeFechada(supabase, user.id, input.city);",
    "const qualificacao = await qualificacaoDoImovel(supabase, user.id, null);",
    "const { data, error } = await supabase",
    ".insert({",
    "await registrarIntencaoDeAnunciar(supabase, user.id);",
    "await supabase",
    ".update({",
    "await gravarPrivacidade(supabase, user.id, data.id as string, input);",
    "await gravarChegadaEPedido(supabase, user.id, data.id as string, input);",
    "await gravarFichaDentro(supabase, user.id, data.id as string, input.fichaDentro);",
    "if (regras) await supabase.from(\"properties\").update({ pets_regras: regras }).eq(\"id\", data.id).eq(\"owner_id\", user.id);",
    "await supabase",
    ".update({ regras_casa: regras, ...(fumante !== undefined ? { smoking_allowed: fumante } : {}) })",
    "await supabase.from(\"property_amenities\").insert(",
    "const admin = createAdminClient();",
    "await gravarProximidades(supabase, data.id, await proximidadesParaGravar(admin, data.id, input.proximities ?? [], input.enderecoProximidades), admin, input.enderecoProximidades?.cep);",
    "const { error } = await supabase.from(\"property_photos\").insert(",
    "else await ligarHashesAoImovel(createAdminClient(), data.id, persistableUrls);",
    "await supabase.from(\"property_workspaces\").insert(",
    "await supabase",
    ".update({ property_id: data.id })",
    "await gravarChacara(supabase, user.id, data.id as string, input);",
    "const adm = createAdminClient();",
    "if (adm) await salvarDeclaracoesConforto(adm, data.id as string, user.id, confortoNovo);",
    "const falta = await faltaParaPublicar(supabase, user.id, data.id as string);",
    "const semAceite = await exigirAceiteIa(supabase, data.id as string, input.aceiteIa, user.id);",
    "const envio = await enviarParaRevisao(createAdminClient(), data.id as string, user.id);",
    "await gravarNegociacao(supabase, user.id, data.id, input);",
  ]);
});

// ASSERÇÃO ALTERADA (E1436): mais uma linha com await no atualizar — a LEITURA do veredito da coerência das fotos
// (recusaDeCoerenciaDoAnuncio, antes do aceite da IA). Não escreve no banco; a lista passa de 39 para 40 linhas.
// ASSERÇÃO ALTERADA (#4572, mordida da Pista 3): mais uma LEITURA do veredito — a das fotos pedidas num anúncio ativo
// (recusaDeCoerenciaDasFotos), antes de sincronizarFotos. Não escreve no banco; a lista passa de 40 para 41 linhas.
// ASSERÇÃO ALTERADA (Central, fatia 1b, 12/12/2026): no publicar, o anúncio novo vai para a revisão pela função do banco
// (enviar_anuncio_para_revisao, que só insere a revisão e não toca nos imóveis). Uma linha a mais: 41 → 42.
test("E4f3: as escritas ao banco no atualizar do anúncio são exatamente as de hoje (lista fechada, 42 linhas)", () => {
  assert.deepEqual(escritasAoBanco("updateProperty"), [
    "const supabase = await createClient();",
    "if (!supabase) return { ok: true, demo: true };",
    "} = await supabase.auth.getUser();",
    "const { data: nv } = await supabase.from(\"imovel_nivel\").select(\"nivel\").eq(\"property_id\", id).maybeSingle();",
    "const { data: perfil, error: ePerfil } = await supabase.from(\"profiles\").select(\"full_name, phone\").eq(\"id\", user.id).maybeSingle();",
    "const q = await qualificacaoDoImovel(supabase, user.id, id);",
    "const { data: antes, error: erroAntes } = await supabase.from(\"properties\").select(\"status, owner_id, video_url\").eq(\"id\", id).maybeSingle();",
    "const misturadasAoVivo = await recusaDeCoerenciaDasFotos(createAdminClient(), id, user.id, input.photoUrls ?? []);",
    "await sincronizarFotos(supabase, id, user.id, input.photoUrls ?? []);",
    "const { error } = await supabase",
    ".update({",
    "await supabase",
    ".update({",
    "await gravarPrivacidade(supabase, user.id, id, input);",
    "await gravarChegadaEPedido(supabase, user.id, id, input);",
    "await gravarFichaDentro(supabase, user.id, id, input.fichaDentro);",
    "await supabase.from(\"properties\").update({ pets_regras: regras }).eq(\"id\", id).eq(\"owner_id\", user.id);",
    "await supabase.from(\"properties\").update({ limpeza_estadia: pacote }).eq(\"id\", id).eq(\"owner_id\", user.id);",
    "await supabase",
    ".update({ regras_casa: regras, ...(fumante !== undefined ? { smoking_allowed: fumante } : {}) })",
    "const { data: det, error: erroDet } = await supabase.from(\"properties\").select(\"detalhes_anuncio\").eq(\"id\", id).eq(\"owner_id\", user.id).maybeSingle();",
    "await supabase",
    ".update({ detalhes_anuncio: normalizarDetalhes({ ...novos, ...(chacaraGravada ? { chacara: chacaraGravada } : {}), ...(pagamento ? { pagamento } : {}) }) })",
    "await gravarChacara(supabase, user.id, id, input);",
    "await gravarNegociacao(supabase, user.id, id, input);",
    "await supabase.from(table).delete().eq(\"property_id\", id);",
    "if (rows.length > 0) await supabase.from(table).insert(rows);",
    "const admin = createAdminClient();",
    "await gravarProximidades(supabase, id, await proximidadesParaGravar(admin, id, input.proximities ?? [], input.enderecoProximidades), admin, input.enderecoProximidades?.cep);",
    "const adm = createAdminClient();",
    "if (adm) await salvarDeclaracoesConforto(adm, id, user.id, confortoEditado);",
    "const fechada = await cidadeFechada(supabase, user.id, input.city);",
    "const leitura = antes?.status === \"draft\" ? await lerRascunhoDoDonoComErro(supabase, id) : { rascunho: null, erro: null };",
    "const falta = await faltaParaPublicar(supabase, user.id, id);",
    "const misturadas = await recusaDeCoerenciaDoAnuncio(createAdminClient(), id, user.id);",
    "const semAceite = await exigirAceiteIa(supabase, id, input.aceiteIa, user.id);",
    "const cepDoRascunho = await cepDoRascunhoDoImovel(supabase, id);",
    "const { error: pubErr } = await supabase",
    ".update({",
    "const envio = await enviarParaRevisao(createAdminClient(), id, user.id);",
    "const adm = createAdminClient();",
    "if (adm) await garantirCartao(adm, { tipo: \"ownercard\", usuarioId: user.id, propertyId: id }).catch(() => null);",
  ]);
});

// E4f4 (sexta volta da Pista 3): a gravação da etiqueta, com o nome da coluna aos pedaços e a chave de serviço,
// escondida dentro de um ajudante que o criar já chama (o que grava a chácara), não muda nenhuma linha do criar nem do
// atualizar e passava o E4f3. Cura: LISTA FECHADA, POR FICHEIRO, de todas as gravações na tabela dos imóveis em todo o
// código da aplicação (src/, sem os testes) — cada `.from("properties")` cuja cadeia de chamadas (lida com os parênteses
// casados, sem comentários) tem .insert/.update/.upsert/.delete. Hoje: 39 gravações em 16 ficheiros. Uma gravação nova
// nos imóveis, em qualquer ficheiro e diga o que disser, muda a contagem e falha.
/** As gravações na tabela dos imóveis por ficheiro de src/ (sem testes), como "ficheiro: N". */
function gravacoesNosImoveis(): string[] {
  const fecha = (s: string, i: number) => {
    let n = 0;
    for (let j = i; j < s.length; j++) {
      if (s[j] === "(") n++;
      else if (s[j] === ")" && --n === 0) return j;
    }
    return -1;
  };
  const por = new Map<string, number>();
  for (const rel of (readdirSync(RAIZ + "src", { recursive: true }) as string[]).sort()) {
    if (!/\.(ts|tsx)$/.test(rel) || /\.test\.tsx?$/.test(rel)) continue;
    const s = fonteSemComentarios(readFileSync(`${RAIZ}src/${rel}`, "utf8"));
    for (const m of s.matchAll(/\.from\(\s*["'`]properties["'`]\s*\)/g)) {
      let j = m.index! + m[0].length;
      const metodos: string[] = [];
      for (;;) {
        const r = /^\s*\.(\w+)\s*(?:<[^>]*>)?\s*\(/.exec(s.slice(j));
        if (!r) break;
        metodos.push(r[1]);
        const k = fecha(s, j + r[0].length - 1);
        if (k < 0) break;
        j = k + 1;
      }
      if (metodos.some((x) => /^(insert|update|upsert|delete)$/.test(x))) por.set(`src/${rel}`, (por.get(`src/${rel}`) ?? 0) + 1);
    }
  }
  return [...por].map(([f, n]) => `${f}: ${n}`);
}

// ASSERÇÃO ALTERADA (Central, fatia 1b, 12/12/2026): sai a gravação do estado no criar do anúncio (publicar envia para a
// revisão; o "active" vem da função decidir_revisao_anuncio, no banco). actions.ts 20 → 19; 39 → 38.
test("E4f4: as gravações na tabela dos imóveis, por ficheiro, são exatamente as de hoje (lista fechada, 38 em 16)", () => {
  const hoje = gravacoesNosImoveis();
  assert.deepEqual(hoje, [
    "src/app/api/documentos/matricula/caso/route.ts: 1",
    "src/lib/anuncio/chacara-servidor.ts: 1",
    "src/lib/atendimento/servidor.ts: 1",
    "src/lib/conforto/servidor.ts: 1",
    "src/lib/data/actions.ts: 19",
    "src/lib/data/carteira-teste-actions.ts: 3",
    "src/lib/data/excluir-rascunho-servidor.ts: 1",
    "src/lib/data/foto-repetida-admin-actions.ts: 1",
    "src/lib/data/imoveis-admin-actions.ts: 1",
    "src/lib/data/proximidades-gravar.ts: 1",
    "src/lib/data/rascunho-dono.ts: 1",
    "src/lib/fotos/foto-repetida-servidor.ts: 1",
    "src/lib/internet-medida-servidor.ts: 1",
    "src/lib/prazos-59-servidor.ts: 1",
    "src/lib/saida/acoes.ts: 2",
    "src/lib/vistoria/laudo-servidor.ts: 2",
  ]);
  assert.equal(hoje.reduce((t, l) => t + Number(l.split(": ")[1]), 0), 38);
});

// E4f5 (mordida da pilha, ORDEM-DUET-2072/2076): a lista do E4f4 só vê `.from("properties")` com o método logo a seguir,
// e sete fugitivos passavam por fora dela — a tabela numa constante ou aos pedaços, a constante fixada como literal, o
// pedido montado e guardado numa variável antes de gravar, o acesso por colchetes, e o nome da coluna aos pedaços dentro
// de uma gravação que já existe. Cura: QUATRO LISTAS FECHADAS, no mesmo código (src/, sem os testes, sem comentários):
//   (i)   o nome da tabela fora da chamada que a abre — todo o texto "properties" que não é o argumento de um .from(;
//   (ii)  a tabela calculada — todo o .from(expressão) (sem ser Array/Buffer.from) que grava ou guarda o pedido;
//   (iii) a tabela aberta sem método logo a seguir — `.from("properties")` guardado, ou seguido de colchetes;
//   (iv)  nos ficheiros que gravam nos imóveis: chaves calculadas, montagem de objectos, leitura de texto como objecto e
//         execução de código montado.
// Limite nomeado (ORDEM-DUET-2076): um conteúdo de gravação montado noutro ficheiro e passado por variável escapa a
// qualquer trava que só lê o código; a prova definitiva é a trava executada na base, da Pista 3.
const fonteDaApp = (): [string, string][] =>
  (readdirSync(RAIZ + "src", { recursive: true }) as string[])
    .sort()
    .filter((r) => /\.(ts|tsx)$/.test(r) && !/\.test\.tsx?$/.test(r))
    .map((r) => [`src/${r}`, fonteSemComentarios(readFileSync(`${RAIZ}src/${r}`, "utf8"))]);
const fechaParentese = (s: string, i: number) => {
  let n = 0;
  for (let j = i; j < s.length; j++) {
    if (s[j] === "(") n++;
    else if (s[j] === ")" && --n === 0) return j;
  }
  return -1;
};
/** Os métodos encadeados logo depois da posição j (".x(…).y(…)"), lidos com os parênteses casados. */
const cadeiaDeMetodos = (s: string, j: number): string[] => {
  const out: string[] = [];
  for (;;) {
    const r = /^\s*\.(\w+)\s*(?:<[^>]*>)?\s*\(/.exec(s.slice(j));
    if (!r) return out;
    out.push(r[1]);
    const k = fechaParentese(s, j + r[0].length - 1);
    if (k < 0) return out;
    j = k + 1;
  }
};
const GRAVA = /^(insert|update|upsert|delete)$/;
const DE_PROPERTIES = /\.from\(\s*["'`]properties["'`]\s*\)/g;
const FROM_DA_BASE = /(?<!\b(?:Array|Buffer|Uint8Array|Uint16Array|Uint32Array|Int8Array|Int16Array|Int32Array|Float32Array|Float64Array|Object))\.from\(/g;

/** (i) O texto "properties" fora de um .from(, por ficheiro, como "ficheiro: N". */
function nomeDaTabelaForaDoFrom(): string[] {
  const out: string[] = [];
  for (const [f, s] of fonteDaApp()) {
    const n = [...s.matchAll(/["'`]properties["'`]/g)].filter((m) => !/\.from\(\s*$/.test(s.slice(0, m.index))).length;
    if (n) out.push(`${f}: ${n}`);
  }
  return out;
}
/** (ii) Cada .from(expressão) da base que grava ou guarda o pedido, como "ficheiro: expressão grava|guarda". */
function tabelasCalculadas(): string[] {
  const out: string[] = [];
  for (const [f, s] of fonteDaApp())
    for (const m of s.matchAll(FROM_DA_BASE)) {
      const a = m.index! + m[0].length - 1;
      const k = fechaParentese(s, a);
      const arg = s.slice(a + 1, k).trim();
      if (/^["'`][\w-]+["'`]$/.test(arg)) continue;
      const metodos = cadeiaDeMetodos(s, k + 1);
      if (metodos.some((x) => GRAVA.test(x))) out.push(`${f}: ${arg} grava`);
      else if (!metodos.length) out.push(`${f}: ${arg} guarda`);
    }
  return out;
}
/** (iii) `.from("properties")` sem método logo a seguir (guardado numa variável, ou seguido de colchetes). */
function tabelaAbertaSemMetodo(): string[] {
  const out: string[] = [];
  for (const [f, s] of fonteDaApp()) for (const m of s.matchAll(DE_PROPERTIES)) if (!cadeiaDeMetodos(s, m.index! + m[0].length).length) out.push(f);
  return out;
}
/** (iv) Nos ficheiros que gravam nos imóveis: chaves calculadas, montagem de objectos, texto lido como objecto e código montado. */
function construcoesNosQueGravam(): string[] {
  const fontes = fonteDaApp();
  const gravam = new Set(
    fontes.filter(([, s]) => [...s.matchAll(DE_PROPERTIES)].some((m) => cadeiaDeMetodos(s, m.index! + m[0].length).some((x) => GRAVA.test(x)))).map(([f]) => f),
  );
  for (const l of tabelasCalculadas()) if (l.endsWith(" grava")) gravam.add(l.split(": ")[0]);
  const tipos: [string, RegExp][] = [
    ["chave", /(?<=[{,]\s*)\[[^\]:\n]+\]\s*:/g],
    ["montagem", /\bObject\s*\.\s*(?:fromEntries|assign|defineProperty|defineProperties)\s*\(|\bReflect\s*\.\s*set\s*\(/g],
    ["texto", /\bJSON\s*\.\s*parse\s*\(/g],
    ["codigo", /\beval\s*\(|\bFunction\s*\(/g],
  ];
  const out: string[] = [];
  for (const [f, s] of fontes) {
    if (!gravam.has(f)) continue;
    const c = tipos.map(([k, r]) => [k, [...s.matchAll(r)].length] as const).filter(([, n]) => n);
    if (c.length) out.push(`${f}: ${c.map(([k, n]) => `${k} ${n}`).join(", ")}`);
  }
  return out;
}

test("E4f5 (i): o nome da tabela dos imóveis fora da chamada que a abre é exatamente o de hoje (lista fechada, 9 em 5)", () => {
  // src/lib/saude/sonda.ts veio da main (a sonda de saúde lê a tabela pelo nome) — entra na lista fechada.
  assert.deepEqual(nomeDaTabelaForaDoFrom(), [
    "src/app/(dashboard)/admin/documentos/page.tsx: 2",
    "src/lib/data/foto-repetida-admin-actions.ts: 1",
    "src/lib/qa/observador-regras.ts: 4",
    "src/lib/qa/observador.ts: 1",
    "src/lib/saude/sonda.ts: 1",
  ]);
});

test("E4f5 (ii): as tabelas calculadas que gravam ou guardam o pedido são exatamente as de hoje (lista fechada, 4)", () => {
  assert.deepEqual(tabelasCalculadas(), [
    "src/lib/data/actions.ts: table grava",
    "src/lib/data/actions.ts: table grava",
    "src/lib/data/documentos-orfaos-servidor.ts: BUCKET guarda",
    "src/lib/data/excluir-rascunho-servidor.ts: tabela grava",
  ]);
});

test("E4f5 (iii): nenhuma tabela dos imóveis aberta sem método logo a seguir (lista fechada, vazia)", () => {
  assert.deepEqual(tabelaAbertaSemMetodo(), []);
});

test("E4f5 (iv): nos ficheiros que gravam nos imóveis, as construções que montam chaves ou código são as de hoje (lista fechada)", () => {
  assert.deepEqual(construcoesNosQueGravam(), ["src/lib/data/actions.ts: montagem 1", "src/lib/vistoria/laudo-servidor.ts: montagem 1"]);
});

// E6f2 (quinta volta da Pista 3, ORDEM-DUET-2046): uma migração com um gatilho nos imóveis que liga a etiqueta por um
// comando montado aos pedaços (EXECUTE com 'tag_' || 'home_office') não nomeia a coluna e passava o E6c/E6e — e estaria
// vivo em produção. Cura: LISTA FECHADA dos gatilhos nos imóveis, lida por comando (CREATE [OR REPLACE] [CONSTRAINT]
// TRIGGER nome … ON [public.]properties, em qualquer caixa, através das linhas, sem os comentários de linha): hoje 22
// nas migrações e 17 nos aplicar-NNNN.sql. Um gatilho novo nos imóveis, diga o que disser, falha.
/** Os gatilhos criados na tabela dos imóveis nos .sql de uma pasta, como "ficheiro: nome". */
function gatilhosNosImoveis(pasta: string, nome: RegExp): string[] {
  const cria = /create\s+(?:or\s+replace\s+)?(?:constraint\s+)?trigger\s+("?\w+"?)[^;]*?\bon\s+(?:"?public"?\s*\.\s*)?"?properties"?(?=[\s;])/gi;
  const out: string[] = [];
  for (const rel of (readdirSync(RAIZ + pasta) as string[]).filter((f) => nome.test(f)).sort()) {
    const sql = readFileSync(`${RAIZ}${pasta}/${rel}`, "utf8").replace(/--[^\n]*/g, "");
    for (const m of sql.matchAll(cria)) out.push(`${rel}: ${m[1].toLowerCase()}`);
  }
  return out;
}

// ASSERÇÃO ALTERADA (Central, fatia 1b, 12/12/2026): a 0397 cria a trava trg_properties_zz_revisao_central (o anúncio
// novo não vai ao ar sem a Central). Só lê status e o papel de quem grava; não toca na etiqueta. 22 → 23 e 17 → 18.
test("E6f2: os gatilhos nos imóveis das migrações são exatamente os de hoje (lista fechada, 23, lidos por comando)", () => {
  assert.deepEqual(gatilhosNosImoveis("supabase/migrations", /\.sql$/i), [
    "0009_round11_listing_quality.sql: properties_min_photos",
    "0056_p1_integridade_limites.sql: trg_properties_protege_campos",
    "0057_p1_contratos_candidaturas_contato.sql: contato_imovel_titulo",
    "0057_p1_contratos_candidaturas_contato.sql: contato_imovel_descricao",
    "0066_coordenadas_aproximadas.sql: trg_properties_coordenada_publica",
    "0091_autorizacao_operacao.sql: properties_exige_autorizacao",
    "0120_portao_publicacao.sql: trg_properties_z_min_photos",
    "0172_taxa_regra_completa.sql: properties_faixa_dono",
    "0196_ranking_sinais.sql: properties_disponibilidade_agora",
    "0202_local_de_trabalho.sql: trg_tempos_limpa_imovel",
    "0203_aceite_ia_publicar.sql: trg_properties_exige_aceite_ia",
    "0210_conforto_manutencao.sql: trg_properties_exige_conforto",
    "0216_laudo_avaliacao.sql: trg_properties_exige_laudo",
    "0223_pausa_anuncio.sql: trg_properties_pausa_coerente",
    "0223_pausa_anuncio.sql: trg_properties_reativar_so_dono",
    "0223_pausa_anuncio.sql: trg_properties_pausa_so_servidor",
    "0234_tipo_documento_operacao.sql: properties_exige_autorizacao",
    "0275_resumo_semanal.sql: properties_marcar_publicacao",
    "0275_resumo_semanal.sql: properties_registrar_queda",
    "0292_faixa_ativos_de_verdade.sql: properties_faixa_dono",
    "0300_pausa_motivo_no_insert_e509.sql: trg_properties_pausa_coerente",
    "0346_properties_updated_at_e614.sql: properties_updated_at",
    "0397_revisao_anuncios.sql: trg_properties_zz_revisao_central",
  ]);
});

test("E6f2: os gatilhos nos imóveis do caminho de produção (aplicar-NNNN.sql) são exatamente os de hoje (lista fechada, 18)", () => {
  assert.deepEqual(gatilhosNosImoveis("supabase/producao", /^aplicar-.*\.sql$/i), [
    "aplicar-0091.sql: properties_exige_autorizacao",
    "aplicar-0120.sql: trg_properties_z_min_photos",
    "aplicar-0172.sql: properties_faixa_dono",
    "aplicar-0196.sql: properties_disponibilidade_agora",
    "aplicar-0202.sql: trg_tempos_limpa_imovel",
    "aplicar-0203.sql: trg_properties_exige_aceite_ia",
    "aplicar-0210.sql: trg_properties_exige_conforto",
    "aplicar-0216.sql: trg_properties_exige_laudo",
    "aplicar-0223.sql: trg_properties_pausa_coerente",
    "aplicar-0223.sql: trg_properties_reativar_so_dono",
    "aplicar-0223.sql: trg_properties_pausa_so_servidor",
    "aplicar-0234.sql: properties_exige_autorizacao",
    "aplicar-0275.sql: properties_marcar_publicacao",
    "aplicar-0275.sql: properties_registrar_queda",
    "aplicar-0292.sql: properties_faixa_dono",
    "aplicar-0300.sql: trg_properties_pausa_coerente",
    "aplicar-0346.sql: properties_updated_at",
    "aplicar-0397.sql: trg_properties_zz_revisao_central",
  ]);
});

// ── 4. A internet: o número declarado resolve; a medição é prova opcional ───────────────────────────────────────────
test("4: sem velocidade declarada, a lista do que falta mostra a internet; com ela, não", () => {
  const novo = { ...BASE, internetOk: false };
  const sem = prontidaoAnuncio(fatosDoRascunho({ internetMbps: "" }, novo));
  assert.deepEqual(
    sem.obrigatorios.find((i) => i.key === "internet"),
    { key: "internet", label: ROTULO_FALTA_INTERNET, ok: false, etapa: ETAPA.comodidades, detalhe: "em Mbps, ao lado do padrão mínimo" },
  );
  assert.equal(prontidaoAnuncio(fatosDoRascunho({ internetMbps: "300" }, novo)).obrigatorios.find((i) => i.key === "internet"), undefined);
});

test("4: a medição saiu do passo (prova opcional, no nível); o anúncio mostra o número medido quando há medição", () => {
  const s = ler(NOVO);
  const passo = s.slice(s.indexOf("{step === ETAPA.comodidades && ("), s.indexOf("{step === ETAPA.regras && ("));
  assert.doesNotMatch(passo, /<MedirInternet\b/);
  const agora = new Date("2026-12-06T12:00:00Z");
  const medida = { downloadMbps: 300, uploadMbps: 100, latenciaMs: 12, medidoEm: "2026-12-01T12:00:00Z", validoAte: "2027-06-01T12:00:00Z" } as Parameters<typeof textoInternet>[0];
  assert.equal(textoInternet(medida, 500, agora)?.tipo, "medida", "com medição vigente, o número medido (não o declarado)");
  assert.equal(textoInternet(null, 500, agora)?.tipo, "informada");
  assert.match(ler("src/components/property/workspace-section.tsx"), /internet\?\.tipo === "medida" \? \([\s\S]{0,80}data-testid="internet-medida">\{internet\.texto\}/);
});
