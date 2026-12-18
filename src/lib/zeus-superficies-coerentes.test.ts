/*
  Jornadas do Zeus e prova das 15h (ordem do Gerente, 13/12/2026): quatro superfícies que se contradiziam.
   Z1  o prazo da vistoria de entrada: o Início (o cartão da estadia a chegar) dizia 23:59, a estadia, a confirmação e o
       contrato diziam a hora das instruções (14:00). Uma só fonte: o período com os prazos do servidor (periodoComPrazos).
   Z2  a instrução da chave e o telefone de plantão: o contrato mostrava-os ao morador logo depois das duas assinaturas,
       enquanto a estadia dizia "Liberadas em …" (D-7, as duas assinaturas e o 1º pagamento, decisão do Daniel de 18/10).
       Critério E1230: as superfícies não se contradizem — o contrato passa a usar a MESMA regra (instrucoesLiberadas).
   Z3  o total por mês de um rascunho: a revisão (o que o dono preencheu, no draft_data) dizia R$ 3.420; Anúncios lia as
       colunas, ainda por gravar, e dizia R$ 3.200. Uma só fonte para os campos do preço do rascunho.
   Z4  a linha do tempo da estadia diz "Vistoria", não "Conferência".
  Roda: node --test src/lib/zeus-superficies-coerentes.test.ts
*/
import { register } from "node:module";
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "./fonte-sem-comentarios.ts";
import { montarLinhaDoTempo } from "./estadia-linha-tempo.ts";
import { textoAntesDaLiberacao } from "./estadia/instrucoes.ts";
import { calcularTudoIncluido, textosTotalMensal } from "./precos.ts";
import { camposDePrecoDoRascunho } from "./anuncio/preco-do-rascunho.ts";
import type { Property } from "./types.ts";

register("./data/e1240-checkin-harness/loader.mjs", import.meta.url);

const ler = (rel: string) => fonteSemComentarios(readFileSync(new URL(rel, import.meta.url), "utf8"));
const DIA = 86_400_000;
const iso = (d: Date) => d.toISOString().slice(0, 10);

// ——— Z1 ———
test("Z1: o Início lê o prazo da vistoria pelo período com os prazos do servidor (a hora das instruções), nunca pela regra sem hora", () => {
  const fonte = ler("./data/estadia.ts");
  const ini = fonte.indexOf("export async function estadiasDaHome");
  assert.ok(ini > 0);
  const home = fonte.slice(ini, fonte.indexOf("\nexport ", ini + 10) > 0 ? fonte.indexOf("\nexport ", ini + 10) : undefined);
  assert.match(home, /await periodoComPrazos\(admin, c, papel\)/, "a mesma fonte da página da estadia");
  assert.doesNotMatch(home, /prazoDaConferencia\(periodo\)/, "o período sem prazos (periodoDoContrato) caía nas 23:59");
  // Todas as leituras do prazo no módulo usam um período com os prazos do servidor.
  for (const m of fonte.matchAll(/prazoDaConferencia\((\w+)\)/g)) {
    const nome = m[1];
    // §29, fatia 3: ou à parte, ou como 1.º elemento do lote (`const [periodo, …] = await Promise.all([periodoComPrazos(…`).
    assert.match(
      fonte,
      new RegExp(`const ${nome} = await periodoComPrazos\\(|const \\[${nome}, [^\\]]*\\] = await Promise\\.all\\(\\[\\s*periodoComPrazos\\(`),
      `${nome} vem de periodoComPrazos`,
    );
  }
});

