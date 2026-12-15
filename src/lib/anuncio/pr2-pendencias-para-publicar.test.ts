/* Roda: node --test src/lib/anuncio/pr2-pendencias-para-publicar.test.ts
  PR 2 (ORDEM-DUET-1903 e 1933; Canal: resposta-coordenador-04-12-cadastro-seo W-2/W-4 e resposta-coordenador-04-12-e1331-cartao).
  E1323 — uma função (pendenciasParaPublicar; o ajudante só-de-respostas do 4363 dobra-se nela) devolve o que falta para publicar, agrupado por etapa: a MESMA
          lista do Passo 10; cada etapa mostra "Para publicar, falta:" junto do Continuar; avançar segue livre (o
          Endereço segue a travar); o índice marca as etapas com pendência.
  E1324 — a identidade não é condição para publicar enquanto a Certta está desligada: uma constante no Passo 1 e na
          revisão; um leitor do servidor com quatro estados; o cliente não adivinha.
  E1331 — o cartão do rascunho em Meus imóveis (título ou "Rascunho sem título", capa ou "Sem fotos ainda", barra,
          "Faltam N itens…", "Continuar editando" para a 1.ª etapa com pendência; sem nomes de itens; sem zeros como
          dados) e os cartões de Meus imóveis / Início com contagem e percentagem da mesma função.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { fatosDaLinha, fraseDaPendencia, prontidaoAnuncio, type FatosAnuncio, type LinhaAnuncio } from "./prontidao.ts";
import { conferenciaAssistente, etapaDoItemProntidao, faltamNaConferencia, ETAPAS_ASSISTENTE } from "./assistente-dez-etapas.ts";
import { indicePassos } from "./indice-passos.ts";
import { pendenciasParaPublicar } from "./pendencias-para-publicar.ts";
import * as N from "./nada-nasce-decidido.ts";
import { hrefContinuarRascunho, mostrarPrecoNoCartao, SEM_FOTOS_AINDA, textoFaltamItens, tituloDoCartao, TITULO_RASCUNHO_SEM_TITULO } from "./cartao-rascunho.ts";
import { travasDePublicacao } from "./travas-publicacao.ts";
import { IDENTIDADE_OPCIONAL, ROTULO_SITUACAO_IDENTIDADE, situacaoIdentidade } from "../identidade/situacao.ts";
import { PARA_PUBLICAR_FALTA } from "../cadastro-v2/moldura.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(join(process.cwd(), p), "utf8"));
const NOVO = "src/app/(dashboard)/dashboard/imoveis/novo";
const MEUS = "src/app/(dashboard)/dashboard/imoveis/imoveis-client.tsx";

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
/** O rascunho da prova (7%): nada além do tipo — sem fotos, preço, título, quartos. */
const quaseVazio = (): FatosAnuncio => ({
  ...completo(),
  enderecoOk: false,
  detalhesOk: false,
  periodoOk: false,
  fotos: 0,
  titulo: "",
  preco: 0,
  descricao: "",
  documento: "none",
  qualificacaoOk: false,
  confortoFaltam: 3,
  tipoEntradaOk: false,
  internetOk: false,
});
const CASOS: [string, FatosAnuncio][] = [
  ["completo", completo()],
  ["quase vazio", quaseVazio()],
  ["só fotos e preço", { ...completo(), fotos: 3, preco: 0 }],
  ["só revisão", { ...completo(), documento: "none", qualificacaoOk: false }],
  ["conforto e internet", { ...completo(), confortoFaltam: 2, internetOk: false, tipoEntradaOk: false }],
];

/* ── E1323 ─────────────────────────────────────────────────────────────────────────────────────────────────────── */

test("A1 a soma das listas por etapa é a lista do Passo 10 (itens, ordem e contagem)", () => {
  for (const [nome, f] of CASOS) {
    const p = prontidaoAnuncio(f);
    const pend = pendenciasParaPublicar(p);
    const conf = conferenciaAssistente(p);
    const doPasso10 = [...conf.itens.flatMap((i) => i.faltam), ...conf.pendentesNaRevisao];
    const somadas = pend.etapas.flatMap((e) => e.faltam);
    assert.deepEqual(somadas, doPasso10, `${nome}: a soma das etapas é a lista do Passo 10`);
    assert.equal(pend.total, somadas.length, `${nome}: o total é a soma`);
    assert.equal(pend.total, faltamNaConferencia(conf), `${nome}: o total é a conta do Passo 10`);
    assert.deepEqual([...somadas].sort(), [...p.faltam].sort(), `${nome}: os mesmos itens da prontidão`);
    assert.equal(pend.pct, p.pct, `${nome}: a percentagem é a da prontidão`);
    assert.equal(pend.podePublicar, p.podePublicar);
  }
});

