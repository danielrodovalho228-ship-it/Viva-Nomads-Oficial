import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../../lib/fonte-sem-comentarios.ts";

/*
  E1496 — achado do Daniel no uso real (15/12, print de /dashboard/conta/dados): no cartão "Quando cada dado é pedido", o
  estado de cada linha lia-se como um glifo solto (um certo nu e um círculo vazio), não como os ícones de estado do site.
  Regra da casa (E1417 e D6): um só conjunto de ícones, zero glifo solto. O padrão das listas de estado da Conta é o de
  conta-blocos.tsx e vinculo-profissional.tsx: CheckCircle2 (o certo dentro de um círculo) para o feito e Circle para o
  pendente, do lucide-react, no mesmo tamanho. A varredura das telas da Conta e do menu achou o mesmo desvio na lista
  dos papéis (seus-papeis.tsx: um certo nu no ativo e um vazio no outro).
  A prova no ecrã é o t2505 (a 390 e a 1280 px).
  Roda: node --test --experimental-strip-types src/components/account/e1496-icones-de-estado.test.ts
*/
const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8"));
const GLIFOS = /[✓✔✗✘○●◯☐☑☒◉✅❌]/;

for (const [f, cond] of [
  ["src/components/account/degraus-perfil.tsx", "d.feito"],
  ["src/components/account/seus-papeis.tsx", "p.ativo"],
] as const) {
  test(`E1496: ${f} marca o estado com os ícones do conjunto — CheckCircle2 no feito, Circle no pendente, o mesmo tamanho`, () => {
    const s = ler(f);
    assert.match(s, /import \{[^}]*\bCheckCircle2\b[^}]*\} from "lucide-react";/);
    assert.match(s, /import \{[^}]*\bCircle\b[^}]*\} from "lucide-react";/);
    assert.doesNotMatch(s, /<Check\b/, "sem o certo nu");
    assert.doesNotMatch(s, GLIFOS, "sem glifo de texto");
    const m = s.match(new RegExp(`\\{${cond.replace(".", "\\.")} \\? <CheckCircle2 className="([^"]+)"[^/]*/> : <Circle className="([^"]+)"[^/]*/>\\}`));
    assert.ok(m, "o estado escolhe entre CheckCircle2 e Circle");
    const tamanho = (c: string) => c.split(/\s+/).filter((k) => /^(h|w|size)-/.test(k)).sort().join(" ");
    assert.equal(tamanho(m![1]), tamanho(m![2]), "o mesmo tamanho nas duas");
    assert.equal(tamanho(m![1]), "h-4 w-4");
    // IC-1 (Pista 4): a cor é o que separa "feito" de "pendente" — o feito em text-forest, o pendente em text-muted.
    const classes = (c: string) => c.split(/\s+/);
    assert.ok(classes(m![1]).includes("text-forest"), "o feito em text-forest");
    assert.ok(!classes(m![1]).includes("text-muted"), "o feito sem text-muted");
    assert.ok(classes(m![2]).includes("text-muted"), "o pendente em text-muted");
    assert.ok(!classes(m![2]).includes("text-forest"), "o pendente sem text-forest");
    // IC-2 (Pista 4): o mesmo deslocamento vertical nos dois, para o ícone ficar na altura do título em todas as linhas.
    const margem = (c: string) => classes(c).filter((k) => /^(m|mt|my|-mt|translate-y|top)-/.test(k)).sort().join(" ");
    assert.equal(margem(m![1]), margem(m![2]), "o mesmo deslocamento vertical nos dois");
  });
}

test("E1496: o texto de estado do cartão fica numa coluna só (E67c), alinhado no mesmo ponto em todas as linhas", () => {
  const s = ler("src/components/account/degraus-perfil.tsx");
  assert.match(s, /className="grid grid-cols-\[minmax\(0,1fr\)_7rem\] items-center gap-3 py-3 sm:grid-cols-\[minmax\(0,1fr\)_9rem\]"/);
  assert.match(s, /data-testid="degrau-estado"/);
});
