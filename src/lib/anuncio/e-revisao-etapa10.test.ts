/* Roda: node --test src/lib/anuncio/e-revisao-etapa10.test.ts
  Etapa 10 do cadastro (Revisão) — pacote de defeitos, decisão do coordenador de 11/12 (sem mudar a ordem das etapas):
  1. "O seu imóvel" no topo: o tipo com "Alterar" (a lista é PROPERTY_TYPES), os dados de base com "Alterar" para a
     etapa onde estão, e o aviso das fotos (nada muda sem o toque do dono).
  2. Uma só lista do que impede publicar ("Para publicar, falta: {n}", um "Resolver" por item; sem nada: "Tudo pronto
     para publicar") e, separada, "Pode melhorar depois (não impede publicar)"; nenhum item nas duas; o documento uma vez.
  3. A frase partida sai; a frase nova só quando a regra deixa publicar com pendências que não bloqueiam.
  4. O "Não sei" da convenção diz a consequência verdadeira (a regra de hoje: publica; nada confere depois).
  5. Um só botão de guardar: "Salvar e sair"; o principal continua "Publicar anúncio".
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { PROPERTY_TYPES } from "../amenities.ts";
import { fatosDaLinha, prontidaoAnuncio, type FatosAnuncio, type LinhaAnuncio } from "./prontidao.ts";
import { ETAPA } from "./etapas-ids.ts";
import { isEligible } from "../qualification.ts";
import * as R from "./revisao-etapa10.ts";
import { REVISAO } from "../prototipos/cadastro/textos.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(join(process.cwd(), p), "utf8"));
const NOVO = "src/app/(dashboard)/dashboard/imoveis/novo";
const REVISAR = `${NOVO}/etapa-revisar.tsx`;
const PAGINA = `${NOVO}/page.tsx`;
const CONVENCAO = `${NOVO}/declaracoes-passo10.tsx`;
const VISTA = "src/components/cadastro-v2/etapa-revisao.tsx";

const LINHA: LinhaAnuncio = {
  title: "Apto 2 quartos no Santa Mônica",
  address: "Rua Saraiva",
  city: "Uberlândia",
  bathrooms: 1,
  area_m2: 65,
  min_period_days: 30,
  monthly_price: 2900,
  garantias_aceitas: ["caucao_avista"],
  ownership_type: "own",
  sublease_authorized: true,
  description: "x".repeat(219),
  ready_to_live_badge: false,
  video_url: null,
};
const completo = (): FatosAnuncio => fatosDaLinha(LINHA, 8, "approved");

// ── 1. "O seu imóvel" ──

test("1: a lista de tipos do 'Alterar' é a de PROPERTY_TYPES (a mesma referência, 9 tipos hoje)", () => {
  assert.equal(R.TIPOS_DA_REVISAO, PROPERTY_TYPES);
  assert.equal(R.TIPOS_DA_REVISAO.length, 9);
  for (const t of PROPERTY_TYPES) assert.ok(R.TIPO_NO_AVISO[t.value], `aviso sem nome para ${t.value}`);
  const revisar = ler(REVISAR);
  assert.match(revisar, /TIPOS_DA_REVISAO\.map\(/, "a lista do 'Alterar' lê a fonte única");
  assert.doesNotMatch(revisar, /value:\s*"apartamento"/, "sem cópia da lista de tipos");
});

test("1: o aviso das fotos só quando sugerem OUTRO tipo, e nas palavras do coordenador", () => {
  assert.equal(R.avisoTipoDasFotos("apartamento", "casa"), "As fotos parecem de uma casa. Confira o tipo.");
  assert.equal(R.avisoTipoDasFotos("casa", "casa"), null);
  assert.equal(R.avisoTipoDasFotos("apartamento", null), null);
  assert.equal(R.avisoTipoDasFotos("", "casa"), null, "tipo vazio: a foto já preenche (W-3), sem aviso");
  assert.equal(R.avisoTipoDasFotos("apartamento", "castelo"), null, "tipo fora da fonte única: nada");
});

test("1: os dados de base, cada um com a etapa onde está", () => {
  const l = R.linhasDoImovel({ bairro: "Centro", cidade: "Uberlândia", quartos: "2", camas: 3, banheiros: "1", pessoas: "4", mobiliado: true });
  assert.deepEqual(
    l.map((x) => [x.chave, x.valor, x.etapa]),
    [
      ["endereco", "Centro, Uberlândia", ETAPA.endereco],
      ["quartos", "2", ETAPA.detalhes],
      ["camas", "3", ETAPA.comodidades],
      ["banheiros", "1", ETAPA.detalhes],
      ["pessoas", "4", ETAPA.detalhes],
      ["mobiliado", "Sim", ETAPA.comodidades],
    ],
  );
  const vazio = R.linhasDoImovel({ bairro: "", cidade: "", quartos: "", camas: 0, banheiros: null, pessoas: "", mobiliado: false });
  assert.deepEqual(vazio.map((x) => x.valor), ["Por preencher", "Por preencher", "Por preencher", "Por preencher", "Por preencher", "Não"]);
  assert.equal(R.linhasDoImovel({ bairro: "", cidade: "", quartos: 0, camas: 0, banheiros: 0, pessoas: 0, mobiliado: false })[1].valor, "0", "studio: 0 quartos é dado, não vazio");
  // As camas somam a ficha "o que tem dentro" (quartos × camas × quantidade).
  assert.equal(R.totalDeCamas({ quartos: [{ camas: [{ qtd: 2 }, { qtd: 1 }] }, { camas: [{ qtd: 1 }] }, { camas: [] }] }), 4);
  assert.equal(R.totalDeCamas(null), 0);
});

test("1: a revisão desenha o bloco no topo, com o tipo gravado e um 'Alterar' por dado; mudar o tipo não apaga nada", () => {
  const revisar = ler(REVISAR);
  const iBloco = revisar.indexOf('data-testid="revisao-seu-imovel"');
  const iVista = revisar.indexOf("<RevisaoVista");
  assert.ok(iBloco > 0 && iBloco < iVista, "o bloco vem antes da lista");
  assert.match(revisar, /TITULO_SEU_IMOVEL/);
  assert.match(revisar, /data-testid="revisao-tipo"/);
  assert.match(revisar, /data-testid="revisao-tipo-alterar"/);
  assert.match(revisar, /data-testid=\{`revisao-tipo-opcao-\$\{t\.value\}`\}/);
  assert.match(revisar, /data-testid=\{`revisao-dado-\$\{l\.chave\}`\}/);
  assert.match(revisar, /data-testid=\{`revisao-alterar-\$\{l\.chave\}`\}/);
  assert.match(revisar, /data-testid="revisao-aviso-tipo"/);
  const pagina = ler(PAGINA);
  assert.match(pagina, /onTipo=\{escolherTipo\}[\s\S]{0,40}|tipo=\{propertyType\}/);
  const iRev = pagina.indexOf("<EtapaRevisar");
  const rev = pagina.slice(iRev, pagina.indexOf("/>", pagina.indexOf("chacara=", iRev)));
  assert.match(rev, /onTipo=\{escolherTipo\}/, "o 'Alterar' do tipo usa o mesmo escolher do Passo 1 (nada se apaga)");
  assert.match(rev, /avisoTipo=\{avisoTipoDasFotos\(propertyType, tipoDasFotos\)\}/);
  assert.match(pagina, /setTipoDasFotos\(d\.tipo/, "a leitura das fotos guarda o tipo que viu, sem aplicar");
});

// ── 2. Uma só lista ──

test("2: 'Para publicar, falta: {n}' e 'Tudo pronto para publicar'", () => {
  assert.equal(R.tituloParaPublicar(3), "Para publicar, falta: 3");
  assert.equal(REVISAO.falta(1), "Para publicar, falta: 1");
  assert.equal(REVISAO.falta(12), "Para publicar, falta: 12");
  assert.equal(REVISAO.pronto, "Tudo pronto para publicar");
});

test("2: nenhum item nas duas listas; a matrícula fica só onde impede; o documento uma vez", () => {
  const p = prontidaoAnuncio({ ...completo(), documento: "none", video: false, selo: false, matriculaEnviada: false, matriculaObrigatoria: true } as FatosAnuncio);
  const { impede, depois } = R.listasDaRevisao(p);
  const chavesI = impede.map((i) => i.key);
  const chavesD = depois.map((i) => i.key);
  assert.ok(chavesI.includes("documento"));
  assert.equal(chavesI.filter((k) => k === "documento").length, 1);
  for (const k of chavesD) assert.ok(!chavesI.includes(k), `${k} nas duas listas`);
  assert.equal(new Set(chavesI).size, chavesI.length);
  assert.ok(chavesD.includes("video"));
  // Mesmo que a prontidão traga a chave nas duas (obrigatória e opcional), a revisão mostra uma vez, onde impede.
  const dupla = { ...p, obrigatorios: [...p.obrigatorios, { key: "matricula_atualizada", label: "M", ok: false, etapa: 9 }], opcionais: [...p.opcionais, { key: "matricula_atualizada", label: "M", ok: false, etapa: 9 }] };
  const l2 = R.listasDaRevisao(dupla);
  assert.equal(l2.impede.filter((i) => i.key === "matricula_atualizada").length, 1);
  assert.equal(l2.depois.filter((i) => i.key === "matricula_atualizada").length, 0);
});

test("2: a vista dá um 'Resolver' por item e a secção 'Pode melhorar depois' fica fora dos grupos fechados", () => {
  const vista = ler(VISTA);
  assert.match(vista, /g\.itens\.map\(\(i\) =>[\s\S]{0,400}i\.resolver/, "um Resolver por item");
  assert.match(vista, /data-testid="v2-revisao-depois"/);
  assert.match(vista, /TITULO_PODE_MELHORAR/);
  const revisar = ler(REVISAR);
  assert.doesNotMatch(revisar, /id:\s*"melhorar"/, "o 'Para melhorar' saiu dos grupos fechados (uma lista só)");
  assert.match(revisar, /listasDaRevisao\(/);
  assert.match(revisar, /data-resolver=\{/);
});

// ── 3. A frase ──

test("3: a frase partida sai; a nova só quando a regra deixa publicar com pendências que não bloqueiam", () => {
  // Asserção alterada (mordida da Pista 3, 12/12): a frase recebe o motivo de travado e a contagem do que impede (antes, um
  // "podePublicar" calculado fora, onde um mutante que ignorava o motivo sobrevivia).
  assert.equal(R.fraseDePublicar({ travado: null, impede: 0, naoBloqueiam: 2 }), "Você pode publicar agora. O anúncio entra no ar e você conclui o que falta quando puder.");
  assert.equal(R.fraseDePublicar({ travado: "motivo", impede: 0, naoBloqueiam: 2 }), null);
  assert.equal(R.fraseDePublicar({ travado: null, impede: 0, naoBloqueiam: 0 }), null);
  const tudo = [ler(CONVENCAO), ler(REVISAR), ler(VISTA)].join("\n");
  assert.doesNotMatch(tudo, /Publica com pendência/);
  assert.match(ler(REVISAR), /fraseDePublicar\(/);
  assert.match(ler(VISTA), /data-testid="v2-revisao-frase"/);
});

// ── 4. "Não sei" ──

test("4: o 'Não sei' publica (a regra de hoje) e o texto diz o que a plataforma faz", () => {
  const base: Parameters<typeof isEligible>[0] = { furnished: true, accepts30days: true, iptuOk: true, habitable: true, isOwnerOrAgent: true, hasDocument: true, condoAllows: "unknown" };
  assert.equal(isEligible(base), true, "a regra deixa publicar com 'Não sei'");
  assert.equal(isEligible({ ...base, condoAllows: "no" }), false);
  assert.match(R.TEXTO_CONVENCAO_NAO_SEI, /pode ser publicado/);
  assert.match(R.TEXTO_CONVENCAO_NAO_SEI, /antes de aceitar um morador, confirme com o síndico ou a administradora e atualize esta resposta/);
  const conv = ler(CONVENCAO);
  assert.match(conv, /TEXTO_CONVENCAO_NAO_SEI/);
  const p = prontidaoAnuncio(completo());
  assert.deepEqual(R.listasDaRevisao(p, { convencaoNaoSei: true }).depois.map((i) => i.key).slice(-1), ["convencao"]);
  assert.ok(!R.listasDaRevisao(p).depois.some((i) => i.key === "convencao"));
});

// ── 5. Um botão ──

test("5: um só botão de guardar, 'Salvar e sair'; o principal continua 'Publicar anúncio'", () => {
  assert.equal(R.SALVAR_E_SAIR, "Salvar e sair");
  const revisar = ler(REVISAR);
  const pagina = ler(PAGINA);
  assert.doesNotMatch(revisar + pagina, /Salvar sem publicar/);
  assert.match(revisar, /data-testid="revisao-salvar-e-sair"/);
  assert.equal((revisar.match(/SALVAR_E_SAIR/g) ?? []).length >= 1, true);
  assert.match(pagina, /"Publicar anúncio"/);
});

// ── Pacote 2 do coordenador (11/12): caução e taxa ditas pela fonte; a revisão em três grupos ──

test("P2: a caução no cadastro lê-se da constante (com o 'por bloco'), nunca de texto à mão", async () => {
  const { REGRA_CAUCAO, REGRA_CAUCAO_POR_BLOCO } = await import("../caucao-regra.ts");
  const { TEXTO_CAUCAO_CADASTRO } = await import("./nada-nasce-decidido.ts");
  assert.equal(TEXTO_CAUCAO_CADASTRO, `Caução: ${REGRA_CAUCAO}; ${REGRA_CAUCAO_POR_BLOCO}.`);
  assert.match(REGRA_CAUCAO_POR_BLOCO, /cada bloco do contrato/);
  // Quem desenha a caução no cadastro (Preço, revisão e o protótipo) não escreve percentagem nem teto à mão.
  for (const f of [`${NOVO}/etapa-preco.tsx`, REVISAR, "src/components/cadastro-v2/etapas-6-10.tsx"]) {
    const s = ler(f);
    assert.doesNotMatch(s, /cau[çc][ãa]o[^\n]{0,80}(\d+\s*%|metade|3 vezes|três meses)/i, `${f}: caução escrita à mão`);
  }
  assert.match(ler("src/components/cadastro-v2/etapas-6-10.tsx"), /\{TEXTO_CAUCAO_CADASTRO\}/, "o protótipo diz o mesmo texto");
  assert.match(ler(REVISAR), /\{TEXTO_CAUCAO_CADASTRO\}/);
});

test("P2: a base da taxa vem escrita (aluguel × meses, sem condomínio, contas nem limpeza) e é verdade na conta", async () => {
  const { BASE_DA_TAXA } = await import("../cobranca/bolso.ts");
  const { comissaoSobreContrato } = await import("../cobranca/regra.ts");
  assert.equal(BASE_DA_TAXA, "A taxa da Viva é calculada sobre o aluguel vezes os meses do contrato, sem condomínio, contas nem limpeza.");
  // A conta só recebe o aluguel e os meses: 3.000 × 4 × 12% = 1.440.
  assert.equal(comissaoSobreContrato(3000, 4, 0.12), 1440);
  assert.match(ler("src/components/precos/simulador-bolso.tsx"), /\{BASE_DA_TAXA\}/, "no Preço (real e protótipo)");
  assert.match(ler(REVISAR), /\{BASE_DA_TAXA\}/, "e na revisão");
  assert.match(ler(REVISAR), /data-testid="revisao-caucao-taxa"/);
});

test("P2: a revisão em três grupos — o que bloqueia (com o padrão mínimo), o que limita o alcance, o que fica para depois", () => {
  const p = prontidaoAnuncio({ ...completo(), documento: "none", confortoFaltam: 3, video: false, selo: false } as FatosAnuncio);
  const l = R.listasDaRevisao(p);
  assert.ok(l.impede.some((i) => i.key === "conforto"), "o padrão mínimo está no que bloqueia");
  // A regra de hoje (servidor e banco, 0056): sem o documento aprovado não se publica — fica no que bloqueia.
  assert.ok(l.impede.some((i) => i.key === "documento"));
  assert.deepEqual(l.alcance, []);
  assert.equal(R.TITULO_ALCANCE_LIMITADO, "Publica, mas com alcance limitado");
  // O grupo do meio recebe as chaves de ITENS_QUE_LIMITAM_ALCANCE (vazio hoje), sem repetir nos outros dois.
  const com = R.listasDaRevisao(p, { limitamAlcance: ["documento"] });
  assert.deepEqual(com.alcance.map((i) => i.key), ["documento"]);
  assert.ok(!com.impede.some((i) => i.key === "documento"));
  assert.deepEqual([...R.ITENS_QUE_LIMITAM_ALCANCE], []);
  const vista = ler(VISTA);
  assert.match(vista, /data-testid="v2-revisao-alcance"/);
  assert.match(vista, /TITULO_ALCANCE_LIMITADO/);
  assert.match(ler(REVISAR), /alcance=\{/);
});

// ── Mordida da Pista 3 (12/12): três mutantes sobreviventes ──

test("M1: a frase de publicar respeita o motivo de travado (nunca 'pode publicar' com o botão travado)", () => {
  const F = "Você pode publicar agora. O anúncio entra no ar e você conclui o que falta quando puder.";
  assert.equal(R.fraseDePublicar({ travado: null, impede: 0, naoBloqueiam: 2 }), F);
  assert.equal(R.fraseDePublicar({ travado: "Falta aceitar o termo da IA.", impede: 0, naoBloqueiam: 2 }), null, "travado: sem a frase");
  assert.equal(R.fraseDePublicar({ travado: null, impede: 1, naoBloqueiam: 2 }), null, "com o que impede: sem a frase");
  assert.equal(R.fraseDePublicar({ travado: null, impede: 0, naoBloqueiam: 0 }), null, "nada para depois: sem a frase");
  // A revisão passa o motivo REAL do botão (o mesmo do rodapé), a contagem do que impede e a do que fica para depois.
  assert.match(ler(REVISAR), /fraseDePublicar\(\{ travado: p\.motivoTravado, impede: impede\.length, naoBloqueiam: depois\.length \}\)/);
});

test("M2: o 'Alterar' de cada dado leva à etapa E à parte certa (camas na 5.1, mobiliado na 5.3)", () => {
  const l = R.linhasDoImovel({ bairro: "Centro", cidade: "Uberlândia", quartos: "2", camas: 3, banheiros: "1", pessoas: "4", mobiliado: true });
  assert.deepEqual(
    l.map((x) => [x.chave, x.etapa, x.parte ?? null]),
    [
      ["endereco", ETAPA.endereco, null],
      ["quartos", ETAPA.detalhes, null],
      ["camas", ETAPA.comodidades, 1],
      ["banheiros", ETAPA.detalhes, null],
      ["pessoas", ETAPA.detalhes, null],
      ["mobiliado", ETAPA.comodidades, 3],
    ],
  );
  const pagina = ler(PAGINA);
  // O toque leva a parte até ao irPara, e o irPara entra nas Comodidades por ela.
  assert.match(pagina, /onAlterar=\{\(l\) => irPara\(l\.etapa, l\.parte\)\}/);
  const irPara = pagina.slice(pagina.indexOf("function irPara("), pagina.indexOf("const [iaEstado, setIaEstado]"));
  assert.match(irPara, /if \(i === ETAPA\.comodidades\) setParteComodidades\(parteAoEntrar\(parte\)\);/);
  assert.match(ler(REVISAR), /onClick=\{\(\) => p\.onAlterar\(l\)\}/);
});

test("M3: o 'Resolver' de um item do próprio passo 10 não sobe ao topo; ir a outra etapa sobe", () => {
  assert.equal(R.sobeAoTopo(ETAPA.revisao, ETAPA.revisao), false, "Resolver do passo 10, estando nele: desce ao bloco");
  assert.equal(R.sobeAoTopo(ETAPA.fotos, ETAPA.revisao), true, "Resolver de outro passo: sobe ao topo da etapa nova");
  assert.equal(R.sobeAoTopo(ETAPA.revisao, ETAPA.disponibilidade), true, "Continuar até à revisão: começa no topo");
  assert.equal(R.sobeAoTopo(ETAPA.fotos, ETAPA.fotos), true);
  const pagina = ler(PAGINA);
  const irPara = pagina.slice(pagina.indexOf("function irPara("), pagina.indexOf("const [iaEstado, setIaEstado]"));
  assert.match(irPara, /if \(typeof window !== "undefined" && sobeAoTopo\(i, step\)\) window\.scrollTo\(\{ top: 0, behavior: "smooth" \}\);/);
  assert.equal((irPara.match(/scrollTo/g) ?? []).length, 1, "um só scrollTo no irPara, guardado pela regra");
});
