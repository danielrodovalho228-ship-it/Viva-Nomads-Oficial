/* Roda: node --test src/lib/e1322-fechamento-sem-parcelado.test.ts
  E1322, dúvida 1 (ORDEM-DUET-1866 B / 1867 B): o fechamento deixa de oferecer "Parcelado no cartão". Tira-se a ESCOLHA,
  não a coluna: a tela e o servidor só conhecem a caução à vista; o banco continua a aceitar 'preauth_cartao' (check da
  0026, sem migração) e a área do dono continua a nomear as linhas antigas. Um fechamento novo nunca o grava.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "./fonte-sem-comentarios.ts";
import { FORMA_CAUCAO_DO_FECHAMENTO } from "./caucao.ts";
import { linhasCaucaoPorBloco } from "./contratos/area-dono.ts";
import { estadoCaucao } from "./caucao-estado.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(join(process.cwd(), p), "utf8"));
const FECHO = "src/app/(dashboard)/dashboard/fechamento/closing-flow.tsx";

test("P1 a forma da caução de um fechamento novo é à vista", () => {
  assert.equal(FORMA_CAUCAO_DO_FECHAMENTO, "avista");
});

test("P2 o servidor grava sempre a forma do fechamento: nunca 'preauth_cartao', venha o que vier do cliente", () => {
  const acoes = ler("src/lib/data/actions.ts");
  assert.equal((acoes.match(/caucao_forma: FORMA_CAUCAO_DO_FECHAMENTO,/g) ?? []).length, 1);
  assert.equal((acoes.match(/caucao_forma:/g) ?? []).length, 1, "um só sítio grava a forma");
  assert.doesNotMatch(acoes, /preauth_cartao/);
  assert.doesNotMatch(acoes, /input\.caucaoForma/, "o pedido do cliente não decide a forma");
  assert.match(acoes, /caucaoForma\?: "avista";/);
});

test("P3 a tela do fechamento não oferece o parcelado: sem escolha, sem parcelas, envia à vista", () => {
  const f = ler(FECHO);
  for (const proibido of ["Parcelado no cartão", "parcelado", "preauth_cartao", "caucaoParcelas", "setCaucaoForma", "MAX_PARCELAS", "valorParcela", "instituição emissora", "à vista ou parcelado"]) {
    assert.ok(!f.includes(proibido), `ainda tem: ${proibido}`);
  }
  assert.match(f, /caucaoForma: FORMA_CAUCAO_DO_FECHAMENTO,/);
  // Fica: a pergunta (F42), a forma à vista e a frase do valor e do destino (poupança).
  assert.ok(f.includes("Como o morador vai pagar a caução?"));
  assert.ok(f.includes("À vista (Pix/boleto)"));
  assert.ok(f.includes("O valor é seu — devolvido ao"));
  assert.ok(f.includes("O depósito vai para uma <strong>conta poupança</strong>"));
});

test("P4 a coluna fica: o banco aceita 'preauth_cartao' (0026) e nenhuma migração tira o valor", () => {
  const m = readFileSync(join(process.cwd(), "supabase/migrations/0026_contrato_fracionado.sql"), "utf8");
  assert.match(m, /check \(caucao_forma in \('avista','preauth_cartao'\)\)/);
  const outras = readdirSync(join(process.cwd(), "supabase/migrations")).filter((n) => n.endsWith(".sql") && n !== "0026_contrato_fracionado.sql");
  for (const n of outras) {
    const sql = readFileSync(join(process.cwd(), "supabase/migrations", n), "utf8");
    assert.doesNotMatch(sql, /constraint[^;]*caucao_forma|caucao_forma[^;]*check/i, `${n} mexe no check da forma`);
  }
});

test("P5 as linhas antigas continuam nomeadas na área do dono", () => {
  const blocos = [{ id: "b1", numeroBloco: 1, caucao: 1600, caucaoForma: "preauth_cartao", caucaoStatus: "comprovada" }];
  const pagamentos: never[] = [];
  const l = linhasCaucaoPorBloco([{ id: "c1", propertyTitle: "Apto", blocos, pagamentos, caucao: estadoCaucao({ blocos, pagamentos }) }]);
  assert.equal(l[0].forma, "Pré-autorização no cartão");
});

test("P6 código morto sai: a biblioteca da caução não guarda parcelas nem o destino do parcelado (ORDEM-DUET-1879, 3)", () => {
  const c = ler("src/lib/caucao.ts");
  for (const morto of ["FormaPagamentoCaucao", "DestinoValor", "MAX_PARCELAS", "valorParcela", "destinoValor", "parcelado", "emissor"]) {
    assert.ok(!c.includes(morto), `caucao.ts ainda tem: ${morto}`);
  }
  // Ninguém no código os importa ou nomeia.
  const fontes: string[] = [];
  const andar = (d: string) => {
    for (const e of readdirSync(join(process.cwd(), d), { withFileTypes: true })) {
      const p = `${d}/${e.name}`;
      if (e.isDirectory()) andar(p);
      else if (/\.(ts|tsx)$/.test(e.name) && p !== "src/lib/e1322-fechamento-sem-parcelado.test.ts") fontes.push(p);
    }
  };
  andar("src");
  for (const p of fontes) {
    const f = ler(p);
    for (const morto of ["FormaPagamentoCaucao", "DestinoValor", "MAX_PARCELAS", "valorParcela", "destinoValor"]) {
      assert.ok(!f.includes(morto), `${p} ainda nomeia: ${morto}`);
    }
  }
});
