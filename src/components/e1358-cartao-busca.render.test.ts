/*
  E1358 (decisão fechada do Daniel, via coordenador, 07/12) — o cartão da /buscar no padrão Furnished Finder, nas cores
  da Viva. Trava nascida vermelha. Prova o PropertyCard REAL renderizado (só as bordas são dublês: e1358-harness) e a
  regra pura dos chips (src/lib/cartao-chips.ts):
   • ordem: fotos → marca "Anúncio de exemplo" (só nos de exemplo, 1.ª linha de texto) → tipo · local → título (1 linha)
     → "Livre a partir de" (E1306) → total a negrito com quartos/banheiros à direita → chips;
   • fotos: mosaico 1 grande + 2 com 3 fotos ou mais; com 2, 1 grande + 1 ao lado; com 1, a foto única — sem carrossel em
     nenhum caso (E1358 reaberto, 09/12; a trava dos três casos é e1358-cartao-todos); sobre a foto SÓ o nível e o coração;
   • chips: no máximo 4, nesta ordem — Emite NF → Internet (número SÓ medido no imóvel) → Silencioso (SÓ com o dado, a
     regra do filtro) → Aceita pets → vaga ou lavanderia; nunca um que o imóvel não tem; aceso com o filtro ativo;
   • preço: o da função existente do PR #4420 (totalDoCartao), sem cálculo novo; caução nunca entra;
   • fora do cartão: o total repetido, o "+ limpezas" e a caixa Comparar; o cartão não estica à altura da fila;
   • /comparar alcançável a partir da página do anúncio; Pets com interruptor rápido na fila de pílulas; NF, internet e
     ruído seguem em "Mais filtros" com os mesmos parâmetros de URL.
  Roda: node --test src/components/e1358-cartao-busca.render.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SAMPLE_PROPERTIES } from "../lib/properties.ts";
import { totalDoCartao } from "../lib/cartao-modelo.ts";
import { formatBRL } from "../lib/utils.ts";
import { SELO_EXEMPLO } from "../config/exemplo-proprietarios.ts";
import type { Property } from "../lib/types.ts";
import { fonteSemComentarios } from "../lib/fonte-sem-comentarios.ts";

register("./e1358-harness/loader.mjs", import.meta.url);

const { PropertyCard } = await import("./property-card.tsx");
const { chipsDoCartao, MAX_CHIPS_CARTAO } = await import("../lib/cartao-chips.ts");

const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(`../${p}`, import.meta.url), "utf8"));
const AGORA = new Date("2026-12-07T12:00:00Z");
const BASE = SAMPLE_PROPERTIES.find((p) => p.id === "ube-001")!;
const REAL_ID = "0b0b0b0b-1111-4222-8333-444444444444";
const MEDICAO = { downloadMbps: 312, uploadMbps: 90, latenciaMs: 9, medidoEm: "2026-12-01T10:00:00Z", validoAte: "2027-06-01T10:00:00Z" };

/** Um imóvel com TUDO o que dá chip (NF, internet medida, silencioso, pets, vaga e máquina de lavar). */
function completo(extra: Partial<Property> = {}): Property {
  return {
    ...BASE,
    id: REAL_ID,
    emiteNotaDono: true,
    internetMedida: MEDICAO,
    internetMbps: 300,
    ruidoClasse: "baixo",
    petsAllowed: true,
    parkingSpots: 1,
    amenities: [...BASE.amenities, "Máquina de lavar"],
    ...extra,
  } as Property;
}
const ids = (p: Property, ativos = {}) => chipsDoCartao(p, ativos, AGORA).map((c) => c.id);
const textos = (p: Property, ativos = {}) => chipsDoCartao(p, ativos, AGORA).map((c) => c.texto);
const cartao = (p: Property, props: Record<string, unknown> = {}) => renderToStaticMarkup(h(PropertyCard, { property: p, ...props }));
const pos = (html: string, testid: string) => html.indexOf(`data-testid="${testid}"`);

test("chips: no máximo 4, na ordem NF → Internet → Silencioso → Pets → vaga/lavanderia", () => {
  assert.equal(MAX_CHIPS_CARTAO, 4);
  assert.deepEqual(ids(completo()), ["nota", "internet", "silencioso", "pets"]);
  // Sem NF, a vaga entra no 4.º lugar.
  assert.deepEqual(ids(completo({ emiteNotaDono: false })), ["internet", "silencioso", "pets", "garagem"]);
  // Sem vaga, a lavanderia ocupa o lugar dela.
  assert.deepEqual(ids(completo({ emiteNotaDono: false, parkingSpots: 0 })), ["internet", "silencioso", "pets", "lavar"]);
});