// ——— Z2 ———
type Linha = Record<string, unknown>;
const DONO = "00000000-0000-4000-8000-0000000000d1";
const MORADOR = "00000000-0000-4000-8000-0000000000d2";
const CONTRATO = "00000000-0000-4000-8000-0000000000e1";
let contrato: Linha;
const CHECKIN = { contrato_id: CONTRATO, horario: "14:00", instrucoes: "Chave na portaria, em nome do morador.", plantao: "11999990067", atualizado_em: null, horario_saida: null };
function tabela(t: string) {
  const filtros: ((l: Linha) => boolean)[] = [];
  const linhas = () => (t === "contratos" ? [contrato] : t === "contratos_checkin" ? [CHECKIN] : []).filter((l) => filtros.every((f) => f(l)));
  const q = {
    select: () => q,
    eq(c: string, v: unknown) {
      filtros.push((l) => l[c] === v);
      return q;
    },
    in(c: string, vs: unknown[]) {
      filtros.push((l) => vs.includes(l[c]));
      return q;
    },
    maybeSingle: async () => ({ data: linhas()[0] ?? null, error: null }),
    then: (ok: (r: unknown) => unknown) => Promise.resolve({ data: linhas(), error: null }).then(ok),
  };
  return q;
}
const g = globalThis as unknown as { __e1240Admin: unknown; __e1240Sessao: unknown };
const sessao = (uid: string) => ({ auth: { getUser: async () => ({ data: { user: { id: uid } } }) } });
const acoes = (await import("./data/checkin-actions.ts")) as unknown as {
  instrucoesDoContrato: (id: string) => Promise<{ papel: string; dados: unknown; aguardandoLiberacao?: string | null } | null>;
};
const PAGO = [{ tipo: "aluguel", confirmado_pelo_inquilino: true, anulado_em: null }];
function semear(inicio: string, pagamentos: Linha[]) {
  contrato = {
    id: CONTRATO,
    tenant_id: MORADOR,
    status: "ativo",
    assinado_proprietario_em: "2026-12-13T10:05:00Z",
    assinado_inquilino_em: "2026-12-13T10:00:00Z",
    properties: { owner_id: DONO },
    contrato_blocos: [{ inicio, fim: iso(new Date(new Date(`${inicio}T00:00:00Z`).getTime() + 59 * DIA)), status: "ativo" }],
    pagamentos_bloco: pagamentos,
  };
  g.__e1240Admin = { from: tabela };
}
beforeEach(() => semear(iso(new Date(Date.now() + 10 * DIA)), []));

test("Z2: a estadia a 10 dias, assinada, sem o 1º pagamento: o contrato NÃO mostra a chave nem o plantão ao morador, e diz o mesmo que a estadia", async () => {
  g.__e1240Sessao = sessao(MORADOR);
  const r = await acoes.instrucoesDoContrato(CONTRATO);
  assert.equal(r?.dados, null);
  assert.doesNotMatch(JSON.stringify(r), /portaria|11999990067/, "nem escondidos noutro campo");
  const inicio = (contrato.contrato_blocos as { inicio: string }[])[0].inicio;
  assert.equal(r?.aguardandoLiberacao, textoAntesDaLiberacao({ inicio, assinadoPelasDuas: true, primeiroPagamento: false }), "o texto da estadia, palavra por palavra");
});

test("Z2: com o 1º pagamento mas antes do D-7, ainda não; no D-7 com o pagamento, sim (a regra da estadia)", async () => {
  g.__e1240Sessao = sessao(MORADOR);
  semear(iso(new Date(Date.now() + 10 * DIA)), PAGO);
  assert.equal((await acoes.instrucoesDoContrato(CONTRATO))?.dados, null, "a 10 dias");
  semear(iso(new Date(Date.now() + 3 * DIA)), PAGO);
  g.__e1240Sessao = sessao(MORADOR);
  const r = await acoes.instrucoesDoContrato(CONTRATO);
  assert.deepEqual(r?.dados, { horario: "14:00", instrucoes: CHECKIN.instrucoes, plantao: CHECKIN.plantao });
  assert.equal(r?.aguardandoLiberacao ?? null, null);
  // O pagamento anulado ou não confirmado pelo morador não conta (primeiroPagamentoConfirmado, o mesmo da estadia).
  semear(iso(new Date(Date.now() + 3 * DIA)), [{ tipo: "aluguel", confirmado_pelo_inquilino: false, anulado_em: null }]);
  g.__e1240Sessao = sessao(MORADOR);
  assert.equal((await acoes.instrucoesDoContrato(CONTRATO))?.dados, null, "registado mas não confirmado");
});

test("Z2: o proprietário vê sempre as suas instruções (o formulário), como antes", async () => {
  g.__e1240Sessao = sessao(DONO);
  const r = await acoes.instrucoesDoContrato(CONTRATO);
  assert.ok(r?.dados);
  assert.equal(r?.aguardandoLiberacao ?? null, null);
});

test("Z2: a tela do contrato mostra ao morador o texto da liberação quando há instruções guardadas", () => {
  const tela = ler("../components/contrato/checkin-contrato.tsx");
  assert.match(tela, /info\.aguardandoLiberacao/);
  assert.match(tela, /data-testid="checkin-aguardando-liberacao"/);
});

// ——— Z3 ———
/** O rascunho do Z-066 (só os campos do preço, como estão no draft_data). */
const RASCUNHO_Z066 = { monthlyPrice: "3200", condoFee: "0", utilitiesMode: "fixed", utilitiesEstimate: 220, modoConsumoRespondido: true };

