/*
  Pista 3, mordida do #4726 (cabeça 60b6f911): 29 mutantes sobre motivo-aparelho.ts, o hook e a linha do motivo.
  14 sobreviviam. Estas travas matam os 13 que não são equivalentes:
   A3 a sonda fica no aparelho · G3 setItem que lança na gravação conta como guardado · L2 saúde "verdadeira" sem ser true
   D2/D3/D4 as bordas do deslocamento (botão a começar no fim da janela, fundo no topo, barra escondida com topo 0)
   H2/H3/H4 o hook confirma "só nesta visita" e desliga a promessa quando a gravação falha
   C2/C4/C6/C7 a linha do motivo diz "só nesta visita", só sobe o botão com escolha por salvar, e a cada mudança do painel.
  Equivalente (não precisa de trava): D6 (`>` → `>=`), porque com fundo == limite as duas formas devolvem 0.
  Roda: node --test src/lib/anuncio/e4726-motivo-aparelho-pista3.test.ts
*/
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { armazenamentoDoAparelho, deslocamentoAcimaDaBarra, gravarMotivosNoAparelho, lerMotivosDoAparelho } from "./motivo-aparelho.ts";

function memoria(opts: { quebraSet?: boolean } = {}): Storage & { chaves: () => string[] } {
  const m = new Map<string, string>();
  return {
    get length() { return m.size; },
    clear: () => m.clear(),
    key: (i: number) => [...m.keys()][i] ?? null,
    getItem: (k: string) => (m.has(k) ? m.get(k)! : null),
    removeItem: (k: string) => void m.delete(k),
    setItem: (k: string, v: string) => {
      if (opts.quebraSet) throw new DOMException("quota", "QuotaExceededError");
      m.set(k, v);
    },
    chaves: () => [...m.keys()],
  } as Storage & { chaves: () => string[] };
}

test("P3-A3 a sonda não fica no aparelho de quem lê (só a escolha, quando salva)", () => {
  const s = memoria();
  assert.ok(armazenamentoDoAparelho(() => s));
  assert.deepEqual(s.chaves(), []);
  assert.equal(gravarMotivosNoAparelho(armazenamentoDoAparelho(() => s), { motivos: ["viagem_longa"], saude: false }), true);
  assert.deepEqual(s.chaves(), ["vn:motivos-estadia"]);
});

test("P3-G3 a gravação que lança (cota cheia depois da sonda) não conta como guardada", () => {
  let lanca = false;
  const base = memoria();
  const s = { ...base, getItem: base.getItem, removeItem: base.removeItem, setItem: (k: string, v: string) => {
    if (lanca) throw new DOMException("quota", "QuotaExceededError");
    base.setItem(k, v);
  } } as Storage;
  const a = armazenamentoDoAparelho(() => s);
  assert.ok(a, "a sonda passou");
  lanca = true;
  assert.equal(gravarMotivosNoAparelho(a, { motivos: ["viagem_longa"], saude: false }), false);
});

test("P3-L2 saúde só volta com a autorização guardada como true (nem 'true', nem 1)", () => {
  for (const saude of ["true", 1, "sim"]) {
    const s = memoria();
    s.setItem("vn:motivos-estadia", JSON.stringify({ motivos: ["tratamento_medico", "viagem_longa"], saude }));
    assert.deepEqual(lerMotivosDoAparelho(s), { motivos: ["viagem_longa"], saudeConsentida: false }, String(saude));
  }
});

test("P3-D2/D3/D4 as bordas: botão a começar no fim da janela, fundo no topo, barra escondida (topo 0)", () => {
  // D2: o botão começa exactamente no fim da janela — está fora dela, não puxa a página.
  assert.equal(deslocamentoAcimaDaBarra({ topo: 844, fundo: 884 }, 844, 669.5), 0);
  // D3: o fundo do botão no topo da janela (já passou) — não puxa, mesmo com uma barra fixa colada ao topo.
  assert.equal(deslocamentoAcimaDaBarra({ topo: -40, fundo: 0 }, 844, 5), 0);
  // D4: a barra fixa escondida (display:none dá topo 0) conta como sem barra: o limite é o fim da janela.
  assert.equal(deslocamentoAcimaDaBarra({ topo: 700, fundo: 740 }, 844, 0), 0);
  assert.equal(deslocamentoAcimaDaBarra({ topo: 820, fundo: 860 }, 844, 0), 860 - (844 - 12));
});

const fonte = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

test("P3-H2/H3/H4 o hook grava conferindo e, se não guardou, desliga a promessa e diz 'só nesta visita'", () => {
  const src = fonte("../../components/property/use-motivos-estadia.ts");
  assert.match(src, /const guardou = gravarMotivosNoAparelho\(aparelho\(\), \{ motivos: v\.valor\.motivos_estadia, saude: v\.valor\.saude \}\);/);
  assert.match(src, /setEstado\(\(e\) => \(\{ \.\.\.e, motivos: v\.valor\.motivos_estadia, saudeConsentida: v\.valor\.saude, aparelho: guardou \}\)\);/);
  assert.match(src, /if \(!guardou\) return \{ ok: true, soNestaVisita: true \};/);
});

test("P3-C2/C4/C6/C7 a linha do motivo: confirmação 'só nesta visita', botão sobe só com escolha por salvar, a cada mudança", () => {
  const src = fonte("../../components/property/motivo-do-perto.tsx");
  assert.match(src, /setSoNestaVisita\("soNestaVisita" in r && r\.soNestaVisita === true\);/);
  assert.match(src, /\{soNestaVisita \? "O bloco já está na ordem nova, só nesta visita: este navegador não deixa guardar a escolha\." : "Motivo salvo\. O bloco já está na ordem nova\."\}/);
  assert.match(src, /if \(!el \|\| !naoSalva\) return;/);
  assert.match(src, /\}, \[escolhas, naoSalva, consentimento, erro\]\);/);
});