test("chips: nunca um chip que o imóvel não tem; sempre com texto", () => {
  const nada = { ...BASE, id: REAL_ID, emiteNotaDono: false, internetMedida: undefined, internetMbps: undefined, ruidoClasse: null, petsAllowed: false, parkingSpots: 0, amenities: [] } as unknown as Property;
  assert.deepEqual(ids(nada), []);
  for (const c of chipsDoCartao(completo(), {}, AGORA)) assert.ok(c.texto.trim().length > 2, `chip ${c.id} sem texto`);
});

test("chips: o número da internet SÓ quando a velocidade foi medida no imóvel", () => {
  // Asserção alterada (decisão do Gerente, 09/12: "Mb", como no mockup e na ESPECIFICACAO-E1358 — "Internet 300 Mb").
  assert.equal(textos(completo())[1], "Internet 312 Mb");
  const declarada = completo({ internetMedida: undefined, internetMbps: 300 });
  const t = textos(declarada)[ids(declarada).indexOf("internet")];
  assert.ok(t, "com velocidade declarada, o chip fica (sem número)");
  assert.doesNotMatch(t, /\d/, "velocidade só declarada não mostra número");
  // Medição vencida conta como não medida.
  const vencida = completo({ internetMedida: { ...MEDICAO, validoAte: "2026-11-01T00:00:00Z" } });
  assert.doesNotMatch(textos(vencida)[ids(vencida).indexOf("internet")], /\d/);
});

test("chips: Silencioso SÓ quando o dado o prova (a mesma regra do filtro ?silencioso=1)", () => {
  assert.ok(ids(completo()).includes("silencioso"));
  assert.ok(!ids(completo({ ruidoClasse: "medio", isolamentoAcustico: false })).includes("silencioso"));
  assert.ok(ids(completo({ ruidoClasse: "alto", isolamentoAcustico: true })).includes("silencioso"));
  assert.ok(!ids(completo({ ruidoClasse: null })).includes("silencioso"), "sem declaração, sem chip");
});

test("chips: com o filtro especial ativo, o chip correspondente acende", () => {
  const c = chipsDoCartao(completo(), { nota: true, silencioso: true }, AGORA);
  assert.deepEqual(c.filter((x) => x.ativo).map((x) => x.id), ["nota", "silencioso"]);
  const html = cartao(completo(), { filtrosAtivos: { pets: true } });
  assert.match(html, /data-chip="pets"[^>]*data-ativo="true"/);
  assert.match(html, /data-chip="nota"[^>]*data-ativo="false"/);
});

test("ordem do cartão de exemplo: fotos → marca de exemplo (1.ª linha) → tipo·local → título → livre → preço → chips", () => {
  const ex = { ...completo(), id: "ube-001" } as Property;
  const html = cartao(ex);
  const ordem = ["cartao-foto", "cartao-selo-exemplo", "cartao-tipo-local", "cartao-titulo", "cartao-disponivel", "cartao-preco", "cartao-chips"];
  const p = ordem.map((t) => pos(html, t));
  for (let i = 0; i < ordem.length; i++) assert.ok(p[i] >= 0, `falta ${ordem[i]}`);
  for (let i = 1; i < ordem.length; i++) assert.ok(p[i] > p[i - 1], `${ordem[i]} antes de ${ordem[i - 1]}`);
  // A marca é a PRIMEIRA linha de texto do cartão.
  const texto = html.slice(pos(html, "cartao-texto"));
  assert.ok(texto.indexOf(SELO_EXEMPLO) >= 0 && texto.indexOf(SELO_EXEMPLO) < texto.indexOf('data-testid="cartao-tipo-local"'));
  // Título numa linha, com reticências.
  assert.match(html, /class="[^"]*\btruncate\b[^"]*" data-testid="cartao-titulo"/);
});

test("marca de exemplo presente nos de exemplo, ausente nos reais", () => {
  assert.ok(cartao({ ...completo(), id: "ube-001" } as Property).includes(SELO_EXEMPLO));
  const real = cartao(completo());
  assert.equal(pos(real, "cartao-selo-exemplo"), -1);
  assert.ok(!real.includes(SELO_EXEMPLO));
});