test("Z3: os campos do preço de um rascunho dão o mesmo total da revisão (R$ 3.420), não o das colunas por gravar (R$ 3.200)", () => {
  const campos = camposDePrecoDoRascunho(RASCUNHO_Z066);
  assert.deepEqual(campos, { monthlyPrice: 3200, condoFee: 0, utilitiesMode: "fixed", utilitiesEstimate: 220 });
  assert.equal(calcularTudoIncluido(campos).total, 3420);
  // A revisão: a prévia do assistente monta o imóvel com os mesmos valores do formulário restaurado do rascunho.
  const previa = { monthlyPrice: 3200, condoFee: 0, utilitiesMode: "fixed", utilitiesEstimate: 220 } as unknown as Property;
  assert.equal(textosTotalMensal(previa).destaque.replace(/\D/g, ""), "3420");
});

test("Z3: como o assistente ao abrir o rascunho — o preço e o consumo só sugeridos voltam vazios; o modo pela resposta", () => {
  assert.equal(camposDePrecoDoRascunho({ ...RASCUNHO_Z066, sugeridos: ["preco"] }).monthlyPrice, 0);
  assert.equal(camposDePrecoDoRascunho({ ...RASCUNHO_Z066, sugeridos: ["consumo"] }).utilitiesEstimate, 0);
  assert.equal(camposDePrecoDoRascunho({ ...RASCUNHO_Z066, utilitiesMode: "real" }).utilitiesMode, "real");
  assert.equal(calcularTudoIncluido(camposDePrecoDoRascunho({ ...RASCUNHO_Z066, utilitiesMode: "real" })).total, 3200, "contas medidas à parte não entram");
  assert.deepEqual(camposDePrecoDoRascunho({}), { monthlyPrice: 0, condoFee: 0, utilitiesMode: "fixed", utilitiesEstimate: 0 });
  assert.equal(camposDePrecoDoRascunho({ condoFee: "350" }).condoFee, 350);
});

