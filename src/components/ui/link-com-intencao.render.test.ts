/*
  O Link da casa em comportamento (#4867, mordida da Pista 3, comentário 7831262631). A regra pura e o texto do ficheiro
  já estavam presos; aqui corre o link.tsx REAL e lê-se o `prefetch` que ele entrega ao next/link:
   • no painel, o link nasce SEM pré-carregar (false) — o painel não pré-carrega ao aparecer;
   • o toque, o rato e o foco ligam mesmo a intenção: a pintura seguinte entrega null (o padrão do Next);
   • fora do painel nada muda: o next/link não recebe a chave prefetch.
  Roda: node --test src/components/ui/link-com-intencao.render.test.ts
*/
import assert from "node:assert/strict";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";

register("./link-harness/loader.mjs", import.meta.url);

type Props = Record<string, unknown>;
type Capturas = { __linkCapturas?: Props[]; __ganchos?: unknown };
const G = globalThis as Capturas;

/** As props que o next/link recebeu numa pintura com o React verdadeiro. */
function pintar(arvore: unknown): Props[] {
  G.__linkCapturas = [];
  renderToStaticMarkup(arvore as Parameters<typeof renderToStaticMarkup>[0]);
  const c = G.__linkCapturas;
  G.__linkCapturas = undefined;
  return c;
}

const real = await import("./link.tsx");
const Link = real.default as unknown as (p: Props) => unknown;
const Painel = real.PreCarregarComIntencao as unknown as (p: { children: unknown }) => unknown;

test("React verdadeiro, no painel: o link nasce sem pré-carregar (prefetch=false)", () => {
  const [p] = pintar(h(Painel as never, null, h(Link as never, { href: "/dashboard/pedidos" }, "Pedidos")));
  assert.ok(p, "o next/link foi pintado");
  assert.ok("prefetch" in p, "no painel o Link entrega a chave prefetch ao Next");
  assert.equal(p.prefetch, false, "sem intenção, não pré-carrega ao aparecer");
});

test("React verdadeiro, fora do painel (site público): nada muda — o next/link não recebe prefetch", () => {
  const [p] = pintar(h(Link as never, { href: "/buscar" }, "Buscar"));
  assert.ok(p, "o next/link foi pintado");
  assert.equal("prefetch" in p, false, "fora do painel fica o padrão do Next");
});

test("React verdadeiro: o prefetch escolhido à mão vale dentro e fora do painel", () => {
  const [dentro] = pintar(h(Painel as never, null, h(Link as never, { href: "/", prefetch: true }, "Início")));
  const [fora] = pintar(h(Link as never, { href: "/", prefetch: false }, "Início"));
  assert.equal(dentro.prefetch, true);
  assert.equal(fora.prefetch, false);
});

// ——— Modo com ganchos: o mesmo link.tsx, com useState/useContext de teste (o contrato do React), para disparar eventos.
const comGanchos = await import("./link.tsx?ganchos" as string);
const LinkG = comGanchos.default as (p: Props) => { props: Props };
const PainelG = comGanchos.PreCarregarComIntencao as (p: { children: unknown }) => { type: unknown; props: { value: unknown } };

/** Uma montagem do Link: `pintura()` corre o componente com o estado guardado e devolve as props do next/link. */
function montar(props: Props, noPainel: boolean) {
  const prov = PainelG({ children: null });
  const montagem = { estado: [] as unknown[], indice: 0, pinturasPedidas: 0 };
  const pintura = () => {
    montagem.indice = 0;
    G.__ganchos = { montagem, contextos: noPainel ? new Map([[prov.type, prov.props.value]]) : undefined };
    try {
      return LinkG(props).props;
    } finally {
      G.__ganchos = undefined;
    }
  };
  return { pintura, montagem };
}

test("a montagem do painel entrega o contexto ligado (PreCarregarComIntencao value=true)", () => {
  assert.equal(PainelG({ children: null }).props.value, true);
});

for (const evento of ["onTouchStart", "onMouseEnter", "onFocus"] as const) {
  test(`no painel, ${evento} liga a intenção: a pintura seguinte pré-carrega (prefetch=null) e o handler de quem usa corre`, () => {
    const chamados: string[] = [];
    const { pintura, montagem } = montar({ href: "/dashboard/mensagens", [evento]: () => chamados.push(evento) }, true);
    const antes = pintura();
    assert.equal(antes.prefetch, false, "antes da intenção, não pré-carrega");
    (antes[evento] as (e: unknown) => void)({});
    assert.ok(montagem.pinturasPedidas >= 1, "a intenção pede nova pintura");
    const depois = pintura();
    assert.equal(depois.prefetch, null, "depois da intenção, o padrão do Next (pré-carrega)");
    assert.deepEqual(chamados, [evento], "o handler de quem usa o link continua a correr");
  });
}

test("fora do painel, o toque não muda nada: nem prefetch, nem pintura pedida", () => {
  const { pintura, montagem } = montar({ href: "/buscar" }, false);
  const antes = pintura();
  assert.equal("prefetch" in antes, false);
  (antes.onTouchStart as (e: unknown) => void)({});
  assert.equal(montagem.pinturasPedidas, 0);
  assert.equal("prefetch" in pintura(), false);
});
