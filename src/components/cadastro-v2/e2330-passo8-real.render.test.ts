/*
  ORDEM-DUET-2330 (Cadastro v2, divergência #10 da ronda de conformidade): o PASSO 8 (Preço) do assistente real na
  moldura e no padrão visual do Cadastro v2 aprovado, como os passos já conformes (6, 7 e 9) — SÓ DESENHO.
  Prende:
   T1. o topo: o cabeçalho do protótipo (CabecalhoPasso, PERGUNTA[8] e AJUDA[8]), não o h1 antigo com o subtítulo;
   T2. o contentor: o passo inteiro em v2-conteudo (o mesmo do Passo 9);
   T3. a vista partilhada: o real e o protótipo desenham a mesma PrecoVista (grade de 6, grelha de 2 colunas);
   T4. os campos, a tipografia e os cartões do v2: rótulo text-sm semibold, campo h-12 rounded-lg, o erro do v2, a
       linha da sugestão com o "Usar a sugestão" em link, o consumo em linhas de rádio, os cartões border-line brancos;
       nos blocos do passo, nada de text-xs, rounded-xl nem os cartões sage antigos;
   T5. NENHUMA regra de dinheiro muda: os textos (rótulos, caução, sugestão, consumo, prévia), o simulador (a mesma
       conta, a mesma taxa) e os "set" do assistente pelos mesmos cliques;
   T6. o protótipo segue com os textos aprovados (PRECO), sem nada do real.
  Os .tsx reais; só as bordas são dublês (render-harness/loader.mjs); os cliques medem-se pelas props
  (render-harness/espiao-jsx.mjs).
  Roda: node --test src/components/cadastro-v2/e2330-passo8-real.render.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";

register("./render-harness/loader.mjs", import.meta.url);
register("./render-harness/espiao-jsx.mjs", import.meta.url);

const { EtapaPreco } = await import("../../app/(dashboard)/dashboard/imoveis/novo/etapa-preco.tsx");
const { EtapaPreco: EtapaPrecoProto } = await import("./etapas-6-10.tsx");
const { RascunhoVivo } = await import("./rascunho-vivo.tsx");
const { rascunhoDoEstado, SUGESTAO_PRECO_ENSAIO } = await import("../../lib/prototipos/cadastro/fixtures.ts");
const { PRECO } = await import("../../lib/prototipos/cadastro/textos.ts");
const { TEXTO_CAUCAO_CADASTRO, TEXTO_SEM_PARECIDOS, ROTULO_USAR_SUGESTAO, textoSugestaoPreco } = await import("../../lib/anuncio/nada-nasce-decidido.ts");
const { formatBRL } = await import("../../lib/utils.ts");
const { NEGOCIACAO_PADRAO, LIMITES_VAZIOS } = await import("../../lib/anuncio/negociacao.ts").then((m) => ({
  NEGOCIACAO_PADRAO: (m as Record<string, unknown>).NEGOCIACAO_PADRAO ?? {},
  LIMITES_VAZIOS: (m as Record<string, unknown>).LIMITES_VAZIOS ?? {},
}));

type Props = Record<string, unknown>;
const nada = () => {};
const PAGINA = readFileSync(new URL("../../app/(dashboard)/dashboard/imoveis/novo/page.tsx", import.meta.url), "utf8");

/** O ecrã real do Passo 8 (parte "preco"), com o HTML, as props por testid e as chamadas aos "set" do assistente. */
function ecra(over: Props = {}) {
  const chamadas: [string, unknown][] = [];
  const set = (nome: string) => (v: unknown) => chamadas.push([nome, v]);
  const props: Props = {
    parte: "preco",
    imovelId: null,
    sugerido: () => false,
    tirarSugestao: nada,
    monthlyPrice: "3200",
    setMonthlyPrice: set("monthlyPrice"),
    sugestaoPreco: 3300,
    semParecidos: false,
    sugestaoConsumo: 200,
    bedrooms: "2",
    condoFee: "350",
    setCondoFee: set("condoFee"),
    utilitiesMode: "fixed",
    setUtilitiesMode: set("utilitiesMode"),
    utilitiesEstimate: 180,
    setUtilitiesEstimate: set("utilitiesEstimate"),
    availableFrom: "",
    setAvailableFrom: nada,
    availableUntil: "",
    setAvailableUntil: nada,
    minPeriod: "30",
    setMinPeriod: nada,
    maxPeriod: "180",
    setMaxPeriod: nada,
    faixas: {},
    setFaixas: nada,
    garantias: {},
    setGarantias: nada,
    prepFee: 0,
    setPrepFee: nada,
    issuesInvoice: false,
    setIssuesInvoice: nada,
    negociacao: NEGOCIACAO_PADRAO,
    setNegociacao: nada,
    limites: LIMITES_VAZIOS,
    setLimites: nada,
    erros: {},
    ...over,
  };
  const espiao = new Map<string, Props>();
  (globalThis as { __espiaoJsx?: Map<string, Props> }).__espiaoJsx = espiao;
  try {
    const html = renderToStaticMarkup(h(EtapaPreco as never, props as never));
    return { html, espiao, chamadas };
  } finally {
    delete (globalThis as { __espiaoJsx?: unknown }).__espiaoJsx;
  }
}