test("Z3: Meus anúncios aplica os campos do rascunho só aos rascunhos (o publicado e o pausado leem as colunas)", () => {
  const fonte = ler("./data/properties.ts");
  const ini = fonte.indexOf("export async function listMyProperties");
  const corpo = fonte.slice(ini, fonte.indexOf("\nexport ", ini + 10));
  assert.match(corpo, /camposDePrecoDoRascunho\(/);
  assert.match(corpo, /status === "draft"/);
});

// ——— Z4 ———
test("Z4: a linha do tempo da estadia diz Vistoria de entrada e Vistoria de saída", () => {
  const etapas = montarLinhaDoTempo({ inicio: "2026-12-23", fim: "2027-02-20", checkinAfter: "14:00", prazoEntradaEm: "2026-12-25T17:00:00Z" });
  assert.deepEqual(
    etapas.map((e) => e.titulo),
    ["Entrada", "Vistoria de entrada", "Saída", "Vistoria de saída"],
  );
  assert.ok(!etapas.some((e) => /Conferência/.test(e.titulo)));
});

test("Z4: a página da estadia leva às vistorias — cada etapa à sua abertura, só nos estados em que ela abre", async () => {
  const { hrefsDaVistoriaNaEstadia, HREF_ABERTURA_CONFERENCIA } = await import("./estadia/abertura-conferencia.ts");
  const id = "c-1";
  // Assinado pelas duas e ativo: as duas etapas abrem a sua vistoria.
  assert.deepEqual(hrefsDaVistoriaNaEstadia({ contratoId: id, assinadoPorAmbos: true, status: "ativo" }), {
    conferencia: HREF_ABERTURA_CONFERENCIA(id, "entrada"),
    conferencia_saida: HREF_ABERTURA_CONFERENCIA(id, "saida"),
  });
  // Depois do fim: só a saída (como aberturaDaConferencia).
  for (const status of ["concluido", "encerrado_sem_renovacao"]) {
    assert.deepEqual(hrefsDaVistoriaNaEstadia({ contratoId: id, assinadoPorAmbos: true, status }), { conferencia_saida: HREF_ABERTURA_CONFERENCIA(id, "saida") });
  }
  // Sem as duas assinaturas, ou antes de ativo: nenhuma ligação (a página da vistoria recusaria).
  assert.deepEqual(hrefsDaVistoriaNaEstadia({ contratoId: id, assinadoPorAmbos: false, status: "ativo" }), {});
  assert.deepEqual(hrefsDaVistoriaNaEstadia({ contratoId: id, assinadoPorAmbos: true, status: "aguardando_assinatura" }), {});
  assert.deepEqual(hrefsDaVistoriaNaEstadia({ contratoId: id, assinadoPorAmbos: true, status: "cancelado" }), {});
});

test("Z4: a página da estadia passa as ligações das vistorias à linha do tempo, e a linha do tempo liga cada etapa à sua", () => {
  const pagina = fonteSemComentarios(readFileSync(new URL("../app/(dashboard)/dashboard/estadia/[contratoId]/page.tsx", import.meta.url), "utf8"));
  assert.match(pagina, /hrefsDaVistoriaNaEstadia\(\{\s*contratoId:\s*e\.id,\s*assinadoPorAmbos:\s*e\.assinadoPorAmbos,\s*status:\s*e\.status\s*\}\)/);
  assert.match(pagina, /<LinhaDoTempoEstadia etapas=\{etapas\} semMensagens hrefPorEtapa=\{/);
  const linha = fonteSemComentarios(readFileSync(new URL("../components/contrato/linha-do-tempo-estadia.tsx", import.meta.url), "utf8"));
  assert.match(linha, /hrefPorEtapa\?\.\[e\.chave\]\s*\?\?\s*\(/);
  // O detalhe do contrato continua com a sua âncora (#conferencia), como antes.
  const detalhe = fonteSemComentarios(readFileSync(new URL("../components/contrato/contrato-detalhe.tsx", import.meta.url), "utf8"));
  assert.match(detalhe, /hrefConferencia=\{conferencia \? "#conferencia" : undefined\}/);
});

// ——— Pista 3, mordida do #4735: travas dos sobreviventes ———
test("Z2 (Pista 3): sem instruções guardadas, o morador lê 'o proprietário ainda não enviou', não o texto da liberação", async () => {
  const plantao = CHECKIN.plantao;
  (CHECKIN as { plantao: string }).plantao = "";
  try {
    g.__e1240Sessao = sessao(MORADOR);
    const r = await acoes.instrucoesDoContrato(CONTRATO);
    assert.equal(r?.dados, null);
    assert.equal(r?.aguardandoLiberacao ?? null, null);
  } finally {
    (CHECKIN as { plantao: string }).plantao = plantao;
  }
});

test("Z2 (Pista 3): a tela do contrato mostra UM dos dois textos — o da liberação OU o de instruções pendentes", () => {
  const tela = ler("../components/contrato/checkin-contrato.tsx");
  assert.match(tela, /!podeEditar && !info\.dados && !info\.aguardandoLiberacao && \(\s*<p[^>]*data-testid="checkin-pendente"/);
});

test("Z3 (Pista 3): o rascunho lê os números como a revisão do assistente (Number), nem negativos nem vírgula", () => {
  assert.equal(camposDePrecoDoRascunho({ monthlyPrice: -3200 }).monthlyPrice, 0);
  assert.equal(camposDePrecoDoRascunho({ condoFee: "-50" }).condoFee, 0);
  // A revisão faz Number("3200,50") → NaN → sem total; Meus anúncios não pode inventar R$ 3.200,50.
  assert.equal(Number("3200,50") || 0, 0);
  assert.equal(camposDePrecoDoRascunho({ monthlyPrice: "3200,50" }).monthlyPrice, 0);
  assert.equal(camposDePrecoDoRascunho({ monthlyPrice: "3200.5" }).monthlyPrice, 3200.5);
});

test("Z3 (Pista 3): Meus anúncios lê o draft_data de TODO rascunho (com ou sem capa) e aplica o preço SÓ ao rascunho", () => {
  const fonte = ler("./data/properties.ts");
  const ini = fonte.indexOf("export async function listMyProperties");
  const corpo = fonte.slice(ini, fonte.indexOf("\nexport ", ini + 10));
  assert.match(corpo, /\.filter\(\(p\) => semCapa\.includes\(p\) \|\| p\.status === "draft"\)/);
  assert.match(corpo, /if \(p\.status === "draft" && draft\) Object\.assign\(p, camposDePrecoDoRascunho\(draft\)\)/);
});

test("Z4 (prova das 18h): na página da estadia, 'Antes da entrada' diz Vistoria de entrada, não Conferência", async () => {
  const { checklistAntesDaEntrada } = await import("./estadia/estadia.ts");
  const base = { assinadoProprietario: true, assinadoInquilino: true, primeiroPagamento: false, caucao: "pendente" as const, conferencia: { estado: null, prazo: null }, ocupantes: { preenchidos: 0, previstos: 1 }, instrucoesPublicadas: false };
  for (const papel of ["proprietario", "inquilino"] as const) {
    const item = checklistAntesDaEntrada(base, papel).find((i) => i.chave === "conferencia")!;
    assert.equal(item.rotulo, "Vistoria de entrada");
  }
});

test("Z4 (prova das 18h): os Contratos dizem 'Vistoria de entrada e saída:', não 'Conferência de entrada e saída:'", () => {
  const contratos = fonteSemComentarios(readFileSync(new URL("../app/(dashboard)/dashboard/contratos/contratos-client.tsx", import.meta.url), "utf8"));
  assert.match(contratos, /Vistoria de entrada e saída:<\/strong> fica dentro de cada contrato, na linha do tempo da estadia\./);
  assert.doesNotMatch(contratos, /Conferência de entrada e saída/);
});
