/*
  E1298 (ORDEM-DUET-1717/1723) — o "ocupado" da busca é o do calendário público: uma só leitura (bloqueios manuais e
  importados MAIS os contratos ativos), a janela conferida pelo mínimo do anúncio, e a falha da leitura nunca em silêncio.
   • O1  lerOcupacao compõe bloqueio manual (bloqueado), importado (ocupado) e contrato ativo (ocupado); não lê contrato
         noutro estado; o daterange [a,b) vira fim inclusivo b-1
   • O2  igualdade busca = calendário: as mesmas linhas → o calendário (getDatasIndisponiveis) e a busca (attachBloqueios)
         passam pela MESMA leitura, e para cada entrada da grelha a busca tira o imóvel se e só se um dia da janela está
         num intervalo do calendário
   • O3  uma leitura para a lista inteira: uma consulta de bloqueios e uma de contratos, com todos os ids
   • O4  nenhuma escrita em property_blocks neste caminho
   • O5  falha da leitura: a lista aparece inteira, o aviso (texto do coordenador) aparece, a linha de diagnóstico sai, o
         alerta operacional é pedido com chave horária (duas falhas na mesma hora → uma chave), nenhum imóvel conferido,
         e o alerta de busca com data não envia o imóvel não conferido
   • C1–C6 os casos da conferência da Code 1, da faixa e dos estados do contrato
  Roda: node --test src/lib/data/e1298-ocupacao.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { passaNoPainel, FILTROS_PAINEL_VAZIOS, type FiltrosPainel } from "../busca/painel-filtros.ts";

const MOD_LEITURA = "src/lib/data/ocupacao.ts";
const MOD_BUSCA = "src/lib/busca/ocupacao-busca.ts";
const ler = (p: string) => fonteSemComentarios(readFileSync(p, "utf8"));

type Leitura = typeof import("./ocupacao.ts");
type Busca = typeof import("../busca/ocupacao-busca.ts");
async function leitura(): Promise<Leitura> {
  assert.ok(existsSync(MOD_LEITURA), `${MOD_LEITURA} existe`);
  return import("./ocupacao.ts");
}
async function busca(): Promise<Busca> {
  assert.ok(existsSync(MOD_BUSCA), `${MOD_BUSCA} existe`);
  return import("../busca/ocupacao-busca.ts");
}

// ── cliente falso: responde por tabela, guarda cada consulta (tabela, filtros, escrita) ─────────────────────────
type Linha = Record<string, unknown>;
type Consulta = { tabela: string; ops: unknown[][] };
function clienteFalso(tabelas: Record<string, Linha[]>, falhas: Partial<Record<string, string>> = {}) {
  const consultas: Consulta[] = [];
  const escritas: string[] = [];
  return {
    consultas,
    escritas,
    from(tabela: string) {
      const c: Consulta = { tabela, ops: [] };
      consultas.push(c);
      let linhas = [...(tabelas[tabela] ?? [])];
      const q: Record<string, unknown> = {};
      const reg = (nome: string, f?: (...a: unknown[]) => void) =>
        (q[nome] = (...a: unknown[]) => {
          c.ops.push([nome, ...a]);
          f?.(...a);
          return q;
        });
      reg("select");
      reg("order");
      reg("in", (col, vals) => (linhas = linhas.filter((l) => (vals as unknown[]).includes(l[col as string]))));
      reg("eq", (col, v) => (linhas = linhas.filter((l) => l[col as string] === v)));
      reg("gte", (col, v) => (linhas = linhas.filter((l) => String(l[col as string]) >= String(v))));
      reg("not", (col, op, v) => (linhas = linhas.filter((l) => !(op === "is" && v === null && l[col as string] == null))));
      for (const w of ["insert", "upsert", "update", "delete"]) reg(w, () => escritas.push(`${w}:${tabela}`));
      q.then = (ok: (r: unknown) => unknown, ko?: (e: unknown) => unknown) =>
        Promise.resolve(falhas[tabela] ? { data: null, error: { code: "XX000", message: falhas[tabela] } } : { data: linhas, error: null }).then(ok, ko);
      return q;
    },
  };
}

const P1 = "11111111-1111-1111-1111-111111111111";
const P2 = "22222222-2222-2222-2222-222222222222";
const BLOQUEIOS: Linha[] = [
  { id: "b1", property_id: P1, inicio: "2027-01-10", fim: "2027-01-12", origem: "manual" },
  { id: "b2", property_id: P1, inicio: "2027-02-01", fim: "2027-02-03", origem: "importado" },
  { id: "b3", property_id: P2, inicio: "2027-01-05", fim: "2027-01-06", origem: null },
];
const CONTRATOS: Linha[] = [
  { id: "c1", property_id: P1, status: "ativo", periodo: "[2027-03-01,2027-04-01)" }, // à espera de assinaturas também é 'ativo'
  { id: "c2", property_id: P1, status: "cancelado", periodo: "[2027-05-01,2027-06-01)" },
  { id: "c3", property_id: P2, status: "encerrado", periodo: "[2027-01-20,2027-02-20)" },
  { id: "c4", property_id: P2, status: "ativo", periodo: null },
];

test("O1: compõe manual (bloqueado), importado (ocupado) e contrato ativo (ocupado); daterange → fim inclusivo", async () => {
  const { lerOcupacao } = await leitura();
  const cli = clienteFalso({ property_blocks: BLOQUEIOS, contratos: CONTRATOS });
  const m = await lerOcupacao([P1, P2], { blocos: cli, contratos: cli });
  assert.deepEqual(m.get(P1), [
    { inicio: "2027-01-10", fim: "2027-01-12", tipo: "bloqueado" },
    { inicio: "2027-02-01", fim: "2027-02-03", tipo: "ocupado" },
    { inicio: "2027-03-01", fim: "2027-03-31", tipo: "ocupado" },
  ]);
  assert.deepEqual(m.get(P2), [{ inicio: "2027-01-05", fim: "2027-01-06", tipo: "bloqueado" }], "encerrado e sem período não ocupam");
  const cContr = cli.consultas.find((c) => c.tabela === "contratos")!;
  assert.ok(cContr.ops.some((o) => o[0] === "eq" && o[1] === "status" && o[2] === "ativo"), "só contrato ativo");
});

test("O1b: sem cliente de serviço, não há contratos (como o calendário de hoje); a leitura que falha LANÇA", async () => {
  const { lerOcupacao } = await leitura();
  const cli = clienteFalso({ property_blocks: BLOQUEIOS, contratos: CONTRATOS });
  const m = await lerOcupacao([P1], { blocos: cli, contratos: null });
  assert.deepEqual(m.get(P1)?.map((f) => f.tipo), ["bloqueado", "ocupado"]);
  await assert.rejects(lerOcupacao([P1], { blocos: clienteFalso({}, { property_blocks: "x" }), contratos: cli }));
  await assert.rejects(lerOcupacao([P1], { blocos: cli, contratos: clienteFalso({}, { contratos: "x" }) }));
});

test("O2: o calendário e a busca passam pela MESMA leitura (nenhuma outra leitura de bloqueio/contrato nos dois)", () => {
  const blocos = ler("src/lib/data/blocks-actions.ts");
  const fn = blocos.slice(blocos.indexOf("export async function getDatasIndisponiveis("), blocos.indexOf("export async function addBlock("));
  assert.match(fn, /lerOcupacao\(\[propertyId\], \{ blocos: await createClient\(\), contratos: createAdminClient\(\) \}\)/, "o calendário lê pela lerOcupacao, com contratos");
  assert.doesNotMatch(fn, /periodosOcupados\(|getBlocks\(|from\("property_blocks"\)|from\("contratos"\)/, "sem segunda leitura no calendário");
  const props = ler("src/lib/data/properties.ts");
  const ab = props.slice(props.indexOf("async function attachBloqueios("), props.indexOf("async function attachPetsRegras("));
  assert.match(ab, /ocupacaoDaBusca\(list, \{ blocos: supabase, contratos: createAdminClient\(\) \}/, "a busca lê pela ocupacaoDaBusca, com contratos");
  assert.doesNotMatch(ab, /from\("property_blocks"\)|from\("contratos"\)/, "sem segunda leitura na busca");
  const oc = ler(MOD_LEITURA);
  assert.match(oc.slice(oc.indexOf("export async function ocupacaoDaBusca(")), /lerOcupacao\(/, "a busca usa a mesma lerOcupacao");
});

test("O2b: para cada entrada da grelha, a busca tira o imóvel ⇔ um dia da janela está num intervalo do calendário", async () => {
  const { lerOcupacao, ocupacaoDaBusca } = await leitura();
  const cli = () => clienteFalso({ property_blocks: BLOQUEIOS, contratos: CONTRATOS });
  const c = cli();
  const calendario = (await lerOcupacao([P1], { blocos: c, contratos: c })).get(P1) ?? [];
  const lista = [{ id: P1, minPeriodDays: 30 } as { id: string; minPeriodDays: number; bloqueios?: { inicio: string; fim: string }[]; ocupacaoConferida?: boolean }];
  const b = cli();
  await ocupacaoDaBusca(lista, { blocos: b, contratos: b }, { hoje: "2026-12-03" });
  assert.deepEqual(lista[0].bloqueios, calendario.map(({ inicio, fim }) => ({ inicio, fim })), "os mesmos intervalos");
  const dia = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
  for (let d = 0; d < 150; d += 3) {
    const entrada = dia("2026-12-15", d);
    const fimJanela = dia(entrada, 29);
    const ocupado = calendario.some((f) => f.inicio <= fimJanela && entrada <= f.fim);
    assert.equal(passaNoPainel(lista[0] as never, { ...FILTROS_PAINEL_VAZIOS, entrada }), !ocupado, `entrada ${entrada}`);
  }
});

test("O3: uma consulta de bloqueios e uma de contratos para a lista inteira, com todos os ids", async () => {
  const { ocupacaoDaBusca } = await leitura();
  const cli = clienteFalso({ property_blocks: BLOQUEIOS, contratos: CONTRATOS });
  const lista = [{ id: P1 }, { id: P2 }] as { id: string }[];
  await ocupacaoDaBusca(lista, { blocos: cli, contratos: cli }, { hoje: "2026-12-03" });
  assert.deepEqual(cli.consultas.map((c) => c.tabela).sort(), ["contratos", "property_blocks"]);
  for (const c of cli.consultas) assert.ok(c.ops.some((o) => o[0] === "in" && o[1] === "property_id" && (o[2] as string[]).join() === [P1, P2].join()), c.tabela);
});

test("O4: nenhuma escrita em property_blocks neste caminho (nem em contratos)", async () => {
  const { lerOcupacao, ocupacaoDaBusca } = await leitura();
  const cli = clienteFalso({ property_blocks: BLOQUEIOS, contratos: CONTRATOS });
  await lerOcupacao([P1], { blocos: cli, contratos: cli });
  await ocupacaoDaBusca([{ id: P1 }], { blocos: cli, contratos: cli }, { hoje: "2026-12-03" });
  assert.deepEqual(cli.escritas, []);
  assert.doesNotMatch(ler(MOD_LEITURA), /\.(insert|upsert|update|delete)\(/);
});

test("O5: a falha da leitura — lista inteira, nenhum conferido, linha de diagnóstico, alerta pedido", async () => {
  const { ocupacaoDaBusca } = await leitura();
  for (const falha of [{ contratos: "contratos fora do ar" }, { property_blocks: "bloqueios fora do ar" }]) {
    const cli = clienteFalso({ property_blocks: BLOQUEIOS, contratos: CONTRATOS }, falha);
    const lista = [{ id: P1 }, { id: P2 }] as { id: string; ocupacaoConferida?: boolean; bloqueios?: { inicio: string; fim: string }[] }[];
    const linhas: string[] = [];
    const errOriginal = console.error;
    console.error = (...a: unknown[]) => void linhas.push(a.map(String).join(" "));
    let alertas = 0;
    try {
      await ocupacaoDaBusca(lista, { blocos: cli, contratos: cli }, { hoje: "2026-12-03", aoFalhar: async () => void alertas++ });
    } finally {
      console.error = errOriginal;
    }
    assert.equal(lista.length, 2, "(i) a lista aparece inteira");
    assert.ok(lista.every((p) => p.ocupacaoConferida === false), "(iv) nenhum imóvel conferido");
    assert.ok(lista.every((p) => p.bloqueios === undefined), "(iv) nenhum intervalo inventado");
    assert.ok(linhas.some((l) => l.includes("[E1298 ocupação] a leitura da ocupação da busca falhou")), "(iii) linha de diagnóstico");
    assert.equal(alertas, 1, "(iii) o alerta operacional é pedido");
  }
  // um alerta que lança nunca derruba a busca
  const cli = clienteFalso({}, { contratos: "x" });
  const errOriginal = console.error;
  console.error = () => {};
  try {
    await ocupacaoDaBusca([{ id: P1 }], { blocos: cli, contratos: cli }, { hoje: "2026-12-03", aoFalhar: async () => { throw new Error("push"); } });
  } finally {
    console.error = errOriginal;
  }
  // sucesso: todos conferidos
  const ok = clienteFalso({ property_blocks: BLOQUEIOS, contratos: CONTRATOS });
  const l2 = [{ id: P1 }, { id: P2 }] as { id: string; ocupacaoConferida?: boolean }[];
  await ocupacaoDaBusca(l2, { blocos: ok, contratos: ok }, { hoje: "2026-12-03" });
  assert.ok(l2.every((p) => p.ocupacaoConferida === true));
});

test("O5b: o aviso (texto do coordenador) e a chave horária do alerta", async () => {
  const { AVISO_OCUPACAO_NAO_CONFERIDA, ocupacaoNaoConferida, chaveAlertaOcupacao } = await busca();
  assert.equal(AVISO_OCUPACAO_NAO_CONFERIDA, "Não conseguimos conferir as datas agora. Confira a disponibilidade no anúncio antes de se candidatar.");
  assert.equal(ocupacaoNaoConferida([{ ocupacaoConferida: true }, { ocupacaoConferida: false }]), true);
  assert.equal(ocupacaoNaoConferida([{ ocupacaoConferida: true }, {}]), false, "exemplos sem leitura não acendem o aviso");
  assert.equal(chaveAlertaOcupacao(new Date("2026-12-03T14:05:00Z")), chaveAlertaOcupacao(new Date("2026-12-03T14:59:59Z")), "duas falhas na mesma hora → uma chave");
  assert.notEqual(chaveAlertaOcupacao(new Date("2026-12-03T14:59:59Z")), chaveAlertaOcupacao(new Date("2026-12-03T15:00:00Z")));
  assert.equal(chaveAlertaOcupacao(new Date("2026-12-03T14:05:00Z")), "alerta_ocupacao:2026-12-03T14");
});

test("O5c: a /buscar mostra o aviso quando a ocupação não foi conferida; a falha vira alerta operacional (1 por hora, só push e central)", () => {
  const sc = ler("src/app/(public)/buscar/search-client.tsx");
  assert.match(sc, /\{ocupacaoNaoConferida\(properties\) && \(\s*<p[^>]*data-testid="aviso-ocupacao-nao-conferida"/);
  assert.match(sc, /data-testid="aviso-ocupacao-nao-conferida"[\s\S]{0,200}\{AVISO_OCUPACAO_NAO_CONFERIDA\}/);
  const al = ler("src/lib/notifications/alertas-operacionais.ts");
  assert.match(al, /export async function alertarFalhaDaOcupacao\(/);
  assert.match(al, /alertarEquipe\("alerta_ocupacao_busca", chaveAlertaOcupacao\(agora\)/);
  assert.match(al, /SEM_EMAIL[^\n]*"alerta_ocupacao_busca"/, "só push e central");
  assert.match(ler("src/lib/notifications/catalogo-emails.ts"), /EVENTOS_SO_EQUIPE[^\n]*"alerta_ocupacao_busca"/);
  assert.match(ler("src/lib/notifications/index.ts"), /EVENTOS_INTERNOS[^\n]*"alerta_ocupacao_busca"/);
  const props = ler("src/lib/data/properties.ts");
  const ab = props.slice(props.indexOf("async function attachBloqueios("), props.indexOf("async function attachPetsRegras("));
  assert.match(ab, /aoFalhar: \(\) => alertarFalhaDaOcupacao\(\)/);
});

test("O5d: o alerta de busca com data de entrada não envia o imóvel cuja ocupação não foi conferida", () => {
  const ab = ler("src/lib/busca/alerta-busca.ts");
  assert.match(ab, /if \(painel\.entrada && p\.ocupacaoConferida === false\) return false;/);
});

// ── a janela e os casos ───────────────────────────────────────────────────────────────────────────────────────────
const filtro = (f: Partial<FiltrosPainel>): FiltrosPainel => ({ ...FILTROS_PAINEL_VAZIOS, ...f });
const ENTRADA = "2027-01-01";
const diaN = (n: number) => new Date(Date.parse(`${ENTRADA}T00:00:00Z`) + (n - 1) * 86_400_000).toISOString().slice(0, 10);
const imovel = (extra: Record<string, unknown>) => ({ monthlyPrice: 3000, bedrooms: 1, petsAllowed: false, ...extra }) as never;

test("C1: mínimo de 60 dias e bloqueio nos dias 31 a 59, sem faixa → sai da busca", () => {
  const p = imovel({ minPeriodDays: 60, bloqueios: [{ inicio: diaN(31), fim: diaN(59) }] });
  assert.equal(passaNoPainel(p, filtro({ entrada: ENTRADA })), false);
});

test("C2: contrato à espera de assinaturas (status ativo) a partir do 10.º dia → sai da busca", async () => {
  const { ocupacaoDaBusca } = await leitura();
  const P3 = "33333333-3333-3333-3333-333333333333";
  const cli = clienteFalso({ property_blocks: [], contratos: [{ id: "c9", property_id: P3, status: "ativo", periodo: `[${diaN(10)},${diaN(70)})`, assinado_proprietario_em: null, assinado_inquilino_em: null }] });
  const lista = [{ id: P3, monthlyPrice: 3000, bedrooms: 1, petsAllowed: false, minPeriodDays: 30 }];
  await ocupacaoDaBusca(lista, { blocos: cli, contratos: cli }, { hoje: "2026-12-03" });
  assert.equal(passaNoPainel(lista[0] as never, filtro({ entrada: ENTRADA })), false);
  assert.equal(passaNoPainel(lista[0] as never, filtro({ entrada: diaN(80) })), true, "controlo: depois do contrato, aparece");
});

test("C3: mínimo da Viva (30) e bloqueio no dia 31 → continua na busca", () => {
  const p = imovel({ minPeriodDays: 30, bloqueios: [{ inicio: diaN(31), fim: diaN(40) }] });
  assert.equal(passaNoPainel(p, filtro({ entrada: ENTRADA })), true);
  const semMinimo = imovel({ bloqueios: [{ inicio: diaN(31), fim: diaN(40) }] });
  assert.equal(passaNoPainel(semMinimo, filtro({ entrada: ENTRADA })), true, "sem mínimo próprio vale o da Viva");
});

test("C4: sem data de entrada, nada sai", () => {
  const p = imovel({ minPeriodDays: 60, bloqueios: [{ inicio: diaN(1), fim: diaN(200) }] });
  assert.equal(passaNoPainel(p, filtro({})), true);
});

test("C5: faixa 1–2 meses, anúncio de 60 dias, bloqueio no dia 45 → sai da busca", () => {
  const p = imovel({ minPeriodDays: 60, bloqueios: [{ inicio: diaN(45), fim: diaN(45) }] });
  assert.equal(passaNoPainel(p, filtro({ entrada: ENTRADA, periodo: 60 })), false);
  const curto = imovel({ minPeriodDays: 30, bloqueios: [{ inicio: diaN(45), fim: diaN(45) }] });
  assert.equal(passaNoPainel(curto, filtro({ entrada: ENTRADA, periodo: 60 })), true, "controlo: anúncio de 30 cabe antes do dia 45");
});

test("C6: contrato cancelado ou encerrado no período → continua na busca", async () => {
  const { ocupacaoDaBusca } = await leitura();
  const P4 = "44444444-4444-4444-4444-444444444444";
  const cli = clienteFalso({
    property_blocks: [],
    contratos: [
      { id: "x1", property_id: P4, status: "cancelado", periodo: `[${diaN(5)},${diaN(60)})` },
      { id: "x2", property_id: P4, status: "encerrado", periodo: `[${diaN(1)},${diaN(30)})` },
    ],
  });
  const lista = [{ id: P4, monthlyPrice: 3000, bedrooms: 1, petsAllowed: false, minPeriodDays: 30 }];
  await ocupacaoDaBusca(lista, { blocos: cli, contratos: cli }, { hoje: "2026-12-03" });
  assert.equal(passaNoPainel(lista[0] as never, filtro({ entrada: ENTRADA })), true);
});

test("Janela: o mínimo da Viva é uma constante com nome, e a janela é o maior entre o início da faixa e o mínimo do anúncio", async () => {
  const { ESTADIA_MINIMA_VIVA, estadiaConferida } = await busca();
  assert.equal(ESTADIA_MINIMA_VIVA, 30);
  assert.equal(estadiaConferida({}, 0), 30);
  assert.equal(estadiaConferida({ minPeriodDays: 60 }, 0), 60);
  assert.equal(estadiaConferida({ minPeriodDays: 20 }, 0), 30);
  assert.equal(estadiaConferida({ minPeriodDays: 60 }, 60), 60);
  assert.equal(estadiaConferida({ minPeriodDays: 30 }, 120), 90);
  assert.match(ler("src/lib/busca/painel-filtros.ts"), /passaBloqueios\(p\.bloqueios, f\.entrada, f\.datasFlexiveis, estadiaConferida\(p, f\.periodo\)\)/);
});

test("O5e: imóvel com a ocupação não conferida não sai pela data (o filtro não tira por palpite); conferido, sai", () => {
  const bloqueado = { minPeriodDays: 30, bloqueios: [{ inicio: diaN(1), fim: diaN(200) }] };
  assert.equal(passaNoPainel(imovel({ ...bloqueado, ocupacaoConferida: false }), filtro({ entrada: ENTRADA })), true);
  assert.equal(passaNoPainel(imovel({ ...bloqueado, ocupacaoConferida: true }), filtro({ entrada: ENTRADA })), false, "controlo");
});