test("A2 dez etapas, na ordem do assistente; cada item na etapa onde se resolve", () => {
  const p = prontidaoAnuncio(quaseVazio());
  const pend = pendenciasParaPublicar(p);
  assert.deepEqual(pend.etapas.map((e) => e.n), ETAPAS_ASSISTENTE.map((e) => e.n));
  assert.deepEqual(pend.etapas.map((e) => e.titulo), ETAPAS_ASSISTENTE.map((e) => e.titulo));
  for (const item of p.obrigatorios.filter((o) => !o.ok)) {
    const texto = fraseDaPendencia(item);
    const n = etapaDoItemProntidao(item.key).n;
    assert.ok(pend.etapas[n - 1].faltam.includes(texto), `${item.key} na etapa ${n}`);
  }
  // MUDANÇA DECLARADA (E1328, decisão do coordenador de 06/12): a frase diz quantas faltam e o mínimo.
  // Asserção alterada (E1436 fatia 1, 11/12): as fotos são o Passo 3.
  assert.ok(pend.etapas[2].faltam.includes("Mais 8 fotos (mínimo 8)"), "as fotos no Passo 3");
});

test("A3 a primeira etapa com pendência (1..10), ou null quando nada falta", () => {
  assert.equal(pendenciasParaPublicar(prontidaoAnuncio(completo())).primeiraEtapa, null);
  assert.equal(pendenciasParaPublicar(prontidaoAnuncio(quaseVazio())).primeiraEtapa, 2);
  // Asserção alterada (E1436 fatia 1, 11/12): preço é o Passo 6; o documento mora no Passo 9 (Documentos e confiança).
  assert.equal(pendenciasParaPublicar(prontidaoAnuncio({ ...completo(), preco: 0 })).primeiraEtapa, 6);
  assert.equal(pendenciasParaPublicar(prontidaoAnuncio({ ...completo(), documento: "none" })).primeiraEtapa, 9);
});

test("A4 uma fonte: a lista do Passo 10 sai de pendenciasParaPublicar", () => {
  const f = ler("src/lib/anuncio/assistente-dez-etapas.ts");
  const corpo = f.slice(f.indexOf("export function conferenciaAssistente"), f.indexOf("export function faltamNaConferencia"));
  assert.match(corpo, /pendenciasParaPublicar\(p\)/, "a conferência lê da função única");
  assert.doesNotMatch(corpo, /p\.obrigatorios/, "a conferência não varre os obrigatórios por conta própria");
});

// E1328 (Cadastro v2, etapa C), mudança declarada: "Para publicar, falta:" deixa a linha do rodapé e passa à caixa da
// moldura nova (ParaPublicarFalta, a mesma do protótipo aprovado), no fim do passo, logo acima do rodapé.
test("A5 cada etapa mostra 'Para publicar, falta:' junto do Continuar, com os itens dessa etapa", () => {
  const caixa = ler("src/components/cadastro-v2/para-publicar-falta.tsx");
  assert.match(caixa, /data-testid="v2-para-publicar-falta"/);
  assert.match(caixa, /\{PARA_PUBLICAR_FALTA\}/);
  assert.equal(PARA_PUBLICAR_FALTA, "Para publicar, falta:");
  const pagina = ler(`${NOVO}/page.tsx`);
  assert.match(pagina, /const pendencias = pendenciasParaPublicar\(prontidao\);/);
  assert.match(pagina, /const faltaAqui = pendencias\.etapas\[pos\]\?\.faltam \?\? \[\];/);
  assert.match(pagina, /<ParaPublicarFalta itens=\{faltaAqui\} \/>/);
});

