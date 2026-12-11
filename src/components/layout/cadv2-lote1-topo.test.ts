/*
  Ronda de conformidade do Cadastro v2 — lote 1 (o topo da moldura, igual nos 10 passos). Trava nascida vermelha.
  O protótipo aprovado (src/components/cadastro-v2/moldura.tsx, capturas docs/capturas/e1328-cadastro-v2) desenha o topo
  do site com o conteúdo no MESMO contentor do formulário e da prévia (mx-auto max-w-6xl, px-4 sm:px-8): o logótipo alinha
  com o formulário e o "Sair" com a prévia. E o "Sair" é só a palavra, sem ícone.
  O assistente real (src/components/layout/moldura-assistente.tsx, E89) tinha o topo em largura cheia (logótipo encostado
  à esquerda da janela, "Sair" à direita) e o "Sair" com um × à frente.
  O link "Precisa de ajuda?" fica (dúvida para o Gerente: é a porta de ajuda do topo, E89) e o topo continua preso
  (sticky): o que muda é só a tela.
  Roda: node --test src/components/layout/cadv2-lote1-topo.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../../lib/fonte-sem-comentarios.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(`../../${p}`, import.meta.url), "utf8"));
const real = ler("components/layout/moldura-assistente.tsx");
const prototipo = ler("components/cadastro-v2/moldura.tsx");

/** O invólucro de dentro do <header> (o primeiro <div className="…"> depois do <header>). */
const involucro = (fonte: string) => {
  const depois = fonte.slice(fonte.indexOf("<header"));
  return depois.match(/<div className="([^"]+)"/)?.[1] ?? null;
};
/** O <Link …>…</Link> do "Sair". */
const sair = (fonte: string) => {
  const fim = fonte.indexOf("Sair\n", fonte.indexOf("<header")) >= 0 ? fonte.indexOf("Sair", fonte.indexOf("<header")) : -1;
  const ini = fonte.lastIndexOf("<Link", fim);
  return fonte.slice(ini, fonte.indexOf("</Link>", fim) + 7);
};

test("o topo do site usa o contentor do protótipo (o logótipo alinha com o formulário; o Sair com a prévia)", () => {
  const p = involucro(prototipo);
  assert.equal(p, "mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-8", "o contentor do protótipo");
  const r = involucro(real);
  assert.ok(r, "o topo real tem um invólucro por dentro do <header>");
  for (const c of p!.split(" ")) assert.ok(r!.split(" ").includes(c), `o invólucro do topo real leva "${c}" (tem: ${r})`);
  // O <header> continua a ser a faixa branca com a linha de baixo, de ponta a ponta (preso, como no E89).
  assert.match(real, /<header className="[^"]*\bsticky top-0\b[^"]*\bborder-b border-line bg-white\b[^"]*"/);
  assert.doesNotMatch(real.slice(real.indexOf("<header"), real.indexOf(">", real.indexOf("<header"))), /\bpx-4\b|\bjustify-between\b/, "o padding e a distribuição saem do <header> para o contentor");
});

test("o 'Sair' é só a palavra, com a tipografia do protótipo (sem o ×)", () => {
  const s = sair(real);
  assert.match(s, /data-testid="assistente-sair"/, "é o Sair do assistente");
  assert.doesNotMatch(s, /<X\b/, "sem o ícone × à frente do Sair");
  assert.doesNotMatch(real, /import \{[^}]*\bX\b[^}]*\} from "lucide-react"/, "o × deixa de ser importado");
  assert.match(s, /className="[^"]*\btext-sm font-semibold text-ink\b[^"]*"/, "a tipografia do Sair do protótipo");
  assert.match(sair(prototipo), /className="inline-flex min-h-11 items-center text-sm font-semibold text-ink"/);
});
