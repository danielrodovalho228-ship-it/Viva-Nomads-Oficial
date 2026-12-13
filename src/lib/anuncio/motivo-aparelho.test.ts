/*
  Defeito do Gerente (prova do Zeus em produção, 14/12, ficha ube-001): a linha do motivo promete "A troca muda o bloco e
  fica neste aparelho." O Zeus escolheu saúde, salvou, recarregou: voltou a "Prefiro não dizer". Reproduzido em produção
  com o armazenamento do site bloqueado: o setItem falhava, o erro era engolido e a tela confirmava "Motivo salvo" com a
  promessa do aparelho. Cura: gravar e CONFERIR a releitura; a promessa "fica neste aparelho" só quando o aparelho guarda;
  quando não guarda, a frase e a confirmação dizem "vale só nesta visita".
*/
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { armazenamentoDoAparelho, gravarMotivosNoAparelho, lerMotivosDoAparelho } from "./motivo-aparelho.ts";

function memoria(opts: { quebraSet?: boolean; esquece?: boolean } = {}): Storage {
  const m = new Map<string, string>();
  return {
    get length() { return m.size; },
    clear: () => m.clear(),
    key: (i: number) => [...m.keys()][i] ?? null,
    getItem: (k: string) => (m.has(k) ? m.get(k)! : null),
    removeItem: (k: string) => void m.delete(k),
    setItem: (k: string, v: string) => {
      if (opts.quebraSet) throw new DOMException("quota", "QuotaExceededError");
      if (!opts.esquece) m.set(k, v);
    },
  } as Storage;
}
const bloqueado = () => {
  throw new DOMException("The operation is insecure.", "SecurityError");
};

test("aparelho que guarda: grava, confere e relê depois do recarregamento (o caso do Zeus com armazenamento normal)", () => {
  const s = memoria();
  const a = armazenamentoDoAparelho(() => s);
  assert.ok(a);
  assert.equal(gravarMotivosNoAparelho(a, { motivos: ["tratamento_medico"], saude: true }), true);
  // "recarregar": um leitor novo sobre o mesmo armazenamento
  const depois = lerMotivosDoAparelho(armazenamentoDoAparelho(() => s));
  assert.deepEqual(depois, { motivos: ["tratamento_medico"], saudeConsentida: true });
});

test("armazenamento bloqueado (SecurityError): o aparelho NÃO guarda — nada de promessa", () => {
  const a = armazenamentoDoAparelho(bloqueado);
  assert.equal(a, null);
  assert.equal(gravarMotivosNoAparelho(a, { motivos: ["viagem_longa"], saude: false }), false);
  assert.deepEqual(lerMotivosDoAparelho(a), { motivos: null, saudeConsentida: false });
});

test("setItem que lança (cota zero, modo privado antigo): o aparelho não guarda", () => {
  assert.equal(armazenamentoDoAparelho(() => memoria({ quebraSet: true })), null);
});

test("setItem que não lança mas não guarda: a releitura apanha", () => {
  const s = memoria({ esquece: true });
  assert.equal(armazenamentoDoAparelho(() => s), null, "a sonda apanha o armazenamento que não guarda");
  assert.equal(gravarMotivosNoAparelho(s, { motivos: ["viagem_longa"], saude: false }), false);
});

test("saúde sem a autorização guardada não volta (a regra de sempre)", () => {
  const s = memoria();
  s.setItem("vn:motivos-estadia", JSON.stringify({ motivos: ["tratamento_medico", "viagem_longa"], saude: false }));
  assert.deepEqual(lerMotivosDoAparelho(s), { motivos: ["viagem_longa"], saudeConsentida: false });
});

test("o hook usa a gravação conferida e não engole a falha com a promessa do aparelho", () => {
  const src = readFileSync(new URL("../../components/property/use-motivos-estadia.ts", import.meta.url), "utf8");
  assert.match(src, /gravarMotivosNoAparelho\(/);
  assert.match(src, /armazenamentoDoAparelho\(/);
  assert.doesNotMatch(src, /localStorage\.setItem/);
  const comp = readFileSync(new URL("../../components/property/location-nearby.tsx", import.meta.url), "utf8");
  assert.match(comp, /aparelho=\{motivo\.aparelho\}/);
});
