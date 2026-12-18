/*
  A estadia curta da prova da saída (ordem do coordenador, 17/12). scripts/teste/semente-estadia-curta.mjs semeia, SÓ no
  banco de TESTE, uma estadia do proprietario2 com a inquilino1 que termina hoje (a última noite é hoje; a saída, amanhã
  de manhã), com 31 dias de duração; scripts/teste/limpar-estadia-curta.mjs apaga só o que leva a marca.
  O que a semente escreve é só o NASCIMENTO da estadia (imóvel pausado, contrato ativo, as duas datas de assinatura, as
  instruções, a caução recebida e confirmada, a vistoria de entrada aberta item a item). Nada do fim: nem concluido_em,
  nem chaves_entregues_em, nem a limpeza, nem o acerto, nem a vistoria de saída — esses nascem das portas do produto.
  Roda: node --test tests/teste/ordem-semente-estadia-curta.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CONTAS_REGISTADAS, DONO, MARCA, MORADOR, datasDaEstadia, garantirEstadiaCurta, linhasDaEstadia, planoDaSemente, portoSupabase, travaDaSementeCurta } from "../../scripts/teste/semente-estadia-curta.mjs";
import { DOCUMENTOS_QUE_FICAM, TABELAS_SEM_CASCATA, alvoDaLimpeza, limparEstadiaCurta, resumoDosDocumentos } from "../../scripts/teste/limpar-estadia-curta.mjs";

const ENV_OK = {
  TESTE_SUPABASE_URL: "https://sslopjrgkqbpekvniakl.supabase.co",
  PRODUCAO_SUPABASE_HOST: "esezeutgtycekfosxplk.supabase.co",
  TESTE_SUPABASE_SERVICE_ROLE_KEY: "chave-falsa",
  TESTE_SENHA: "uma-senha-de-teste-com-16+",
};
const HOJE = new Date("2026-12-17T15:00:00Z"); // 12:00 de Brasília
const dono = { id: "d-1", email: DONO, role: "owner", is_teste: true };
const morador = { id: "m-1", email: MORADOR, role: "tenant", is_teste: true };

test("as contas, a marca e quem é quem", () => {
  assert.equal(DONO, "proprietario2@vivanomads.com.br");
  assert.equal(MORADOR, "inquilino1@vivanomads.com.br");
  assert.equal(MARCA, "[semente] estadia curta 17/12");
});

test("D1 as datas encurtam pelo calendário, não pela regra: 31 dias, a última noite hoje, a saída amanhã (dia de Brasília)", () => {
  assert.deepEqual(datasDaEstadia(HOJE), { inicio: "2026-11-17", fim: "2026-12-17", saida: "2026-12-18", dias: 31 });
  // 01:00 UTC de 18/12 ainda é 17/12 em Brasília.
  assert.equal(datasDaEstadia(new Date("2026-12-18T01:00:00Z")).fim, "2026-12-17");
  // O mínimo de 30 dias da casa (DIAS_MIN_ESTADIA) fica de pé.
  assert.ok(datasDaEstadia(HOJE).dias >= 30);
});

test("P1 plano: as duas contas de teste certas e nada semeado → criar; já semeada → nada (idempotente)", () => {
  assert.deepEqual(planoDaSemente({ dono, morador, marcados: [] }), { acao: "criar" });
  assert.deepEqual(planoDaSemente({ dono, morador, marcados: [{ id: "p-1" }] }), { acao: "nada", imovelId: "p-1" });
});

test("P2 recusas: conta em falta, conta que não é de teste, papel trocado, mais de um imóvel marcado", () => {
  assert.match(String(planoDaSemente({ dono: null, morador, marcados: [] }).motivo), /proprietario2/);
  assert.match(String(planoDaSemente({ dono, morador: null, marcados: [] }).motivo), /inquilino1/);
  // De teste = is_teste, ou registada em excecoes-de-dominio.json (a inquilino1 do banco de teste não tem is_teste:
  // a corrida 50051309345 recusou por isso, sem escrever nada). Uma conta fora das duas: recusa, com o email e o valor.
  const estranha = { id: "x-1", email: "alguem@exemplo.com", role: "tenant", is_teste: null };
  assert.match(String(planoDaSemente({ dono: { ...dono, email: "outro@exemplo.com", is_teste: false }, morador, marcados: [] }).motivo), /outro@exemplo\.com não é de teste \(is_teste = false/);
  assert.match(String(planoDaSemente({ dono, morador: estranha, marcados: [] }).motivo), /alguem@exemplo\.com não é de teste/);
  assert.ok(CONTAS_REGISTADAS.includes(MORADOR) && CONTAS_REGISTADAS.includes(DONO));
  assert.deepEqual(planoDaSemente({ dono, morador: { ...morador, is_teste: null }, marcados: [] }), { acao: "criar" });
  assert.deepEqual(planoDaSemente({ dono, morador: { ...estranha, is_teste: true }, marcados: [] }), { acao: "criar" });
  assert.match(String(planoDaSemente({ dono: { ...dono, role: "tenant" }, morador, marcados: [] }).motivo), /proprietário/);
  assert.equal(planoDaSemente({ dono, morador, marcados: [{ id: "a" }, { id: "b" }] }).acao, "erro");
  // Pista 3 (#4847): o morador não pode ser dono nem equipe; e a exceção é pelo email registado, nunca pelo domínio.
  for (const role of ["owner", "admin"]) assert.match(String(planoDaSemente({ dono, morador: { ...morador, role }, marcados: [] }).motivo), /morador/);
  const real = { id: "r-1", email: "pessoa.real@vivanomads.com.br", role: "tenant", is_teste: null };
  assert.match(String(planoDaSemente({ dono, morador: real, marcados: [] }).motivo), /pessoa\.real@vivanomads\.com\.br não é de teste/);
});

test("L1 as linhas: o nascimento da estadia pelas regras da casa, com a marca, e NADA do fim", () => {
  const l = linhasDaEstadia({ donoId: "d-1", moradorId: "m-1", hoje: HOJE });
  assert.equal(l.imovel.title, MARCA);
  // Ativo (como numa estadia real): pausado, o RLS não deixa a inquilino1 ler a vistoria (corrida 50068997216).
  assert.equal(l.imovel.status, "active");
  assert.ok(!("pausa_motivo" in l.imovel));
  assert.ok(l.imovel.description.includes(MARCA));
  assert.equal(l.contrato.status, "ativo");
  assert.equal(l.contrato.garantia, "caucao");
  assert.equal(l.contrato.prazo_total_dias, 31);
  assert.equal(l.contrato.tenant_id, "m-1");
  assert.equal((l.contrato as Record<string, unknown>).lead_id, undefined, "sem lead (a semente não inventa candidatura)");
  // As assinaturas: antes do início, como num contrato assinado a tempo.
  assert.ok(l.contrato.assinado_inquilino_em < "2026-11-17" && l.contrato.assinado_proprietario_em < "2026-11-17");
  // O bloco e a caução pela regra da casa (blocosEmDias: 50% do valor, até 3 aluguéis).
  assert.equal(l.bloco.inicio, "2026-11-17");
  assert.equal(l.bloco.fim, "2026-12-17");
  assert.equal(l.bloco.status, "ativo");
  assert.equal(l.bloco.caucao, Math.round(l.bloco.valor * 0.5));
  assert.equal(l.pagamentoCaucao.tipo, "caucao");
  assert.equal(l.pagamentoCaucao.valor, l.bloco.caucao);
  assert.equal(l.pagamentoCaucao.confirmado_pelo_inquilino, true);
  assert.equal(l.pagamentoCaucao.observacao, MARCA);
  // O 1º aluguel pago e confirmado (sem ele a estadia fica "Aguardando 1º pagamento"; corrida 50067712912).
  assert.equal(l.pagamentoAluguel.tipo, "aluguel");
  assert.equal(l.pagamentoAluguel.valor, l.bloco.valor);
  assert.equal(l.pagamentoAluguel.confirmado_pelo_inquilino, true);
  assert.equal(l.pagamentoAluguel.observacao, MARCA);
  assert.ok(l.checkin.instrucoes.startsWith(MARCA));
  assert.equal(l.conferenciaEntrada.tipo, "entrada");
  assert.equal(l.conferenciaEntrada.regime, "item_a_item");
  assert.ok(l.itensEntrada.length >= 3);
  for (const i of l.itensEntrada) {
    assert.equal(i.parte, "inquilino", "na entrada quem captura é o morador");
    assert.ok(i.descricao.startsWith(MARCA));
    assert.ok(i.descricao.length <= 300);
  }
  // Nada do fim: a semente nunca escreve o estado final.
  const tudo = JSON.stringify(l);
  for (const proibido of ["concluido_em", "chaves_entregues_em", "fechada_em", "encerrado", "concluido", "devolvida", "parceiro_pedidos", "caucao_acertos", "saida\"", "prazo_em"])
    assert.ok(!tudo.includes(proibido), `a semente não escreve ${proibido}`);
});

test("T1 travas: a da semente (só o banco de testes, nunca produção) e a chave de serviço", () => {
  assert.deepEqual(travaDaSementeCurta(ENV_OK), []);
  assert.ok(travaDaSementeCurta({ ...ENV_OK, TESTE_SUPABASE_URL: "https://esezeutgtycekfosxplk.supabase.co" }).some((e) => /produção/.test(e)));
  assert.ok(travaDaSementeCurta({ ...ENV_OK, PRODUCAO_SUPABASE_HOST: "" }).length > 0);
  assert.ok(travaDaSementeCurta({ ...ENV_OK, TESTE_SUPABASE_SERVICE_ROLE_KEY: "" }).some((e) => /SERVICE_ROLE/.test(e)));
});

function portoFalso(o: { dono?: typeof dono | null; morador?: typeof morador | null; marcados?: { id: string }[] } = {}) {
  const escritas: string[] = [];
  return {
    escritas,
    porto: {
      async acharConta(email: string) {
        return email === DONO ? (o.dono === undefined ? dono : o.dono) : o.morador === undefined ? morador : o.morador;
      },
      async imoveisMarcados() {
        return o.marcados ?? [];
      },
      async criarEstadia(l: ReturnType<typeof linhasDaEstadia>) {
        escritas.push(l.imovel.title);
        return { imovelId: "p-1", contratoId: "c-1" };
      },
    },
  };
}

test("S1 pelo porto: cria uma vez; a segunda corrida não escreve; nas recusas não escreve nada", async () => {
  const a = portoFalso();
  assert.deepEqual(await garantirEstadiaCurta(a.porto, HOJE), { resultado: "criada", imovelId: "p-1", contratoId: "c-1" });
  assert.deepEqual(a.escritas, [MARCA]);
  const b = portoFalso({ marcados: [{ id: "p-9" }] });
  assert.deepEqual(await garantirEstadiaCurta(b.porto, HOJE), { resultado: "ja-existe", imovelId: "p-9" });
  assert.deepEqual(b.escritas, []);
  const c = portoFalso({ morador: null });
  await assert.rejects(garantirEstadiaCurta(c.porto, HOJE), /inquilino1/);
  assert.deepEqual(c.escritas, []);
});

test("C0 (Pista 3) a limpeza recusa sem a conta do proprietario2 e não apaga nada", async () => {
  const passos: string[] = [];
  const porto = { async acharConta() { return null; }, async imoveisMarcados() { passos.push("ler"); return []; } };
  await assert.rejects(limparEstadiaCurta(porto as never), /proprietario2/);
  assert.deepEqual(passos, []);
});

test("C1 a limpeza só mira o que tem a marca, do proprietario2", () => {
  assert.deepEqual(alvoDaLimpeza({ donoId: "d-1", imoveis: [{ id: "p-1", owner_id: "d-1", title: MARCA }] }), { imoveis: ["p-1"] });
  assert.deepEqual(alvoDaLimpeza({ donoId: "d-1", imoveis: [] }), { imoveis: [] });
  // Título sem a marca exacta, ou de outro dono: recusa (nunca apaga por engano).
  assert.throws(() => alvoDaLimpeza({ donoId: "d-1", imoveis: [{ id: "p-1", owner_id: "d-1", title: `${MARCA} (outra)` }] }), /marca/);
  assert.throws(() => alvoDaLimpeza({ donoId: "d-1", imoveis: [{ id: "p-1", owner_id: "x-2", title: MARCA }] }), /proprietario2/);
});

test("C2 a limpeza apaga primeiro o que fica órfão (on delete set null) e depois o imóvel; relê e confere zero", async () => {
  assert.deepEqual(
    TABELAS_SEM_CASCATA.map((t) => `${t.tabela}.${t.coluna}`),
    // ASSERÇÃO ALTERADA (decisão do coordenador 17/12, passo único de limpeza no fim do exercício): documentos_fiscais
    // sai da lista do que se apaga — é imutável e sem DELETE (0083 documentos_fiscais_sem_delete); fica, desligada da
    // estadia pelo on delete set null, que a 0376 deixa passar (os ids só mudam para NULL).
    ["service_orders.contrato_id", "parceiro_pedidos.contrato_id", "conforto_pendencias.contrato_id", "avaliacoes.contrato_id"],
  );
  assert.deepEqual(
    DOCUMENTOS_QUE_FICAM.map((t) => `${t.tabela}.${t.coluna}`),
    ["documentos_fiscais.contrato_id", "documentos_fiscais.encerramento_contrato_id"],
  );
  const passos: string[] = [];
  let imoveis = [{ id: "p-1", owner_id: "d-1", title: MARCA }];
  const porto = {
    async acharConta() {
      return dono;
    },
    async imoveisMarcados() {
      return imoveis;
    },
    async contratosDosImoveis(ids: string[]) {
      passos.push(`contratos:${ids}`);
      return ["c-1"];
    },
    async apagarPor(tabela: string, coluna: string, ids: string[]) {
      passos.push(`apagar:${tabela}.${coluna}:${ids}`);
    },
    async documentosFiscais(ids: string[]) {
      passos.push(`ler-documentos:${ids}`);
      return imoveis.length ? [{ id: "nf-1", tipo: "termo_devolucao_caucao", numero: "TDC-1", valor: 1353, owner_id: "d-1", locador_doc: "123", contrato_id: "c-1", encerramento_contrato_id: null }] : [];
    },
    async apagarFotos(contratoIds: string[]) {
      passos.push(`fotos:${contratoIds}`);
    },
    async apagarImoveis(ids: string[]) {
      passos.push(`imoveis:${ids}`);
      imoveis = [];
    },
  };
  // ASSERÇÃO ALTERADA (decisão do coordenador 17/12): o resultado leva o resumo das notas que ficam, antes e depois.
  const r = await limparEstadiaCurta(porto);
  assert.equal(r.imoveis, 1);
  assert.equal(r.contratos, 1);
  assert.deepEqual(r.documentos, [{ id: "nf-1", tipo: "termo_devolucao_caucao", numero: "TDC-1", valor: 1353, do_proprietario: true, doc_do_locador: true }]);
  assert.equal(r.documentosAindaLigados, 0);
  assert.ok(!passos.some((p) => p.startsWith("apagar:documentos_fiscais")), "nunca tenta apagar nota fiscal");
  assert.ok(passos.indexOf("ler-documentos:c-1") < passos.indexOf("imoveis:p-1"), "lê as notas antes de apagar");
  assert.equal(passos[0], "contratos:p-1");
  // ASSERÇÃO ALTERADA (decisão 17/12): o último passo passou a ser a releitura das notas (confere que ficaram desligadas);
  // o último que apaga continua a ser o imóvel.
  assert.equal(passos.at(-1), "ler-documentos:c-1");
  assert.equal(passos.filter((p) => !p.startsWith("ler-documentos")).at(-1), "imoveis:p-1");
  assert.ok(passos.includes("fotos:c-1"), "apaga as fotos da vistoria");
  assert.ok(passos.indexOf("fotos:c-1") < passos.indexOf("imoveis:p-1"));
  for (const t of TABELAS_SEM_CASCATA) {
    const k = passos.indexOf(`apagar:${t.tabela}.${t.coluna}:c-1`);
    assert.ok(k > 0 && k < passos.indexOf("imoveis:p-1"), `${t.tabela}.${t.coluna} antes do imóvel`);
  }
  // Sem nada marcado: não apaga nada.
  const vazio = { ...porto, async imoveisMarcados() { return []; } };
  passos.length = 0;
  assert.deepEqual(await limparEstadiaCurta(vazio), { imoveis: 0, contratos: 0, documentos: [], documentosAindaLigados: 0 }); // ASSERÇÃO ALTERADA (decisão 17/12): o resultado ganhou o resumo das notas
  assert.deepEqual(passos, []);
  // Se a releitura ainda acha o imóvel, é erro (não "limpo").
  const teimoso = { ...porto, async imoveisMarcados() { return [{ id: "p-1", owner_id: "d-1", title: MARCA }]; }, async apagarImoveis() {} };
  await assert.rejects(limparEstadiaCurta(teimoso), /ainda/);
  // Se uma nota fiscal continua ligada ao contrato depois de apagar o imóvel, é erro (o set null não correu).
  const ligada = { ...porto, async documentosFiscais() { return [{ id: "nf-1", tipo: "recibo_aluguel", numero: "R-1", valor: 1, owner_id: "d-1", locador_doc: null, contrato_id: "c-1", encerramento_contrato_id: null }]; } };
  imoveis = [{ id: "p-1", owner_id: "d-1", title: MARCA }];
  await assert.rejects(limparEstadiaCurta(ligada), /ligada/);
});

test("C3 o resumo das notas nunca leva o CPF/CNPJ, só se ele existe e se a nota é do proprietario2", () => {
  const r = resumoDosDocumentos([{ id: "nf-1", tipo: "comprovante_caucao", numero: "CC-9", valor: 1653, owner_id: "x-9", locador_doc: "12345678900", contrato_id: "c-1", encerramento_contrato_id: null }], "d-1");
  assert.deepEqual(r, [{ id: "nf-1", tipo: "comprovante_caucao", numero: "CC-9", valor: 1653, do_proprietario: false, doc_do_locador: true }]);
  assert.ok(!JSON.stringify(r).includes("12345678900"));
  assert.equal(resumoDosDocumentos([{ id: "n", tipo: "t", numero: "1", valor: 0, owner_id: "d-1", locador_doc: "  ", contrato_id: null, encerramento_contrato_id: null }], "d-1")[0].doc_do_locador, false);
});

test("W1 o workflow: dois modos só à mão, cada um só com o seu passo, e a semente geral fica de fora", () => {
  const wf = readFileSync(new URL("../../.github/workflows/semear-teste.yml", import.meta.url), "utf8");
  for (const input of ["semente_estadia_curta", "limpar_estadia_curta"]) assert.match(wf, new RegExp(`${input}:\\s*\\n\\s*description:[^\\n]*\\n\\s*type: boolean\\s*\\n\\s*default: false`));
  assert.match(wf, /if: \$\{\{ inputs\.semente_estadia_curta \}\}\n(.*\n){0,8}\s+run: node scripts\/teste\/semente-estadia-curta\.mjs/);
  assert.match(wf, /if: \$\{\{ inputs\.limpar_estadia_curta \}\}\n(.*\n){0,8}\s+run: node scripts\/teste\/limpar-estadia-curta\.mjs/);
  for (const l of wf.split("\n").filter((x) => /if: \$\{\{ !inputs\.aprovar_documento_z066/.test(x))) {
    assert.match(l, /!inputs\.semente_estadia_curta/);
    assert.match(l, /!inputs\.limpar_estadia_curta/);
  }
});

test("P1 (Pista 3, V16) o porto grava cada pagamento como o produto hoje: o aluguel e a caução, os dois com o bloco (0367)", async () => {
  const inseridos: { tabela: string; linha: Record<string, unknown> }[] = [];
  let n = 0;
  const admin = {
    from(tabela: string) {
      return {
        insert(linha: Record<string, unknown>) {
          inseridos.push({ tabela, linha });
          const id = `${tabela}-${++n}`;
          const feito = { data: { id }, error: null };
          return { select: () => ({ single: async () => feito }), then: (ok: (v: unknown) => unknown) => Promise.resolve({ error: null }).then(ok) };
        },
      };
    },
    storage: { from: () => ({ upload: async () => ({ error: null }) }) },
  };
  const l = linhasDaEstadia({ donoId: "d-1", moradorId: "m-1", hoje: HOJE });
  await portoSupabase(admin as never).criarEstadia(l);
  const bloco = inseridos.find((i) => i.tabela === "contrato_blocos");
  assert.ok(bloco, "o bloco é gravado");
  const blocoId = "contrato_blocos-3";
  const pagamentos = inseridos.filter((i) => i.tabela === "pagamentos_bloco").map((i) => ({ tipo: i.linha.tipo, bloco_id: i.linha.bloco_id }));
  assert.deepEqual(pagamentos, [
    { tipo: "aluguel", bloco_id: blocoId },
    { tipo: "caucao", bloco_id: blocoId },
  ]);
});