test("A6 avançar segue livre (só o Endereço trava; a pendência de publicar não desabilita o Continuar)", () => {
  const pagina = ler(`${NOVO}/page.tsx`);
  // E1328 (etapa C), mudança declarada: o Continuar é um <Button> no rodapé da moldura nova (RodapeCadastro).
  const rod = pagina.slice(pagina.indexOf("<RodapeCadastro"), pagina.indexOf('data-testid="publicar-anuncio"'));
  assert.match(rod, /onClick=\{avancarEtapa\}/);
  assert.doesNotMatch(rod, /disabled=\{[^}]*(pendencias|faltaAqui)/, "a pendência de publicar não desabilita o Continuar");
  assert.match(pagina, /function validarEtapa\(/);
  assert.match(pagina, /const faltaNoPasso = Object\.values\(validarEtapa\(step\)\);/);
});

test("A7 o índice marca as etapas com pendência (a mesma lista)", () => {
  const p = prontidaoAnuncio(quaseVazio());
  const pend = pendenciasParaPublicar(p);
  const ind = indicePassos(conferenciaAssistente(p), 0, 0);
  for (const e of pend.etapas) {
    if (e.n === 1) continue;
    assert.equal(ind[e.n - 1].estado === "falta", e.faltam.length > 0, `passo ${e.n}`);
    assert.deepEqual(ind[e.n - 1].faltam, e.faltam, `passo ${e.n}: os mesmos itens`);
  }
});


/* ── A dobra (ORDEM-DUET-1933): o ajudante só-de-respostas do 4363 vive dentro da função única ───────────────────── */

const PEDIDO_VAZIO = { ownershipType: null, availableFrom: null, utilitiesMode: null, utilitiesEstimate: null };
const PEDIDO_CHEIO = { ownershipType: "own", availableFrom: "2026-12-05", utilitiesMode: "real", utilitiesEstimate: null };

test("F1 com as respostas, a função julga-as e põe cada falta na sua etapa (consumo 6, disponibilidade 7, operação 9 — E1436)", () => {
  const pend = pendenciasParaPublicar({ fatos: completo(), respostas: { jaPublicado: false, pedido: PEDIDO_VAZIO, rascunho: null } });
  assert.deepEqual(pend.respostas, ["operacao", "disponibilidade", "consumo"]);
  // Asserção alterada (E1436 fatia 1, 11/12): consumo no preço (6), disponibilidade (7), quem opera em Documentos (9).
  assert.ok(pend.etapas[5].faltam.some((t) => t.startsWith(N.ROTULO_FALTA_CONSUMO)), "consumo no Passo 6");
  assert.ok(pend.etapas[6].faltam.some((t) => t.startsWith(N.ROTULO_FALTA_DISPONIBILIDADE)), "disponibilidade no Passo 7");
  assert.ok(pend.etapas[8].faltam.some((t) => t.startsWith(N.ROTULO_FALTA_OPERACAO)), "operação no Passo 9");
  assert.equal(pend.podePublicar, false);
  assert.equal(pend.primeiraEtapa, 6);
  const cheio = pendenciasParaPublicar({ fatos: completo(), respostas: { jaPublicado: false, pedido: PEDIDO_CHEIO, rascunho: null } });
  assert.deepEqual(cheio.respostas, []);
  assert.equal(cheio.podePublicar, true);
  assert.deepEqual(pendenciasParaPublicar({ fatos: completo(), respostas: { jaPublicado: true, pedido: PEDIDO_VAZIO, rascunho: null } }).respostas, [], "publicado: a coluna conta");
});

test("F2 as respostas da função são as do julgamento das respostas, caso a caso (união pedido OU rascunho; ilegível)", () => {
  const rascunhos: (Record<string, unknown> | null)[] = [
    null,
    {},
    { ownershipType: "own", operacaoRespondida: true },
    { availableFrom: "2027-01-10" },
    { utilitiesMode: "real", modoConsumoRespondido: true },
    { utilitiesMode: "fixed", utilitiesEstimate: 150, sugeridos: ["consumo"] },
  ];
  for (const pedido of [PEDIDO_VAZIO, PEDIDO_CHEIO, { ...PEDIDO_VAZIO, ownershipType: "subleased" }])
    for (const rascunho of rascunhos)
      for (const rascunhoIlegivel of [false, true]) {
        const r = { jaPublicado: false, pedido, rascunho, rascunhoIlegivel };
        const pend = pendenciasParaPublicar({ fatos: completo(), respostas: r });
        assert.deepEqual(pend.respostas, N.julgarRespostas(r), JSON.stringify(r));
        assert.deepEqual(pend.prontidao.obrigatorios.filter((o) => !o.ok && ["operacao", "disponibilidade", "consumo"].includes(o.key)).map((o) => o.key).sort(), [...N.julgarRespostas(r)].sort());
      }
});

test("F3 uma só função pública: nada-nasce-decidido já não exporta pendenciasParaPublicar; a barreira julga pelo mesmo passo", () => {
  assert.equal("pendenciasParaPublicar" in N, false, "o ajudante dobrou-se na função única");
  assert.equal(typeof N.julgarRespostas, "function");
  const regra = ler("src/lib/anuncio/nada-nasce-decidido.ts");
  const corpo = regra.slice(regra.indexOf("export function recusaDasRespostas("));
  assert.match(corpo, /julgarRespostas\(/);
  const fonte = ler("src/lib/anuncio/pendencias-para-publicar.ts");
  assert.match(fonte, /julgarRespostas\(/, "a função única chama o julgamento das respostas");
});

test("F4 o editor faz uma chamada só: pendenciasParaPublicar({ fatos, respostas }) — sem montar os fatos das respostas à parte", () => {
  const cli = ler("src/app/(dashboard)/dashboard/imoveis/[id]/editar/editar-client.tsx");
  assert.match(cli, /pendenciasParaPublicar\(\{\s*fatos:/);
  assert.match(cli, /respostas: \{\s*jaPublicado: jaFoiPublicado\(property\)/);
  assert.doesNotMatch(cli, /fatosDasRespostas\(/);
  assert.doesNotMatch(cli, /from "@\/lib\/anuncio\/nada-nasce-decidido";[^\n]*pendenciasParaPublicar/);
});

/* ── E1324 ─────────────────────────────────────────────────────────────────────────────────────────────────────── */

test("B1 a constante da identidade opcional, à letra", () => {
  assert.equal(IDENTIDADE_OPCIONAL, "Verificar a sua identidade é opcional e não impede a publicação.");
});

test("B2 Passo 1 diz a constante e já não diz que a identidade trava a publicação", () => {
  const t = ler(`${NOVO}/travas-de-publicacao.tsx`);
  assert.match(t, /<IdentidadeOpcional\b/);
  assert.doesNotMatch(t, /só travam a publicação/);
  assert.doesNotMatch(t, /pede duas coisas/);
  const { itens } = travasDePublicacao({ identidade: "pendente", documento: "none" });
  assert.deepEqual(itens.map((i) => i.chave), ["documento"], "a identidade não é trava");
});

test("B3 a revisão diz a mesma constante, pelo mesmo componente", () => {
  const rev = ler(`${NOVO}/etapa-onde-fica.tsx`);
  assert.match(rev, /<IdentidadeOpcional\b/);
  const comp = ler("src/components/anuncio/identidade-opcional.tsx");
  assert.match(comp, /\{IDENTIDADE_OPCIONAL\}/);
  assert.match(comp, /ROTULO_SITUACAO_IDENTIDADE\[/);
  assert.doesNotMatch(comp, /estadoIdentidadeDe|resumoDoLaudo|caf_result|traffic_light/, "o cliente não adivinha o estado");
});

const AGORA = new Date("2026-12-05T12:00:00Z");
const laudoOk = { caf_result: { identity: true, document: true, liveness: true }, traffic_light: "green", valid_until: "2027-06-01T00:00:00Z", created_at: "2026-06-01T00:00:00Z" };

test("B4 quatro estados: não enviada, em conferência, verificada, recusada", () => {
  assert.equal(situacaoIdentidade({ laudo: null, conferidaEquipe: false, simulavel: false }, AGORA), "nao_enviada");
  assert.equal(situacaoIdentidade({ laudo: { ...laudoOk, caf_result: null }, conferidaEquipe: false, simulavel: false }, AGORA), "em_conferencia");
  assert.equal(situacaoIdentidade({ laudo: laudoOk, conferidaEquipe: false, simulavel: false }, AGORA), "verificada");
  assert.equal(situacaoIdentidade({ laudo: null, conferidaEquipe: true, simulavel: false }, AGORA), "verificada");
  assert.equal(situacaoIdentidade({ laudo: { ...laudoOk, traffic_light: "red" }, conferidaEquipe: false, simulavel: false }, AGORA), "recusada");
  assert.equal(situacaoIdentidade({ laudo: { ...laudoOk, valid_until: "2026-01-01T00:00:00Z" }, conferidaEquipe: false, simulavel: false }, AGORA), "nao_enviada", "vencida = enviar de novo");
  assert.deepEqual(ROTULO_SITUACAO_IDENTIDADE, { nao_enviada: "Não enviada", em_conferencia: "Em conferência", verificada: "Verificada", recusada: "Recusada" });
});

test("B5 um leitor do servidor; duas cargas seguidas dão o mesmo estado", () => {
  const entrada = { laudo: laudoOk, conferidaEquipe: true, simulavel: false };
  assert.equal(situacaoIdentidade(entrada, AGORA), situacaoIdentidade(entrada, AGORA));
  const srv = ler("src/lib/identidade/estado-servidor.ts");
  assert.match(srv, /export async function situacaoIdentidadeDoServidor\(/);
  assert.match(srv, /situacaoIdentidade\(\{ laudo:/);
  const rota = ler("src/app/api/caf/status/route.ts");
  assert.match(rota, /situacaoIdentidadeDoServidor\(admin, user\.id/);
  // A carga do navegador lia o laudo sem a conferência da equipa: a 2.ª fonte (que divergia da do servidor) sai.
  assert.doesNotMatch(rota, /estadoIdentidadeDe\(/);
  assert.match(rota, /estadoIdentidade\(admin, user\.id/);
});

/* ── E1331 ─────────────────────────────────────────────────────────────────────────────────────────────────────── */

test("C1 a frase da contagem (PROPOSTA DE TEXTO)", () => {
  assert.equal(textoFaltamItens(0), "Pronto para publicar");
  assert.equal(textoFaltamItens(1), "Falta 1 item para publicar");
  assert.equal(textoFaltamItens(7), "Faltam 7 itens para publicar");
});

test("C2 título ou 'Rascunho sem título'; capa ou 'Sem fotos ainda'", () => {
  assert.equal(TITULO_RASCUNHO_SEM_TITULO, "Rascunho sem título");
  assert.equal(tituloDoCartao("  "), "Rascunho sem título");
  assert.equal(tituloDoCartao(null), "Rascunho sem título");
  assert.equal(tituloDoCartao(" Apto "), "Apto");
  assert.equal(SEM_FOTOS_AINDA, "Sem fotos ainda");
  const f = ler(MEUS);
  // Asserção alterada (E1425, decisões do Gerente de 14/12/2026: a mesma etiqueta do rascunho sem título em todo o lado): o
  // cartão usa tituloNaLista(p) — o rascunho sem título diz "Rascunho sem título, criado em dd/mm/aaaa"; o vazio sem data e o
  // anúncio fora de rascunho seguem tituloDoCartao (as asserções acima). Antes: tituloDoCartao(p.title).
  assert.match(f, /tituloNaLista\(p\)/);
  assert.match(f, /data-testid="cartao-sem-fotos"[^>]*>\s*\{SEM_FOTOS_AINDA\}/);
  assert.doesNotMatch(f, /PhotoPlaceholder/, "sem o ícone num quadrado");
});

test("C3 contagem e percentagem da mesma função (Meus imóveis)", () => {
  const f = ler(MEUS);
  assert.match(f, /const pend = comp \? pendenciasParaPublicar\(comp\) : null;/);
  // Asserção alterada (E1425, telas 6 e 7, decisão do Gerente de 13/12/2026): o texto do cartão nomeia o passo que falta (textoPassoQueFalta), da
  // mesma função única; a percentagem e a barra seguem da mesma leitura.
  assert.match(f, /textoPassoQueFalta\(pend\)/);
  assert.match(f, /escalaDaBarra\(pend\.pct\)/);
  assert.doesNotMatch(f, /comp\.pct|comp\.faltam/, "nada de contar por outro caminho");
});

test("C4 o cartão não nomeia pendências (sem nomes, links ou parênteses)", () => {
  const f = ler(MEUS);
  for (const proibido of ["comp.obrigatorios", "pendencia-", "Falta para publicar", "Para melhorar", "comp.opcionais.filter((o) => !o.ok)", "useEstadoIdentidade", "Confirmação de identidade"]) {
    assert.ok(!f.includes(proibido), `o cartão ainda tem: ${proibido}`);
  }
});

test("C5 sem zeros como dados: preço 0 esconde o bloco; quartos/banheiros 0 escondem o ícone", () => {
  assert.equal(mostrarPrecoNoCartao(0), false);
  assert.equal(mostrarPrecoNoCartao(Number.NaN), false);
  assert.equal(mostrarPrecoNoCartao(2900), true);
  const f = ler(MEUS);
  assert.match(f, /mostrarPrecoNoCartao\(precoDoImovel\(p\)\.mensal\) && \(/);
  const bloco = f.slice(f.indexOf("mostrarPrecoNoCartao(precoDoImovel(p).mensal) && ("));
  assert.ok(bloco.indexOf('data-testid="anuncio-preco-rotulo"') < bloco.indexOf("</>"), "o rótulo do preço fica dentro do bloco condicional");
  assert.match(f, /\{p\.bedrooms > 0 && \(/);
  assert.match(f, /\{p\.bathrooms > 0 && \(/);
});

test("C6 'Continuar editando' vai à 1.ª etapa com pendência (mecanismo da etapa na URL)", () => {
  const p = prontidaoAnuncio({ ...completo(), preco: 0 });
  const pend = pendenciasParaPublicar(p);
  // Asserção alterada (E1436 fatia 1, 11/12): o preço é a posição 5 na ordem do E1436.
  assert.equal(hrefContinuarRascunho(pend, "abc"), "/dashboard/imoveis/novo?draft=abc&etapa=5");
  assert.equal(hrefContinuarRascunho(pendenciasParaPublicar(prontidaoAnuncio(quaseVazio())), "abc"), "/dashboard/imoveis/novo?draft=abc&etapa=1");
  assert.equal(hrefContinuarRascunho(pendenciasParaPublicar(prontidaoAnuncio(completo())), "abc"), "/dashboard/imoveis/novo?draft=abc&etapa=9");
  const f = ler(MEUS);
  assert.match(f, /hrefContinuarRascunho\(pend, p\.id\)/);
  assert.doesNotMatch(f, /hrefRetomarRascunho/);
});

test("C7 a faixa 'Documento aprovado' do cartão diz só o título — sem a lista dos itens (achado da prova a 390 px)", () => {
  const f = ler(MEUS);
  const i = f.indexOf('data-testid="faixa-documento-aprovado"');
  assert.ok(i > 0, "a faixa continua no cartão");
  const faixa = f.slice(i, f.indexOf("</p>", i));
  assert.match(faixa, /\{faixa\.titulo\}/);
  assert.doesNotMatch(faixa, /faixa\.faltam/, "o cartão não nomeia pendências");
});

test("D1 Início: percentagem e contagem do rascunho da mesma função", () => {
  const f = ler("src/app/(dashboard)/dashboard/inicio-dados.tsx");
  assert.match(f, /const pend = d\.prontidao \? pendenciasParaPublicar\(d\.prontidao\) : null;/);
  assert.match(f, /pct: pend\?\.pct \?\? 0,/);
  assert.match(f, /faltam: pend \? pend\.etapas\.flatMap\(\(e\) => e\.faltam\) : \[\],/);
  assert.doesNotMatch(f, /d\.prontidao\?\.pct|d\.prontidao\?\.faltam/);
});


// ── Delta da ORDEM-DUET-1952 (mordida da Pista 3): os seis fugitivos I2, I3, ES1, RT1, UE1, RA1 ──

test("B6 (I2) a conferência da equipa vem ANTES da recusa: laudo reprovado numa conta conferida fica verificada", () => {
  const vermelho = { ...laudoOk, traffic_light: "red" };
  assert.equal(situacaoIdentidade({ laudo: vermelho, conferidaEquipe: true, simulavel: false }, AGORA), "verificada");
  assert.equal(situacaoIdentidade({ laudo: { ...laudoOk, caf_result: { identity: false, document: true, liveness: true } }, conferidaEquipe: true, simulavel: false }, AGORA), "verificada");
  // E sem a conferência, o mesmo laudo é recusado (a ordem é a única diferença).
  assert.equal(situacaoIdentidade({ laudo: vermelho, conferidaEquipe: false, simulavel: false }, AGORA), "recusada");
});

test("B7 (I3) laudo simulado só conta numa conta que pode simular", () => {
  const simulado = { ...laudoOk, caf_result: { ...laudoOk.caf_result, simulado: true } };
  assert.equal(situacaoIdentidade({ laudo: simulado, conferidaEquipe: false, simulavel: false }, AGORA), "nao_enviada", "conta real: o simulado não conta");
  assert.equal(situacaoIdentidade({ laudo: { ...simulado, traffic_light: "red" }, conferidaEquipe: false, simulavel: false }, AGORA), "nao_enviada", "nem para recusar");
  assert.equal(situacaoIdentidade({ laudo: simulado, conferidaEquipe: false, simulavel: true }, AGORA), "verificada", "conta de teste: conta");
});

test("B8 (ES1) o leitor do servidor passa a conferência da equipa (is_verified) à situação — o E1106 vale nos quatro estados", () => {
  const srv = ler("src/lib/identidade/estado-servidor.ts");
  assert.match(srv, /conferidaEquipe: perfil\?\.is_verified === true/, "o insumo lê is_verified");
  const corpo = srv.slice(srv.indexOf("export async function situacaoIdentidadeDoServidor("));
  assert.match(corpo.slice(0, corpo.indexOf("\n}\n")), /return situacaoIdentidade\(\{ laudo: i\.laudo, conferidaEquipe: i\.conferidaEquipe, simulavel: i\.simulavel \}, agora\);/);
});

test("B9 (RT1) a rota /api/caf/status devolve a situação decidida no servidor", () => {
  const rota = ler("src/app/api/caf/status/route.ts");
  assert.match(rota, /\[identidade, situacao\] = await Promise\.all\(\[estadoIdentidade\(admin, user\.id, agora\), situacaoIdentidadeDoServidor\(admin, user\.id, agora\)\]\)/);
  const resposta = rota.slice(rota.lastIndexOf("return NextResponse.json({"));
  assert.match(resposta.slice(0, resposta.indexOf("});")), /\n\s*situacao,\n/, "o campo situacao vai na resposta");
});

test("B10 (UE1) a tela guarda a situação que veio do servidor (senão o Passo 1 fica em 'conferindo' para sempre)", () => {
  const hook = ler("src/lib/identidade/use-estado-identidade.ts");
  const guardas = hook.match(/setSituacao\(\{[^}]*\}\)/g) ?? [];
  assert.equal(guardas.length, 2, "as duas cargas (inicial e recarregar)");
  for (const g of guardas) assert.match(g, /situacao: d\.situacao \?\? null/, g);
  const tela = ler("src/components/anuncio/identidade-opcional.tsx");
  assert.match(tela, /const chave = situacao\?\.situacao \?\? null;/);
  assert.match(tela, /chave \? ROTULO_SITUACAO_IDENTIDADE\[chave\] :/, "com a situação, mostra o rótulo, não o 'conferindo'");
});

// E1328 (Cadastro v2, etapa C), mudança declarada: a linha do rodapé deu lugar à caixa da moldura nova. A regra fica:
// a única condição é haver itens (fora do Passo 10, que tem a sua lista), e a caixa diz todos.
test("B11 (RA1) o 'Para publicar, falta:' aparece sempre que a etapa tem itens", () => {
  const pagina = ler(`${NOVO}/page.tsx`);
  assert.match(pagina, /\{faltaAqui\.length > 0 && step !== ETAPA\.revisao && <ParaPublicarFalta itens=\{faltaAqui\} \/>\}/, "a única condição é haver itens");
  const caixa = ler("src/components/cadastro-v2/para-publicar-falta.tsx");
  assert.match(caixa, /\{itens\.map\(\(i\) => \(\s*<li key=\{i\}>\{i\}<\/li>/, "todos os itens");
});