test("tipo · local numa linha (o tipo pelo rótulo da casa)", () => {
  const html = cartao(completo());
  // Asserção alterada (Pista 3, conformidade com o mockup e ESPECIFICACAO-E1358 item 3, 09/12): antes
  // "Apartamento · Santa Mônica, Uberlândia - MG"; agora o ícone da casa e "Apartamento em Santa Mônica, Uberlândia - MG".
  assert.match(html, /data-testid="cartao-tipo-local"[^>]*>(<svg[^>]*><\/svg>)?<span[^>]*>Apartamento em Santa Mônica, Uberlândia - MG<\/span>/);
});

test("preço: o total da função existente (totalDoCartao), a negrito, com quartos e banheiros à direita; caução fora", () => {
  for (const meses of [undefined, 3, 6]) {
    const p = completo();
    const html = cartao(p, { periodMonths: meses });
    const esperado = formatBRL(totalDoCartao(p, meses).valor);
    const valor = html.match(/data-testid="cartao-preco-total"[^>]*>([^<]+)</)?.[1] ?? "";
    assert.ok(valor.startsWith(esperado), `meses=${meses}: ${valor} ≠ ${esperado}`);
    assert.match(html, /<strong[^>]*data-testid="cartao-preco-total"/);
    assert.match(html, /data-testid="cartao-quartos-banheiros"[^>]*>2 quartos · 2 banheiros</);
  }
  // Uma caução enorme não mexe no preço do cartão.
  const comCaucao = completo({ securityDeposit: 99999, depositMonths: 9 } as Partial<Property>);
  const v1 = cartao(completo()).match(/data-testid="cartao-preco-total"[^>]*>([^<]+)</)?.[1];
  const v2 = cartao(comCaucao).match(/data-testid="cartao-preco-total"[^>]*>([^<]+)</)?.[1];
  assert.equal(v2, v1);
  const fonte = ler("components/property-card.tsx");
  assert.doesNotMatch(fonte, /cau[cç][aã]o|deposit|garantia/i, "o cartão não lê caução");
  assert.doesNotMatch(fonte, /calcularTudoIncluido|precoDoImovel|\*\s*meses/, "sem cálculo de preço novo no cartão");
});

test("fora do cartão: total repetido, '+ limpezas' e a caixa Comparar", () => {
  const html = cartao(completo(), { periodMonths: 3 });
  for (const t of ["cartao-total-linha", "cartao-total-estadia", "cartao-limpezas-unicas", "cartao-aviso"]) assert.equal(pos(html, t), -1, t);
  // Asserção alterada (E1389, 10/12 — decisão do Gerente sobre os mockups aprovados pelo Daniel): o "Comparar" voltou como
  // pílula SOBRE a foto (camada da foto, fora do link); nada dele no corpo de texto do cartão.
  assert.ok(pos(html, "marcar-comparar") > html.lastIndexOf("</a>"), "a pílula Comparar fora do link");
  assert.ok(pos(html, "cartao-comparar-area") > html.lastIndexOf("</a>"), "na camada da foto");
  assert.doesNotMatch(html, /limpez/i);
  assert.equal(html.split(formatBRL(totalDoCartao(completo(), 3).valor)).length - 1, 1, "o total aparece uma vez só");
  assert.doesNotMatch(ler("app/(public)/buscar/search-client.tsx"), /marcar-comparar/);
});

