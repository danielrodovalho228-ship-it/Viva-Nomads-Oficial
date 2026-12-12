/*
  O 1.º pagamento do painel de fechamento usa os valores do ACEITE (achado da Pista 3 ao morder o #4593).
  O painel de fechamento só existe depois do aceite, mas lia o anúncio do dia: o 1.º pagamento mostrado usava a limpeza
  de preparo e o aluguel actuais, não os copiados no aceite (0390; a limpeza de preparo entra na cópia com a 0395).
  Regra decidida (#4563): os valores fixam-se no aceite. Sem proposta, o painel passa a ler a cópia do aceite:
    F1  o aluguel e a limpeza de preparo da cópia mandam no 1.º pagamento, em meses e em dias, mesmo com o anúncio editado;
    F2  a limpeza de preparo 0 copiada no aceite vale (o dono não cobrava; subir depois não a cria);
    F3  cópia anterior à 0395 (limpeza null): o aluguel da cópia, a limpeza do anúncio do dia, como antes;
    F4  sem cópia (candidatura aceite antes da 0390): tudo do anúncio do dia, como antes;
    F5  a leitura da cópia: a linha guardada; sem linha, sem tabela (antes da 0390) = sem cópia; sem a coluna da limpeza
        (antes da 0395) = a cópia só com o aluguel; outra falha lança, e nada se mostra de outra fonte;
    F6  as ligações: getFechamentoContext lê a cópia só sem proposta, fora do try que engole as falhas, e o painel
        recebe o imóvel com os valores do aceite.
  Roda: node --test src/lib/contrato/fecho-primeiro-pagamento-aceite.test.ts
*/
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { pathToFileURL } from "node:url";
import { criarBanco } from "../testes/banco-falso.ts";
import { precoDoFechamento, primeiroPagamentoDoPreco, ROTULO_PREPARACAO } from "../precos.ts";
import { primeiroPagamentoDaEstadia } from "../pagamento-componentes.ts";
import { resumoContratoEmDias } from "../contrato-blocos.ts";
import { copiaDoFecho, imovelDoFecho, type CopiaDoFecho } from "./fecho-do-aceite.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

register(pathToFileURL("src/lib/contrato/e1283-harness/loader.mjs"));
const S = await import("./fecho-do-aceite-servidor.ts");
const { ValoresDoAceiteIlegiveis } = await import("./valores-do-aceite-servidor.ts");

const LEAD = "22222222-0000-4000-8000-000000000002";

/** O imóvel como o painel o recebe (só os campos do preço). */
const imovel = (monthlyPrice: number, prepFee: number) => ({
  monthlyPrice,
  prepFee,
  condoFee: 0,
  utilitiesMode: "fixed" as const,
  utilitiesEstimate: 250,
  limpezaEstadia: undefined,
  checkoutCleaningEnabled: false,
  checkoutCleaningFee: 0,
});
/** O anúncio no dia do aceite: 2.400 + contas 250, preparo 300. */
const NO_ACEITE = imovel(2400, 300);
/** O mesmo anúncio editado pelo dono DEPOIS do aceite: 3.100, preparo 450. */
const HOJE = imovel(3100, 450);

/** O 1.º pagamento como o painel (closing-flow) o calcula: em meses, e na estadia em dias (o 1.º bloco inteiro). */
type ImovelDoPainel = ReturnType<typeof imovel>;
const primeiroEmMeses = (p: ImovelDoPainel, meses = 4) => primeiroPagamentoDoPreco(precoDoFechamento(p, null, meses));
const primeiroEmDias = (p: ImovelDoPainel, dias = 45) =>
  primeiroPagamentoDaEstadia({ dias, preco: precoDoFechamento(p, null, 2), blocos: resumoContratoEmDias(dias, p.monthlyPrice, 0.12, 2).blocos, comProposta: false });
const preparoNoPainel = (p: ImovelDoPainel) => precoDoFechamento(p, null, 4).unicos.find((u) => u.rotulo === ROTULO_PREPARACAO)?.valor ?? 0;

const COPIA: CopiaDoFecho = { aluguelMensal: 2400, limpezaPreparo: 300 };

