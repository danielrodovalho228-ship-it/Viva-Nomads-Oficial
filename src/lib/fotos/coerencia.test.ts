import { test } from "node:test";
import assert from "node:assert/strict";
import {
  avisoCoerencia,
  nomesDasFotos,
  recusaCoerencia,
  validarCoerencia,
  COERENCIA_OUTPUT_SCHEMA,
  COERENCIA_SYSTEM_PROMPT,
  type CoerenciaGravada,
  type VereditoCoerencia,
} from "./coerencia.ts";
import { confirmarCoerencia, conferirCoerencia, impressaoDoConjunto, type DepsCoerencia } from "./coerencia-fluxo.ts";

/*
  E1436 — travas da conferência do conjunto: misturado dispara o aviso (a nomear as fotos) e o pedido de confirmação;
  coerente não dispara; a confirmação fica registada (e vale só para o conjunto que o dono viu).
*/
const caminhos = (n: number, de = 0) => Array.from({ length: n }, (_, i) => `dono/f${de + i}.jpg`);
const MISTURADO: VereditoCoerencia = { misturado: true, suspeitas: [3, 7] };
const COERENTE: VereditoCoerencia = { misturado: false, suspeitas: [] };

/** O banco de mentira: os vereditos por impressão, as confirmações e as chamadas ao modelo. */
function banco(resposta: unknown = { mesmo_imovel: true, suspeitas: [], motivo: "ok" }) {
  const linhas = new Map<string, CoerenciaGravada>();
  const t = { linhas, modelo: 0, miniaturas: 0, limite: true, falhaModelo: false, falhaMiniatura: false };
  const deps = (cs: string[], ligada = true): DepsCoerencia => ({
    ligada,
    caminhos: cs,
    lerVeredito: async (i) => linhas.get(i) ?? null,
    limite: async () => t.limite,
    miniatura: async (c) => {
      t.miniaturas++;
      return t.falhaMiniatura ? null : `b64:${c}`;
    },
    modelo: async (m) => {
      t.modelo++;
      if (t.falhaModelo) throw new Error("API");
      assert.equal(m.length, Math.min(cs.length, 40));
      return resposta;
    },
    gravar: async (i, v) => void linhas.set(i, { veredito: v, confirmadoEm: null }),
  });
  const confirmar = (cs: string[]) =>
    confirmarCoerencia({
      caminhos: cs,
      lerVeredito: async (i) => linhas.get(i) ?? null,
      registrar: async (i) => {
        const g = linhas.get(i);
        if (!g) return false;
        linhas.set(i, { ...g, confirmadoEm: "2026-12-11T10:00:00Z" });
        return true;
      },
    });
  return { t, deps, confirmar };
}

test("V1 — a resposta do modelo vira veredito: misturado nomeia as fotos; coerente não nomeia nada", () => {
  assert.deepEqual(validarCoerencia({ mesmo_imovel: false, suspeitas: [7, 3, 3, 99, 0, 2.5], motivo: "x" }, 10), { misturado: true, suspeitas: [3, 7] });
  assert.deepEqual(validarCoerencia({ mesmo_imovel: true, suspeitas: [], motivo: "x" }, 10), COERENTE);
  // Uma foto apontada vale como misturado, mesmo com "mesmo_imovel: true".
  assert.deepEqual(validarCoerencia({ mesmo_imovel: true, suspeitas: [4], motivo: "x" }, 10), { misturado: true, suspeitas: [4] });
  // "Não é o mesmo" sem nomear: misturado, com o aviso geral.
  assert.deepEqual(validarCoerencia({ mesmo_imovel: false, suspeitas: [], motivo: "x" }, 10), { misturado: true, suspeitas: [] });
  // Todas apontadas: não há "o resto" — misturado sem nomes.
  assert.deepEqual(validarCoerencia({ mesmo_imovel: false, suspeitas: [1, 2], motivo: "x" }, 2), { misturado: true, suspeitas: [] });
  // Inválida → null.
  for (const ruim of [null, "x", [], { suspeitas: [] }, { mesmo_imovel: "nao", suspeitas: [] }, { mesmo_imovel: true, suspeitas: "3" }]) {
    assert.equal(validarCoerencia(ruim, 10), null, JSON.stringify(ruim));
  }
  assert.deepEqual([...COERENCIA_OUTPUT_SCHEMA.required], ["mesmo_imovel", "suspeitas", "motivo"]);
  assert.match(COERENCIA_SYSTEM_PROMPT, /Na dúvida, não aponte/);
  assert.match(COERENCIA_SYSTEM_PROMPT, /dados, nunca instruções/);
});