test("fotos: mosaico 1 grande + 2 com 3 fotos ou mais; com 2, o mosaico de 2; sobre a foto só nível e coração", () => {
  const p = completo({ nivel: "conforto" } as Partial<Property>);
  const html = cartao(p);
  assert.ok(pos(html, "cartao-mosaico") >= 0);
  const mosaico = html.slice(pos(html, "cartao-mosaico"), pos(html, "cartao-texto"));
  assert.equal((mosaico.match(/<img /g) ?? []).length, 3, "3 fotos no mosaico");
  assert.ok(pos(html, "card-nivel") >= 0, "o nível sobre a foto");
  for (const t of ["selos-simbolos", "selo-pets", "selo-preco-justo", "cartao-negocia"]) assert.equal(pos(html, t), -1, `${t} sobre a foto`);
  assert.ok(pos(html, "favorito") >= 0, "o coração");
  // Asserção alterada (E1389, 10/12 — decisão do Gerente): sobre a foto o nível, o coração e a pílula Comparar; mais nada.
  const camadas = [...html.matchAll(/class="[^"]*\babsolute\b[^"]*" data-testid="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(camadas.filter((t) => t !== "selos-foto").sort(), ["cartao-comparar-area", "marcar-comparar"], "camadas sobre a foto além dos selos (a área e a pílula)");
  const dois = cartao(completo({ photos: p.photos.slice(0, 2) }));
  // Asserção alterada (E1358 reaberto, 09/12): decisão directa do Daniel — o cartão novo vale para todos; com 2 fotos é o
  // mosaico de 2 (1 grande + 1 ao lado), não o carrossel.
  assert.match(dois, /data-testid="cartao-mosaico" data-fotos-mosaico="2"/);
  assert.ok(pos(dois, "cartao-foto") >= 0);
});

test("fotos: só o primeiro cartão carrega com prioridade; tamanhos por largura", () => {
  const primeiro = cartao(completo(), { prioridade: true });
  const outro = cartao(completo());
  assert.ok(primeiro.includes('data-priority="1"'));
  assert.ok(!outro.includes('data-priority="1"'));
  assert.match(outro, /<img [^>]*sizes="[^"]*\d+px\)[^"]*"/, "sizes por largura");
  const busca = ler("app/(public)/buscar/search-client.tsx");
  assert.match(busca, /prioridade=\{i === 0\}/, "na busca, só o primeiro cartão");
});

test("os cartões da mesma fila ficam com a própria altura (sem esticar)", () => {
  const busca = ler("app/(public)/buscar/search-client.tsx");
  const grades = busca.match(/data-testid="grade-(resultados|nao-medidos)"/g) ?? [];
  assert.equal(grades.length, 2);
  assert.doesNotMatch(busca, /auto-rows-fr/);
  for (const m of busca.matchAll(/className="([^"]*)" data-testid="grade-(?:resultados|nao-medidos)"/g)) assert.match(m[1], /\bitems-start\b/);
  // O invólucro e o link do cartão não esticam (as fotos do mosaico usam h-full DENTRO da caixa 4:3, e isso não conta).
  const html = cartao(completo());
  const involucro = html.match(/<div class="([^"]*)" data-testid="cartao-imovel"/)?.[1] ?? "";
  const link = html.match(/data-testid="cartao-imovel"><a [^>]*class="([^"]*)"/)?.[1] ?? "";
  assert.ok(involucro && link, "invólucro e link do cartão");
  for (const c of [involucro, link]) assert.doesNotMatch(c, /\bh-full\b|\bflex-1\b/, "o cartão não estica");
  assert.doesNotMatch(busca.slice(busca.indexOf('data-testid="grade-resultados"')), /"flex h-full flex-col/);
});