test("F1 o 1.º pagamento do painel é o do aceite (aluguel e limpeza de preparo da cópia), com o anúncio editado depois", () => {
  const painel = imovelDoFecho(HOJE, COPIA);
  assert.equal(painel.monthlyPrice, 2400, "o aluguel da cópia");
  assert.equal(painel.prepFee, 300, "a limpeza de preparo da cópia");
  assert.equal(primeiroEmMeses(painel), 2950, "2.400 + 250 + 300, não 3.100 + 250 + 450");
  assert.equal(primeiroEmMeses(painel), primeiroEmMeses(NO_ACEITE));
  assert.equal(primeiroEmDias(painel), primeiroEmDias(NO_ACEITE), "na estadia em dias, o 1.º bloco do aceite");
  assert.notEqual(primeiroEmDias(painel), primeiroEmDias(HOJE));
  assert.equal(HOJE.monthlyPrice, 3100, "o imóvel recebido não muda");
});

test("F2 a limpeza de preparo 0 copiada no aceite vale: subir depois não a cria", () => {
  const painel = imovelDoFecho(HOJE, { aluguelMensal: 2400, limpezaPreparo: 0 });
  assert.equal(painel.prepFee, 0);
  assert.equal(preparoNoPainel(painel), 0);
  assert.equal(primeiroEmMeses(painel), 2650);
});

test("F3 cópia anterior à 0395 (limpeza null): o aluguel da cópia e a limpeza do anúncio do dia, como antes", () => {
  const painel = imovelDoFecho(HOJE, { aluguelMensal: 2400, limpezaPreparo: null });
  assert.equal(painel.monthlyPrice, 2400);
  assert.equal(painel.prepFee, 450);
  assert.equal(primeiroEmMeses(painel), 2400 + 250 + 450);
});

test("F4 sem cópia (aceite anterior à 0390): tudo do anúncio do dia, como antes", () => {
  assert.deepEqual(imovelDoFecho(HOJE, null), HOJE);
  assert.equal(primeiroEmMeses(imovelDoFecho(HOJE, null)), 3800);
});

test("F5a a linha da cópia: o aluguel e a limpeza de preparo; a limpeza ausente ou inválida é null (cai para o anúncio)", () => {
  assert.deepEqual(copiaDoFecho({ aluguel_mensal: "2400.00", limpeza_preparo: "300.00" }), { aluguelMensal: 2400, limpezaPreparo: 300 });
  assert.deepEqual(copiaDoFecho({ aluguel_mensal: 2400, limpeza_preparo: 0 }), { aluguelMensal: 2400, limpezaPreparo: 0 });
  assert.deepEqual(copiaDoFecho({ aluguel_mensal: 2400, limpeza_preparo: null }), { aluguelMensal: 2400, limpezaPreparo: null });
  assert.deepEqual(copiaDoFecho({ aluguel_mensal: 2400 }), { aluguelMensal: 2400, limpezaPreparo: null });
  assert.deepEqual(copiaDoFecho({ aluguel_mensal: 2400, limpeza_preparo: -5 }), { aluguelMensal: 2400, limpezaPreparo: null });
  assert.equal(copiaDoFecho({ aluguel_mensal: 0, limpeza_preparo: 300 }), null, "sem aluguel não há cópia que valha");
  // Uma cópia sem aluguel válido nunca troca o do anúncio.
  assert.equal(imovelDoFecho(HOJE, { aluguelMensal: 0, limpezaPreparo: null }).monthlyPrice, 3100);
});

test("F5b a leitura no banco: a linha guardada; sem linha = sem cópia", async () => {
  const db = criarBanco({ valores_do_aceite: [{ lead_id: LEAD, aluguel_mensal: 2400, limpeza_preparo: 300, condominio: 0, contas_fixas: 250 }] });
  assert.deepEqual(await S.copiaParaOFecho(db.admin, LEAD), { aluguelMensal: 2400, limpezaPreparo: 300 });
  const vazio = criarBanco({ valores_do_aceite: [] });
  assert.equal(await S.copiaParaOFecho(vazio.admin, LEAD), null);
});