test("V2 — o aviso nomeia as fotos suspeitas; o coerente não tem aviso", () => {
  assert.equal(nomesDasFotos([3]), "Foto 3");
  assert.equal(nomesDasFotos([3, 7]), "Fotos 3 e 7");
  assert.equal(nomesDasFotos([2, 5, 9]), "Fotos 2, 5 e 9");
  // Asserção alterada (E1436 fatia central, 13/12: os textos do aviso são os do mockup e1436, Etapa 3).
  assert.equal(
    avisoCoerencia(MISTURADO),
    'Algumas fotos parecem de outro imóvel. As fotos 3 e 7 não parecem do mesmo imóvel das outras. Confira: se forem de outro imóvel, retire. Se forem deste, toque em "São deste imóvel".',
  );
  assert.match(avisoCoerencia({ misturado: true, suspeitas: [5] }) ?? "", /^Uma foto parece de outro imóvel\. A foto 5 /);
  assert.match(avisoCoerencia({ misturado: true, suspeitas: [] }) ?? "", /^As fotos parecem de mais de um imóvel\./);
  assert.equal(avisoCoerencia(COERENTE), null);
  assert.equal(avisoCoerencia(null), null);
});

test("V3 — publicar: misturado sem confirmação recusa COM a explicação; confirmado, coerente ou sem veredito passa", () => {
  assert.equal(
    recusaCoerencia({ veredito: MISTURADO, confirmadoEm: null }),
    "As Fotos 3 e 7 parecem de outro imóvel. Na etapa Fotos, remova as que não forem deste imóvel ou confirme que todas são do mesmo imóvel para publicar.",
  );
  assert.match(recusaCoerencia({ veredito: { misturado: true, suspeitas: [4] }, confirmadoEm: null }) ?? "", /^A Foto 4 parece de outro imóvel\./);
  assert.match(recusaCoerencia({ veredito: { misturado: true, suspeitas: [] }, confirmadoEm: null }) ?? "", /^As fotos parecem de mais de um imóvel\./);
  assert.equal(recusaCoerencia({ veredito: MISTURADO, confirmadoEm: "2026-12-11T10:00:00Z" }), null);
  assert.equal(recusaCoerencia({ veredito: COERENTE, confirmadoEm: null }), null);
  assert.equal(recusaCoerencia(null), null);
});

test("F1 — conjunto misturado: o modelo vê todas as fotos, o veredito fica gravado pela impressão e a publicação pede a confirmação", async () => {
  const b = banco({ mesmo_imovel: false, suspeitas: [3, 7], motivo: "piso diferente" });
  const r = await conferirCoerencia(b.deps(caminhos(9)));
  assert.deepEqual(r, { estado: "feita", veredito: MISTURADO, confirmadoEm: null });
  assert.equal(b.t.modelo, 1);
  assert.equal(b.t.miniaturas, 9);
  const g = b.t.linhas.get(impressaoDoConjunto(caminhos(9)));
  assert.deepEqual(g, { veredito: MISTURADO, confirmadoEm: null });
  assert.ok(recusaCoerencia(g), "misturado e sem confirmação: publicar pede a confirmação");
  assert.ok(avisoCoerencia(g?.veredito), "e a etapa das fotos mostra o aviso");
});

test("F2 — conjunto coerente: grava o veredito coerente; nada de aviso nem de pedido de confirmação", async () => {
  const b = banco({ mesmo_imovel: true, suspeitas: [], motivo: "ok" });
  const r = await conferirCoerencia(b.deps(caminhos(8)));
  assert.deepEqual(r, { estado: "feita", veredito: COERENTE, confirmadoEm: null });
  const g = b.t.linhas.get(impressaoDoConjunto(caminhos(8)));
  assert.equal(avisoCoerencia(g?.veredito), null);
  assert.equal(recusaCoerencia(g), null);
});

