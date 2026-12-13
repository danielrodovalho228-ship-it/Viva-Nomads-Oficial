/*
  Check-in, tela 2 (ordem do Gerente de 12/12/2026): a abertura da conferência de entrada no padrão F1, sobre os dados
  que já existem e no modelo actual (Option B: os dois lados registram; cada um confirma ou contesta o registro do outro).
  SEM o raio do endereço e SEM a contagem de itens do inventário (não há fonte real); SEM tempo estimado (os minutos do
  protótipo são de ensaio). Os números são só os que têm fonte: quartos da ficha congelada no contrato, banheiros do
  imóvel e os itens já registrados por cada lado.
  Roda: node --test src/lib/estadia/abertura-conferencia-tela2.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { register } from "node:module";
import { aberturaDaConferencia, HREF_ABERTURA_CONFERENCIA, TEXTO_ANTES_DE_COMECAR, TEXTO_REGRA_OPCAO_B } from "./abertura-conferencia.ts";
import { aoChegar } from "./chegada.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const RAIZ = new URL("../../../", import.meta.url).pathname;
const ler = (p: string) => readFileSync(join(RAIZ, p), "utf8");
const ID = "8b1f0c2e-1d2a-4c3b-9e8f-0a1b2c3d4e5f";
const FICHA = {
  versao: 1,
  quartos: [
    { nome: "Suíte", camas: [], solteirosJuntam: null, arCondicionado: true },
    { nome: "Quarto 2", camas: [], solteirosJuntam: null, arCondicionado: null },
    { nome: "Quarto 3", camas: [], solteirosJuntam: null, arCondicionado: null },
  ],
  enxoval: true,
  cozinhaEquipada: true,
  utensilios: null,
};
const BASE = {
  tipo: "entrada" as const,
  papel: "inquilino" as const,
  status: "ativo",
  assinadoPorAmbos: true,
  contratoId: ID,
  imovel: { titulo: "Casa 3 quartos no Tibery", cidade: "Uberlândia" },
  morador: "Marina Costa",
  ficha: FICHA,
  banheiros: 2,
  conferencia: null,
  prazoEm: "2026-12-12T17:00:00.000Z",
  janelaEncerrada: false,
};

test("abertura: título, imóvel, estado verdadeiro, prazo da fonte única e a entrada para a conferência", () => {
  // Asserção alterada (CK-22, decisão do Daniel de 13/12/2026): "conferência" passa a "vistoria" no texto visível.
  const a = aberturaDaConferencia(BASE)!;
  assert.equal(a.titulo, "Vistoria de entrada");
  assert.equal(a.subtitulo, "Casa 3 quartos no Tibery · Uberlândia");
  assert.equal(a.estado, "Não aberta", "sem conferência criada");
  assert.equal(a.momento.rotulo, "Entrada");
  assert.equal(a.momento.texto, "Você tem 48 horas depois da entrada para registrar: até 12/12 às 14:00, horário de Brasília.");
  assert.equal(a.botao.rotulo, "Começar a vistoria");
  assert.equal(a.botao.href, `/dashboard/estadia/${ID}/conferencia/entrada/roteiro`, "tela 3: o roteiro por cômodo");
  assert.equal(a.antes, TEXTO_ANTES_DE_COMECAR);
  assert.equal(a.regra, TEXTO_REGRA_OPCAO_B);
  assert.equal(aberturaDaConferencia({ ...BASE, imovel: { titulo: "Casa", cidade: null } })!.subtitulo, "Casa");
});

test("Option B: os dois lados registram e cada um confirma ou contesta o do outro; 'você' marca quem lê", () => {
  const m = aberturaDaConferencia(BASE)!.quem;
  assert.deepEqual(m.map((q) => q.rotulo), ["Morador", "Proprietário"]);
  assert.equal(m[0].nome, "Marina Costa");
  assert.equal(m[1].nome, null, "o nome do dono não está na leitura da estadia: nenhum nome inventado");
  assert.match(m[0].texto, /registra .*confirma ou contesta o registro do proprietário/i);
  assert.match(m[1].texto, /registra .*confirma ou contesta o registro do morador/i);
  assert.deepEqual(m.map((q) => q.voce), [true, false]);
  assert.deepEqual(aberturaDaConferencia({ ...BASE, papel: "proprietario" })!.quem.map((q) => q.voce), [false, true]);
});

test("números só com fonte: quartos da ficha congelada, banheiros do imóvel, itens por lado; nunca raio, inventário ou tempo", () => {
  const conf = { respostas: [], itens: [{ parte: "inquilino" as const }, { parte: "inquilino" as const }, { parte: "proprietario" as const }] };
  const a = aberturaDaConferencia({ ...BASE, conferencia: conf })!;
  assert.deepEqual(a.numeros, [
    { rotulo: "Quartos", valor: "3" },
    { rotulo: "Banheiros", valor: "2" },
    { rotulo: "Registrados por você", valor: "2" },
    { rotulo: "Registrados pela outra parte", valor: "1" },
  ]);
  const semFonte = aberturaDaConferencia({ ...BASE, ficha: null, banheiros: null })!;
  assert.deepEqual(semFonte.numeros.map((n) => n.rotulo), ["Registrados por você", "Registrados pela outra parte"]);
  assert.deepEqual(aberturaDaConferencia({ ...BASE, ficha: { ...FICHA, quartos: [] }, banheiros: 0 })!.numeros.map((n) => n.rotulo), ["Registrados por você", "Registrados pela outra parte"]);
  const dono = aberturaDaConferencia({ ...BASE, papel: "proprietario", conferencia: conf })!;
  assert.deepEqual(dono.numeros.slice(2).map((n) => n.valor), ["1", "2"], "a contagem segue quem lê");
  const tudo = JSON.stringify(a);
  assert.doesNotMatch(tudo, /raio|invent[aá]rio|min\b|minutos|tempo estimado/i);
});

test("o botão e o estado acompanham a conferência; o prazo encerrado é dito", () => {
  // Asserção alterada (CK-22, decisão do Daniel de 13/12/2026): "conferência" passa a "vistoria" no texto visível.
  const itens = [{ parte: "inquilino" as const }];
  assert.equal(aberturaDaConferencia({ ...BASE, conferencia: { respostas: [], itens } })!.botao.rotulo, "Continuar a vistoria");
  assert.equal(aberturaDaConferencia({ ...BASE, conferencia: { respostas: [], itens: [{ parte: "proprietario" }] } })!.botao.rotulo, "Começar a vistoria", "só os itens de quem lê");
  const fechada = aberturaDaConferencia({
    ...BASE,
    conferencia: { itens, respostas: [{ parte: "inquilino", decisao: "confirmou", motivo: null }, { parte: "proprietario", decisao: "confirmou", motivo: null }] },
  })!;
  assert.equal(fechada.estado, "Confirmada pelas duas partes");
  assert.equal(fechada.botao.rotulo, "Ver a vistoria");
  const aberta = aberturaDaConferencia({ ...BASE, conferencia: { respostas: [], itens: [] } })!;
  assert.equal(aberta.estado, "Em andamento");
  const enc = aberturaDaConferencia({ ...BASE, janelaEncerrada: true })!;
  assert.equal(enc.momento.texto, "O prazo de 48 horas para registrar já terminou.");
  assert.equal(aberturaDaConferencia({ ...BASE, prazoEm: null })!.momento.texto, null, "sem prazo, nenhum texto de prazo");
  assert.equal(aberturaDaConferencia({ ...BASE, prazoEm: "lixo" })!.momento.texto, null);
});

test("só abre com as duas assinaturas e o contrato ativo; a entrada nunca depois do fim (Asserção alterada (tela 4): a saída abre)", () => {
  assert.equal(aberturaDaConferencia({ ...BASE, assinadoPorAmbos: false }), null);
  assert.equal(aberturaDaConferencia({ ...BASE, status: "aguardando_assinatura" }), null);
  assert.equal(aberturaDaConferencia({ ...BASE, status: "concluido" }), null, "a entrada só aparece no contrato ativo, como na conferência de sempre");
  assert.equal(aberturaDaConferencia({ ...BASE, tipo: "saida" })!.titulo, "Vistoria de saída", "Asserção alterada (tela 4): a saída abre; e (CK-22) diz vistoria");
});

test("a tela 1 passa a apontar para esta abertura", () => {
  assert.equal(HREF_ABERTURA_CONFERENCIA(ID, "entrada"), `/dashboard/estadia/${ID}/conferencia/entrada`);
  const b = aoChegar({ papel: "inquilino", assinadoPorAmbos: true, status: "ativo", contratoId: ID, prazoEntradaEm: BASE.prazoEm }, new Date("2026-12-10T12:00:00Z"))!;
  assert.equal(b.href, HREF_ABERTURA_CONFERENCIA(ID, "entrada"));
});

const ROTA = "src/app/(dashboard)/dashboard/estadia/[contratoId]/conferencia/[tipo]/page.tsx";

test("a página: lê pela estadia (quem não é parte vê 404), pela conferência e pela ficha; sem leitura nova de dono nem de raio", () => {
  const f = fonteSemComentarios(ler(ROTA));
  assert.match(f, /carregarEstadia\(contratoId\)/);
  assert.match(f, /notFound\(\)/);
  assert.match(f, /\(tipo !== "entrada" && tipo !== "saida"\)\) notFound\(\)/, "Asserção alterada (tela 4): entrada ou saída; outro tipo, 404");
  assert.match(f, /conferenciasDoContrato\(contratoId\)/);
  assert.match(f, /fichaDaConferencia\(contratoId\)/);
  assert.match(f, /aberturaDaConferencia\(/);
  assert.doesNotMatch(f, /raio|geoloc|TOTAL_ITENS|prototipos\/vistoria-guiada/i, "nada do protótipo de ensaio");
  const leitura = fonteSemComentarios(ler("src/lib/data/conferencia-ficha.ts"));
  assert.match(leitura, /contextoDaEstadia\(contratoId\)/, "a mesma porta de acesso da estadia");
  assert.match(leitura, /ficha_dentro_congelada/);
  assert.match(leitura, /normalizarFicha\(/, "o jsonb passa pela limpeza de sempre");
  assert.match(leitura, /bathrooms/);
});

const HARNESS = new URL("../../components/cadastro-v2/render-harness/loader.mjs", import.meta.url);

test("render: a abertura mostra o que a função diz, com um só primário", async () => {
  register(HARNESS.href);
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { createElement } = await import("react");
  const { AberturaConferencia } = await import("../../components/estadia/abertura-conferencia.tsx");
  const a = aberturaDaConferencia({ ...BASE, conferencia: { respostas: [], itens: [{ parte: "inquilino" }] } })!;
  const html = renderToStaticMarkup(createElement(AberturaConferencia, { abertura: a }));
  // Asserção alterada (CK-22, decisão do Daniel de 13/12/2026): "conferência" passa a "vistoria" no texto visível.
  for (const t of ["Vistoria de entrada", "Casa 3 quartos no Tibery · Uberlândia", "Em andamento", "Quem faz o quê", "Marina Costa", "Proprietário", "Quartos", "Banheiros", "Antes de começar", "Continuar a vistoria"]) {
    assert.ok(html.includes(t), `falta: ${t}`);
  }
  assert.ok(html.includes(a.momento.texto!.replace(/:/g, ":")), "o prazo");
  assert.ok(html.includes(`href="/dashboard/estadia/${ID}/conferencia/entrada/roteiro"`));
  assert.equal((html.match(/data-testid="conferencia-abertura-comecar"/g) ?? []).length, 1);
  assert.equal((html.match(/data-testid="conferencia-abertura-voce"/g) ?? []).length, 1, "a marca 'Você' só em quem lê");
  assert.doesNotMatch(html, /raio|invent[aá]rio|tempo estimado/i);
});