function prototipo(estado: "vazio" | "meio" | "erro" = "meio") {
  const espiao = new Map<string, Props>();
  (globalThis as { __espiaoJsx?: Map<string, Props> }).__espiaoJsx = espiao;
  try {
    const html = renderToStaticMarkup(
      h(RascunhoVivo as never, { inicial: rascunhoDoEstado(estado) } as never, h(EtapaPrecoProto as never, { estado, erro: estado === "erro" ? "Digite um valor mensal maior que zero." : null } as never)),
    );
    return { html, espiao };
  } finally {
    delete (globalThis as { __espiaoJsx?: unknown }).__espiaoJsx;
  }
}

/** O elemento de abertura com um data-testid (a tag inteira). */
const abertura = (html: string, testid: string) => html.match(new RegExp(`<[a-z]+[^>]*data-testid="${testid}"[^>]*>`))?.[0] ?? "";
const classes = (tag: string) => new Set((tag.match(/class="([^"]*)"/)?.[1] ?? "").split(/\s+/).filter(Boolean));
const temClasses = (tag: string, lista: string) => lista.split(" ").every((c) => classes(tag).has(c));
/** O HTML do passo sem as peças partilhadas que o passo não desenha (o simulador da casa e o bloco da negociação, que o
 *  editor também usa): cada uma sai inteira, do elemento com o testid até ao fecho dele. */
function semPecasPartilhadas(html: string) {
  let s = html;
  for (const testid of ["simulador-bolso", "bloco-negociacao"]) {
    const ini = s.search(new RegExp(`<[a-z]+[^>]*data-testid="${testid}"`));
    if (ini < 0) continue;
    const tag = s.slice(ini + 1).match(/^[a-z]+/)![0];
    const re = new RegExp(`<${tag}[\\s>]|</${tag}>`, "g");
    re.lastIndex = ini;
    let fundo = 0;
    let fim = s.length;
    for (let m = re.exec(s); m; m = re.exec(s)) {
      fundo += m[0].startsWith("</") ? -1 : 1;
      if (fundo === 0) {
        fim = m.index + m[0].length;
        break;
      }
    }
    s = s.slice(0, ini) + s.slice(fim);
  }
  return s;
}

test("T1. o topo: o Passo 8 real abre no cabeçalho do protótipo (a pergunta e a linha de ajuda), não no h1 antigo", () => {
  const cadeia = PAGINA.slice(PAGINA.indexOf("step === ETAPA.tipo ? ("), PAGINA.indexOf('<h1 className={TITULO_PASSO_CADASTRO} data-testid="passo-titulo">'));
  assert.ok(cadeia.length > 0, "a cadeia dos cabeçalhos está na página");
  assert.match(cadeia, /step === ETAPA\.preco \? \([\s\S]*?<CabecalhoPasso pergunta=\{PERGUNTA\[8\]\} ajuda=\{AJUDA\[8\]\} testidPergunta="passo-titulo" \/>/);
});

test("T2. o contentor: o Passo 8 inteiro mora em v2-conteudo (como o 9), não só a disponibilidade", () => {
  const i = PAGINA.indexOf("{(step === ETAPA.preco || step === ETAPA.disponibilidade) && (");
  assert.ok(i > 0, "o bloco do preço e da disponibilidade está na página");
  const embrulho = PAGINA.slice(i, PAGINA.indexOf("<EtapaPreco", i));
  assert.match(embrulho, /<div data-testid="v2-conteudo">/);
  assert.doesNotMatch(embrulho, /ETAPA\.disponibilidade \? "v2-conteudo" : undefined/);
});

test("T3. a vista partilhada: o real e o protótipo desenham a mesma PrecoVista, com a grade do v2", () => {
  const real = ecra();
  const proto = prototipo();
  assert.ok(real.espiao.has("<PrecoVista>"), "o real desenha a PrecoVista");
  assert.ok(proto.espiao.has("<PrecoVista>"), "o protótipo desenha a PrecoVista");
  const raiz = abertura(real.html, "etapa-preco");
  assert.ok(temClasses(raiz, "grid gap-6"), `a raiz do passo é a grade do v2: ${raiz}`);
  assert.ok(!classes(raiz).has("space-y-4"), "sem o espaçamento antigo");
  assert.ok(temClasses(abertura(real.html, "v2-preco-grelha"), "grid gap-4 sm:grid-cols-2"), "condomínio e consumo lado a lado, como condomínio e contas no desenho");
  assert.ok(temClasses(abertura(proto.html, "v2-preco-grelha"), "grid gap-4 sm:grid-cols-2"));
});

test("T4. os campos, a tipografia e os cartões do v2 no real", () => {
  const { html } = ecra({ erros: { preco: "Informe o valor mensal." } });
  // O rótulo real (o mesmo texto) com a tipografia do v2, ligado ao campo.
  assert.match(html, /<label for="preco" class="text-sm font-semibold text-ink">Valor mensal \(sem condomínio e contas\)/);
  for (const t of ["cadastro-preco", "cadastro-condominio", "cadastro-consumo"]) {
    assert.ok(temClasses(abertura(html, t), "mt-2 h-12 w-full rounded-lg border bg-white px-3 text-base text-ink"), `${t} com o campo do v2: ${abertura(html, t)}`);
  }
  assert.ok(classes(abertura(html, "cadastro-preco")).has("border-red-700"), "com erro, a borda de erro do v2");
  assert.ok(classes(abertura(html, "cadastro-condominio")).has("border-line"));
  // O erro do v2, com a mesma frase.
  assert.match(html, /<p id="preco-erro" role="alert" class="mt-2 text-sm font-semibold text-red-700" data-testid="v2-erro">Informe o valor mensal\.<\/p>/);
  // A linha da sugestão do desenho, com o "Usar a sugestão" em link (alvo de 44 px).
  assert.ok(temClasses(abertura(html, "preco-regiao"), "mt-2 flex flex-wrap items-center gap-x-3 text-sm text-muted"), abertura(html, "preco-regiao"));
  assert.ok(temClasses(abertura(html, "usar-sugestao-preco"), "inline-flex min-h-11 items-center font-semibold text-forest underline underline-offset-4"), abertura(html, "usar-sugestao-preco"));
  assert.ok(temClasses(abertura(html, "consumo-sugestao"), "mt-2 flex flex-wrap items-center gap-x-3 text-sm text-muted"));
  assert.ok(temClasses(abertura(html, "usar-sugestao-consumo"), "inline-flex min-h-11 items-center font-semibold text-forest underline underline-offset-4"));
  // O consumo em linhas de rádio do v2 (as de Regras e Disponibilidade), não em cartões de escolha.
  const radio = (testid: string) => html.match(new RegExp(`data-testid="${testid}"><input type="radio"[^>]*/>`))?.[0] ?? "";
  assert.match(radio("consumo-fixed"), /name="consumo"[^>]*checked=""[^>]*value="fixed"/);
  assert.match(radio("consumo-real"), /name="consumo"[^>]*value="real"/);
  assert.doesNotMatch(radio("consumo-real"), /checked/);
  // Os cartões do passo: brancos com a borda do v2.
  for (const t of ["v2-preco-previa", "v2-garantia"]) assert.ok(temClasses(abertura(html, t), "rounded-lg border border-line bg-white p-4"), `${t}: ${abertura(html, t)}`);
  // Nos blocos do passo, nada da tipografia e dos cartões antigos; todos os rótulos e legendas com a tipografia do v2.
  const proprios = semPecasPartilhadas(html);
  const rotulos = [...proprios.matchAll(/<(label|legend)( for="[^"]+")? class="([^"]*)"[^>]*>([^<]*)/g)].filter((m) => m[1] === "legend" || m[2]);
  assert.deepEqual(
    rotulos.map((m) => m[4]),
    ["Valor mensal (sem condomínio e contas)", "Condomínio (R$/mês)", "Despesas de consumo (água, luz, gás)", "Estimativa (R$/mês)", "Taxa de preparação (R$, única)"],
  );
  for (const m of rotulos) assert.ok(temClasses(`class="${m[3]}"`, "text-sm font-semibold text-ink"), `${m[4]}: ${m[3]}`);
  for (const antigo of ["text-xs", "rounded-xl", "border-sage-200", "bg-sage-100/50", "hover:bg-sage-100"]) {
    const todas = new Set([...proprios.matchAll(/class="([^"]*)"/g)].flatMap((m) => m[1].split(/\s+/)));
    assert.ok(!todas.has(antigo), `sem ${antigo} nos blocos do passo`);
  }
});

test("T5. nenhuma regra de dinheiro muda: os textos, o simulador e os mesmos 'set' pelos mesmos cliques", () => {
  const { html, espiao, chamadas } = ecra();
  // Os textos de sempre.
  for (const t of [
    "Valor mensal (sem condomínio e contas)",
    textoSugestaoPreco(formatBRL(3300)),
    ROTULO_USAR_SUGESTAO,
    "Condomínio (R$/mês)",
    "Despesas de consumo (água, luz, gás)",
    "Valor fixo estimado",
    "Consumo real",
    "Estimativa (R$/mês)",
    "Prévia do que o morador vê no anúncio",
    "O morador paga direto a você.",
    "Garantia",
    TEXTO_CAUCAO_CADASTRO,
    "A caução em dinheiro vai para uma conta poupança, como manda a lei — a plataforma não tem acesso.",
    "Taxa de preparação (R$, única)",
    "Limpeza profunda antes da entrada, cobrada uma única vez.",
  ]) {
    assert.ok(html.replace(/<[^>]+>/g, "").includes(t.replace(/&/g, "&amp;")), `o texto fica: ${t}`);
  }
  assert.match(html, /Estimativa pelo número de quartos; ajuste pelas suas contas\. O morador paga um valor fixo por mês junto do\s+valor mensal; se o consumo real passar cerca de 20% da estimativa, há cláusula de ajuste com comprovante\./);
  assert.match(html, /data-testid="cadastro-tudo-incluido"/);
  assert.match(html, /data-testid="preco-caucao-valor"/);
  // O simulador: a mesma conta (os campos do passo) e a mesma taxa.
  const sim = espiao.get("<SimuladorBolso>");
  assert.ok(sim, "o simulador está no passo");
  assert.equal(sim.valorMensal, 3200);
  assert.deepEqual(sim.campos, { monthlyPrice: 3200, condoFee: 350, utilitiesMode: "fixed", utilitiesEstimate: 180 });
  assert.equal(sim.compacto, true);
  // Os mesmos "set" pelos mesmos cliques.
  (espiao.get("usar-sugestao-preco")?.onClick as () => void)();
  assert.deepEqual(chamadas.at(-1), ["monthlyPrice", "3300"]);
  (espiao.get("usar-sugestao-consumo")?.onClick as () => void)();
  assert.deepEqual(chamadas.at(-1), ["utilitiesEstimate", 200]);
  (espiao.get("consumo-real")?.aoEscolher as () => void)();
  assert.deepEqual(chamadas.at(-1), ["utilitiesMode", "real"]);
  (espiao.get("consumo-fixed")?.aoEscolher as () => void)();
  assert.deepEqual(chamadas.at(-1), ["utilitiesMode", "fixed"]);
  (espiao.get("cadastro-preco")?.onChange as (v: number | null) => void)(4100);
  assert.deepEqual(chamadas.at(-1), ["monthlyPrice", "4100"]);
  (espiao.get("cadastro-preco")?.onChange as (v: number | null) => void)(null);
  assert.deepEqual(chamadas.at(-1), ["monthlyPrice", ""]);
  (espiao.get("cadastro-condominio")?.onChange as (v: number | null) => void)(null);
  assert.deepEqual(chamadas.at(-1), ["condoFee", ""]);
  // Sem parecidos: a linha honesta, sem botão.
  const sem = ecra({ sugestaoPreco: null, semParecidos: true }).html;
  assert.match(sem, new RegExp(`data-testid="preco-sem-parecidos">${TEXTO_SEM_PARECIDOS}<`));
  assert.doesNotMatch(sem, /usar-sugestao-preco/);
});

test("T6. o protótipo segue com os textos aprovados, sem nada do real", () => {
  const { html } = prototipo();
  const texto = html.replace(/<[^>]+>/g, "|");
  for (const t of [PRECO.campo, PRECO.condominio, PRECO.contas, PRECO.usar, PRECO.sugestao(formatBRL(SUGESTAO_PRECO_ENSAIO))]) assert.ok(texto.includes(t), `o protótipo diz ${t}`);
  assert.match(html, /data-testid="v2-preco"/);
  assert.match(html, /data-testid="v2-usar-sugestao"/);
  assert.match(html, /data-testid="v2-caucao"/);
  assert.doesNotMatch(html, /cadastro-preco|consumo-fixed|v2-garantia|v2-preco-previa/);
});

// Pista 3 (mordida ao #4535): o T5 prendia só parte dos "set". Estes mutantes do Passo 8 passavam pela trava, pela suíte
// e pelas 12 specs do laboratório que leem o passo: a taxa de preparação gravada a 0, a marca de "sugerido" que não sai
// ao editar (preço e consumo), a marca do preço que some, a sugestão de R$ 0, a prévia com aluguel 0, o aria-describedby
// do valor e o rótulo do condomínio desligado do campo.
test("T7. o resto dos 'set' e das ligações do Passo 8 fica como era", () => {
  const tirados: string[] = [];
  const { html, espiao, chamadas } = ecra({ tirarSugestao: (k: string) => tirados.push(k) });
  // A taxa de preparação grava o valor escrito (e 0 quando se apaga). O campo não tem testid (o espião só guarda o 1.º
  // CampoReais), por isso lê-se a fonte: o campo com id="taxa-preparacao" chama setPrepFee com o valor.
  const FONTE = readFileSync(new URL("../../app/(dashboard)/dashboard/imoveis/novo/etapa-preco.tsx", import.meta.url), "utf8");
  assert.match(FONTE, /<CampoReais semPrefixo centavos id="taxa-preparacao" value=\{p\.prepFee \|\| null\} onChange=\{\(v\) => p\.setPrepFee\(v \?\? 0\)\}/);
  // Escrever o valor ou a estimativa tira a marca de "sugerido" (a pessoa decidiu).
  (espiao.get("cadastro-preco")?.onChange as (v: number | null) => void)(3500);
  (espiao.get("cadastro-consumo")?.onChange as (v: number | null) => void)(210);
  assert.deepEqual(tirados, ["preco", "consumo"]);
  assert.deepEqual(chamadas.at(-1), ["utilitiesEstimate", 210]);
  // Cada rótulo está ligado ao seu campo (for = id).
  for (const [id, testid] of [["preco", "cadastro-preco"], ["condominio", "cadastro-condominio"], ["consumo", "cadastro-consumo"]]) {
    assert.match(html, new RegExp(`<label for="${id}"`), `rótulo de ${id}`);
    assert.match(abertura(html, testid), new RegExp(`\\bid="${id}"`), `${testid} com id=${id}`);
  }
  assert.match(html, /<input[^>]*id="taxa-preparacao"/);
  // O valor diz onde está a ajuda: a sugestão, ou o erro quando há erro.
  assert.match(abertura(html, "cadastro-preco"), /aria-describedby="preco-sugestao"/);
  assert.match(abertura(ecra({ erros: { preco: "Informe o valor mensal." } }).html, "cadastro-preco"), /aria-describedby="preco-erro"/);
  // A marca de "sugerido" do preço aparece quando o valor veio da sugestão.
  const marcado = ecra({ sugerido: (k: string) => k === "preco" }).html;
  const rotulo = marcado.slice(marcado.indexOf('<label for="preco"'), marcado.indexOf("</label>", marcado.indexOf('<label for="preco"')));
  assert.notEqual(rotulo, ecra().html.slice(ecra().html.indexOf('<label for="preco"'), ecra().html.indexOf("</label>", ecra().html.indexOf('<label for="preco"'))), "a marca entra no rótulo do valor");
  // Sem sugestão útil (0), nem linha nem botão; sem valor, nem prévia.
  assert.doesNotMatch(ecra({ sugestaoPreco: 0 }).html, /preco-regiao|usar-sugestao-preco/);
  assert.doesNotMatch(ecra({ monthlyPrice: "" }).html, /v2-preco-previa|cadastro-tudo-incluido/);
  // A prévia diz que o morador paga direto ao dono.
  const previa = html.slice(html.indexOf('data-testid="v2-preco-previa"'), html.indexOf('data-testid="v2-garantia"'));
  assert.ok(previa.replace(/<[^>]+>/g, "").includes("O morador paga direto a você."), "a frase na prévia");
});