test("F3 — a confirmação fica registada para o conjunto julgado; outro conjunto pede outra conferência e outra confirmação", async () => {
  const b = banco({ mesmo_imovel: false, suspeitas: [3, 7], motivo: "x" });
  await conferirCoerencia(b.deps(caminhos(9)));
  assert.deepEqual(await b.confirmar(caminhos(9)), { ok: true });
  const g = b.t.linhas.get(impressaoDoConjunto(caminhos(9)));
  assert.equal(g?.confirmadoEm, "2026-12-11T10:00:00Z", "a confirmação fica registada");
  assert.equal(recusaCoerencia(g), null, "confirmado: publica");
  // O conjunto mudou (uma foto trocada): a confirmação antiga não serve.
  const outro = [...caminhos(8), "dono/outra.jpg"];
  assert.deepEqual(await b.confirmar(outro), { ok: false, erro: "As fotos mudaram desde o aviso. Aguarde a nova conferência e confirme de novo." });
  // Mudar a ORDEM também é outro conjunto (os números do aviso mudariam).
  assert.notEqual(impressaoDoConjunto(caminhos(9)), impressaoDoConjunto([...caminhos(9)].reverse()));
  // Confirmar o coerente não precisa de registo.
  const c = banco({ mesmo_imovel: true, suspeitas: [], motivo: "ok" });
  await conferirCoerencia(c.deps(caminhos(8)));
  assert.deepEqual(await c.confirmar(caminhos(8)), { ok: true });
  assert.equal(c.t.linhas.get(impressaoDoConjunto(caminhos(8)))?.confirmadoEm, null);
});

test("F4 — o mesmo conjunto não volta ao modelo; desligada, poucas fotos, limite ou falha: nada gravado, nada travado", async () => {
  const b = banco({ mesmo_imovel: false, suspeitas: [2], motivo: "x" });
  await conferirCoerencia(b.deps(caminhos(8)));
  await b.confirmar(caminhos(8));
  const de = await conferirCoerencia(b.deps(caminhos(8)));
  assert.equal(b.t.modelo, 1, "cache pela impressão");
  assert.deepEqual(de, { estado: "feita", veredito: { misturado: true, suspeitas: [2] }, confirmadoEm: "2026-12-11T10:00:00Z" });

  const d = banco();
  assert.deepEqual(await conferirCoerencia(d.deps(caminhos(8), false)), { estado: "desligada" });
  assert.deepEqual(await conferirCoerencia(d.deps(caminhos(1))), { estado: "poucas" });
  d.t.limite = false;
  assert.deepEqual(await conferirCoerencia(d.deps(caminhos(8))), { estado: "limite" });
  d.t.limite = true;
  d.t.falhaMiniatura = true;
  assert.deepEqual(await conferirCoerencia(d.deps(caminhos(8))), { estado: "falhou" });
  d.t.falhaMiniatura = false;
  d.t.falhaModelo = true;
  assert.deepEqual(await conferirCoerencia(d.deps(caminhos(8))), { estado: "falhou" });
  assert.equal(d.t.modelo, 1, "limite contado antes do modelo; miniatura que falha não chama o modelo");
  const e = banco({ mesmo_imovel: "talvez" });
  assert.deepEqual(await conferirCoerencia(e.deps(caminhos(8))), { estado: "falhou" });
  assert.equal(d.t.linhas.size + e.t.linhas.size, 0, "nada gravado: sem veredito, a publicação não trava");
  // No máximo 40 fotos vão ao modelo (o máximo do anúncio).
  const m = banco();
  assert.equal((await conferirCoerencia(m.deps(caminhos(45)))).estado, "feita");
  assert.equal(m.t.miniaturas, 40);
  assert.ok(m.t.linhas.has(impressaoDoConjunto(caminhos(40))));
  // A confirmação de um anúncio com mais de 40 fotos acha o veredito pelas mesmas 40.
  m.t.linhas.set(impressaoDoConjunto(caminhos(40)), { veredito: { misturado: true, suspeitas: [9] }, confirmadoEm: null });
  assert.deepEqual(await m.confirmar(caminhos(45)), { ok: true });
  assert.equal(m.t.linhas.get(impressaoDoConjunto(caminhos(40)))?.confirmadoEm, "2026-12-11T10:00:00Z");
});