/** Um cliente mínimo que responde a cada select com o erro ou a linha dados (o banco falso só força XX000). */
function clienteQueResponde(respostas: (cols: string) => { data: unknown; error: { code: string; message: string } | null }) {
  const pedidos: string[] = [];
  const admin = {
    from(tabela: string) {
      assert.equal(tabela, "valores_do_aceite");
      let cols = "";
      const q = {
        select(c: string) {
          cols = c;
          pedidos.push(c);
          return q;
        },
        eq(col: string, v: string) {
          assert.equal(col, "lead_id");
          assert.equal(v, LEAD);
          return q;
        },
        maybeSingle: async () => respostas(cols),
      };
      return q;
    },
  };
  return { admin, pedidos };
}

test("F5c banco sem a 0390 (tabela ausente): sem cópia, o caminho de antes", async () => {
  for (const code of ["42P01", "PGRST205"]) {
    const c = clienteQueResponde(() => ({ data: null, error: { code, message: "relation does not exist" } }));
    assert.equal(await S.copiaParaOFecho(c.admin, LEAD), null, code);
  }
});

test("F5d banco sem a 0395 (sem a coluna da limpeza): a cópia só com o aluguel; a limpeza cai para o anúncio", async () => {
  for (const code of ["42703", "PGRST204"]) {
    const c = clienteQueResponde((cols) =>
      cols.includes("limpeza_preparo") ? { data: null, error: { code, message: "column limpeza_preparo does not exist" } } : { data: { aluguel_mensal: 2400 }, error: null },
    );
    assert.deepEqual(await S.copiaParaOFecho(c.admin, LEAD), { aluguelMensal: 2400, limpezaPreparo: null }, code);
    assert.equal(c.pedidos.length, 2, `${code}: lê de novo, sem a coluna`);
    assert.ok(!c.pedidos[1].includes("limpeza_preparo"));
  }
});

test("F5e outra falha lança (nada se mostra de outra fonte), também na segunda leitura", async () => {
  const db = criarBanco({ valores_do_aceite: [{ lead_id: LEAD, aluguel_mensal: 2400, limpeza_preparo: 300 }] });
  db.falhas.add("valores_do_aceite:select");
  await assert.rejects(() => S.copiaParaOFecho(db.admin, LEAD), ValoresDoAceiteIlegiveis);
  const segunda = clienteQueResponde((cols) =>
    cols.includes("limpeza_preparo") ? { data: null, error: { code: "42703", message: "sem coluna" } } : { data: null, error: { code: "XX000", message: "caiu" } },
  );
  await assert.rejects(() => S.copiaParaOFecho(segunda.admin, LEAD), ValoresDoAceiteIlegiveis);
});

const ler = (p: string) => fonteSemComentarios(readFileSync(p, "utf8"));
const corpoDe = (fonte: string, inicio: string) => {
  const i = fonte.indexOf(inicio);
  assert.ok(i >= 0, inicio);
  const fim = fonte.indexOf("\n}\n", i);
  return fonte.slice(i, fim < 0 ? undefined : fim);
};

test("F6 as ligações: o contexto do fechamento lê a cópia só sem proposta, fora do try, e o painel recebe o imóvel do aceite", () => {
  const ctx = corpoDe(ler("src/lib/data/leads-actions.ts"), "export async function getFechamentoContext(");
  const leitura = ctx.search(/copiaParaOFecho\(/);
  assert.ok(leitura > 0, "lê a cópia do aceite");
  assert.match(ctx, /!proposta[^;]*copiaParaOFecho\(/, "só sem proposta");
  // Asserção alterada (Proposta e contrato, fatia 3): a cópia lida uma vez serve ao imóvel e à origem dos valores.
  assert.match(ctx, /const copiaDoAceite = !proposta && adminPre \? await copiaParaOFecho\(adminPre, lead\.id as string\) : null;/, "lê a cópia uma vez");
  assert.match(ctx, /imovelDoFecho\(property, copiaDoAceite\)/, "aplica a cópia ao imóvel do painel");
  const fimDoTry = ctx.indexOf("if (foraDoFecho) return null;");
  assert.ok(fimDoTry > 0 && leitura > fimDoTry, "fora do try: uma falha da leitura não vira o anúncio do dia");
  const retorno = ctx.slice(ctx.lastIndexOf("return {"));
  assert.match(retorno, /property: imovelDoPainel,/, "o painel recebe o imóvel com os valores do aceite");
  assert.doesNotMatch(retorno, /^\s*property,\s*$/m, "não o anúncio do dia");
});