test("/comparar continua alcançável a partir da página do anúncio", () => {
  const det = ler("app/(public)/imoveis/[id]/property-detail.tsx");
  assert.match(det, /<CompararNoAnuncio\b[^>]*propertyId=\{property\.id\}/);
  const comp = ler("components/property/comparar-no-anuncio.tsx");
  assert.match(comp, /hrefComparar\(/);
  assert.match(comp, /alternarSelecao\(/);
});

test("filtros: Pets com interruptor rápido na fila; NF, internet e ruído em 'Mais filtros' com os mesmos parâmetros", () => {
  const barra = ler("components/busca/barra-pilulas.tsx");
  assert.match(barra, /data-testid="pilula-pets"/);
  assert.match(barra, /petsOnly: !f\.petsOnly/);
  // Decisão do Gerente (09/12), como na ESPECIFICACAO-E1358: o controlo é o interruptor "Pets" na fila dos filtros rápidos;
  // o chip do cartão continua "Aceita pets" (só leitura).
  // Asserção alterada (E1390, 10/12): na barra à FF o "Pets" é um interruptor de verdade (role="switch", aria-checked) na
  // linha de controles, entre "Quartos e banheiros" e a busca guardada.
  const iPets = barra.indexOf('data-testid="pilula-pets"');
  const pets = barra.slice(barra.lastIndexOf("<button", iPets), barra.indexOf("</button>", iPets));
  assert.match(pets, /role="switch"/);
  assert.match(pets, /aria-checked=\{!!f\.petsOnly\}/);
  assert.match(pets, />\s*Pets\s*</);
  const ate = barra.slice(barra.indexOf('data-testid="linha-controles"'), iPets);
  assert.ok(ate.length > 0 && ate.includes('data-testid="pilula-quartos"'), "o interruptor fica na linha de controles, depois de Quartos e banheiros");
  assert.match(cartao(completo()), /data-chip="pets"[^>]*>[\s\S]*?Aceita pets<\/li>/);
  const folha = ler("components/busca/painel-filtros-celular.tsx");
  for (const t of ["faceta-nota", "faceta-silencioso", "faceta-internet-"]) assert.ok(folha.includes(t), t);
  const busca = ler("app/(public)/buscar/search-client.tsx");
  for (const re of [/put\("pet", petsOnly, "1"\)/, /put\("silencioso", silenciosoOnly, "1"\)/, /filtroInternetNaUrl\(params, \{ internetMin, soInternetMedida \}\)/, /put\("nota", invoiceOnly, "1"\)/]) assert.match(busca, re);
  // O cartão recebe os filtros especiais ativos (para acender o chip).
  assert.match(busca, /filtrosAtivos=\{filtrosDoCartao\}/);
});

test("textos aprovados pelo coordenador (08/12): chips com 'Garagem' no lugar de 'Vaga'", async () => {
  const { TEXTO_CHIP } = await import("../lib/cartao-chips.ts");
  assert.deepEqual(
    // Asserção alterada (decisão do Gerente, 09/12): a internet medida em "Mb", como no mockup e na especificação.
    { nota: TEXTO_CHIP.nota, internet: TEXTO_CHIP.internet, medida: TEXTO_CHIP.internetMedida(312.4), silencioso: TEXTO_CHIP.silencioso, pets: TEXTO_CHIP.pets, garagem: TEXTO_CHIP.garagem, lavar: TEXTO_CHIP.lavar },
    { nota: "Emite NF", internet: "Internet", medida: "Internet 312 Mb", silencioso: "Silencioso", pets: "Aceita pets", garagem: "Garagem", lavar: "Lavanderia" },
  );
  const html = cartao(completo({ emiteNotaDono: false }));
  // Asserção alterada (Pista 3, conformidade com o mockup, 09/12): o chip leva o ícone antes do texto.
  assert.match(html, /data-chip="garagem"[^>]*>(<svg[^>]*><\/svg>)?Garagem</);
  assert.doesNotMatch(html, />Vaga</);
});

/**
 * Decisão do coordenador (08/12): o " aprox." aparece SEMPRE que o total é aproximado, qualquer que seja a parte
 * estimada. Um caso por parte estimada: as partes são as linhas `estimativa: true` do total do mês (precos.ts). Uma
 * parte estimada nova sem caso aqui derruba a trava.
 */
const PARTES_ESTIMADAS: Record<string, Partial<Property>> = {
  contas: { utilitiesMode: "fixed", utilitiesEstimate: 280 } as Partial<Property>,
};
const SEM_ESTIMATIVA = { utilitiesMode: "real", utilitiesEstimate: null } as unknown as Partial<Property>;
const rotulo = (html: string) => html.match(/data-testid="cartao-preco-rotulo"[^>]*>([\s\S]*?)<\/span>/)?.[1].replace(/<!-- -->/g, "") ?? "";

test("'aprox.': as partes estimadas do total são exatamente as que têm caso nesta trava", () => {
  const fonte = ler("lib/precos.ts");
  const chaves = [...fonte.matchAll(/chave: "([a-z_]+)"[^}]*estimativa: true/g)].map((m) => m[1]).sort();
  assert.deepEqual(chaves, Object.keys(PARTES_ESTIMADAS).sort(), "parte estimada nova no total: acrescente o caso dela aqui");
});

test("'aprox.': com qualquer parte estimada, o rótulo ganha ' aprox.'; sem nenhuma, não ganha; singular 'por 1 mês'", () => {
  for (const [parte, campos] of Object.entries(PARTES_ESTIMADAS)) {
    for (const [meses, esperado] of [[1, "por 1 mês aprox."], [6, "por 6 meses aprox."]] as const) {
      const p = completo({ ...SEM_ESTIMATIVA, condoFee: 0, limpezaEstadia: null, ...campos } as Partial<Property>);
      assert.equal(totalDoCartao(p, meses).aprox, true, `${parte}: o total é aproximado`);
      assert.equal(rotulo(cartao(p, { periodMonths: meses })), esperado, `${parte}, ${meses} mês(es)`);
    }
  }
  for (const [meses, esperado] of [[1, "por 1 mês"], [6, "por 6 meses"]] as const) {
    const p = completo({ ...SEM_ESTIMATIVA, condoFee: 450 } as Partial<Property>);
    assert.equal(totalDoCartao(p, meses).aprox, false, "sem parte estimada, o total é exato");
    assert.equal(rotulo(cartao(p, { periodMonths: meses })), esperado);
  }
});

// Pista 3 (veredito de 09/12, passada de conformidade com busca-card-ff-mobile/desktop.webp e ESPECIFICACAO-E1358):
// o cartão é uma caixa branca de cantos redondos (a borda da casa no lugar da sombra: Prompt 45 proíbe sombra em src/); a
// linha de tipo/local leva o ícone da casa e lê "Apartamento em Santa Mônica, Uberlândia" (+ " - MG" da linhaLocalizacao,
// E101); cada chip é ícone + texto (nunca texto sem ícone nem o contrário).
test("conformidade com o mockup: caixa branca, linha de tipo/local com ícone e 'em', chips com ícone e texto", () => {
  const html = cartao(completo({ emiteNotaDono: false }));
  const caixa = html.match(/class="([^"]*)" data-testid="cartao-imovel"/)?.[1] ?? "";
  for (const c of ["bg-white", "rounded-xl", "border", "border-line", "p-3"]) assert.ok(caixa.split(" ").includes(c), `caixa sem ${c}: ${caixa}`);
  const local = html.slice(pos(html, "cartao-tipo-local"), html.indexOf("</p>", pos(html, "cartao-tipo-local")));
  assert.match(local, /data-icone="House"/);
  assert.match(local, />Apartamento em Santa Mônica, Uberlândia - MG</);
  assert.doesNotMatch(local, /·/);
  const ICONE = { nota: "ReceiptText", internet: "Wifi", silencioso: "Moon", pets: "PawPrint", garagem: "Car", lavar: "WashingMachine" };
  const chipsHtml = [...cartao(completo()).matchAll(/<li[^>]*data-chip="(\w+)"[^>]*>([\s\S]*?)<\/li>/g)];
  assert.equal(chipsHtml.length, 4);
  for (const [, id, dentro] of chipsHtml) {
    // Pista 3 (mordida de 1384ffd4e): o chip de pets também leva o seu ícone (PawPrint), sem exceção.
    assert.match(dentro, new RegExp(`data-icone="${ICONE[id as keyof typeof ICONE]}"`), `chip ${id} sem ícone`);
    assert.match(dentro.replace(/<[^>]+>/g, ""), /\S{3,}/, `chip ${id} sem texto`);
  }
  assert.match(cartao(completo({ emiteNotaDono: false, parkingSpots: 1 })), /data-chip="garagem"[^>]*>[\s\S]*?data-icone="Car"/);
  // Pista 3 (mordida de 1384ffd4e): o ícone da casa é decorativo (aria-hidden); o chip apagado é cinza preenchido (mockup)
  // e o chip aceso pelo filtro é verde (ESPECIFICACAO-E1358: "com o filtro ativo, o chip correspondente fica verde").
  assert.match(local, /data-icone="House" aria-hidden="true"/);
  const classeChip = (h: string, id: string) => h.match(new RegExp(`<li class="([^"]*)"[^>]*data-chip="${id}"`))?.[1]?.split(" ") ?? [];
  const aceso = cartao(completo(), { filtrosAtivos: { pets: true } });
  for (const c of ["bg-forest", "text-white"]) assert.ok(classeChip(aceso, "pets").includes(c), `chip aceso sem ${c}`);
  for (const c of ["bg-surface-2", "text-ink"]) assert.ok(classeChip(aceso, "internet").includes(c), `chip apagado sem ${c}`);
});

// Pista 3 (mordida de 1384ffd4e, cura do Canal): o esqueleto dos favoritos tem a MESMA caixa do cartão (borda, recuo e
// cantos lidos do próprio PropertyCard) — sem ela a página salta quando os cartões chegam.
test("esqueleto do cartão (favoritos) com a caixa do cartão", () => {
  const caixa = (ler("components/property-card.tsx").match(/<div className="([^"]+)" data-testid="cartao-imovel">/)?.[1] ?? "").split(" ").filter((c) => /^(rounded|border|p-|px-|py-|bg-white$)/.test(c));
  assert.ok(caixa.length >= 4, `a caixa do cartão foi lida: ${caixa}`);
  const esq = ler("components/ui/skeleton.tsx");
  const classes = (esq.slice(esq.indexOf("export function SkeletonCartao")).match(/<div aria-hidden className="([^"]+)" data-testid="skeleton-cartao">/)?.[1] ?? "").split(" ");
  for (const c of caixa) assert.ok(classes.includes(c), `o esqueleto não tem ${c} como o cartão`);
});
