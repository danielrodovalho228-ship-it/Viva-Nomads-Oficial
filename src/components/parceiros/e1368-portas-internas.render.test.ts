/*
  E1368 — portas internas (ORDEM-DUET-2182), parte desenhada: os .tsx REAIS no harness (e1368-render-harness).
   • Serviços (painel do morador e do dono): flag desligada → sem cartões de categoria, sem a frase e sem o "Como
     funciona"; o dono fica só com o cartão "Avaliação do imóvel"; o morador não vê o painel. Ligada → como hoje.
   • Estadia, "Precisa de ajuda com a mudança?": desligada → o cartão não aparece. Ligada → como hoje.
   • Guia de fotos: desligada → sem "Ver fotógrafos parceiros". Ligada → como hoje.
   • Estadia do dono, cartão "Depois da saída" (ORDEM-DUET-2192): desligada → sem o link "Parceiros do imóvel". Ligada → como hoje.
   • O mesmo cartão (ORDEM-DUET-2195): desligada → não promete o pedido automático; diz que a limpeza fica com o dono. Ligada → como hoje.
  Roda: node --test src/components/parceiros/e1368-portas-internas.render.test.ts
*/
import assert from "node:assert/strict";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";

register("./e1368-render-harness/loader.mjs", import.meta.url);
const { ServicosPainel } = await import("./servicos-painel.tsx");
const { CartaoAjudaMudanca, CartaoDepoisDaSaida } = await import("../automacao/cartoes-estadia.tsx");
const { GuiaFotos } = await import("../fotos/guia-fotos.tsx");

const FLAG = "NEXT_PUBLIC_PARCEIROS_SERVICOS_PUBLICO";
function comFlag<T>(valor: string | undefined, f: () => T): T {
  const antes = process.env[FLAG];
  if (valor === undefined) delete process.env[FLAG];
  else process.env[FLAG] = valor;
  try {
    return f();
  } finally {
    if (antes === undefined) delete process.env[FLAG];
    else process.env[FLAG] = antes;
  }
}
/** Nenhuma porta para as páginas escondidas (buscar, fotógrafos, página do parceiro). */
const SEM_PORTA = /href="\/parceiros\/(?!avaliadores|ativar)/;

const avaliacao = { href: "/dashboard/vistoria/avaliacao" };

test("R1 — Serviços, flag desligada: o morador não vê o painel; o dono vê só a Avaliação do imóvel", () => {
  for (const v of [undefined, "", "off"]) {
    comFlag(v, () => {
      assert.equal(renderToStaticMarkup(h(ServicosPainel, { cidade: "Uberlândia" })), "", `morador (${v})`);
      const dono = renderToStaticMarkup(h(ServicosPainel, { cidade: "Uberlândia", avaliacao }));
      assert.doesNotMatch(dono, SEM_PORTA, `dono (${v})`);
      assert.doesNotMatch(dono, /data-testid="servicos-(limpeza|lavanderia|manutencao|mudanca|fotografia)"/);
      assert.doesNotMatch(dono, /servicos-como-funciona|Parceiros aprovados pela Viva/);
      assert.match(dono, /data-testid="servicos-avaliacao"[^>]*>|href="\/dashboard\/vistoria\/avaliacao"/);
      assert.ok(dono.includes("Avaliação do imóvel"));
    });
  }
});

test("R2 — Serviços, flag ligada: como hoje (cartões de categoria para a busca, frase e Como funciona)", () => {
  comFlag("on", () => {
    const morador = renderToStaticMarkup(h(ServicosPainel, { cidade: "Uberlândia" }));
    assert.match(morador, /href="\/parceiros\/buscar\?categoria=limpeza&amp;cidade=Uberl%C3%A2ndia"/);
    assert.match(morador, /data-testid="servicos-como-funciona"/);
    assert.ok(morador.includes("Parceiros aprovados pela Viva em Uberlândia."));
    assert.doesNotMatch(morador, /servicos-avaliacao/);
    const dono = renderToStaticMarkup(h(ServicosPainel, { cidade: null, avaliacao }));
    assert.match(dono, /servicos-avaliacao/);
    assert.match(dono, /href="\/parceiros\/buscar\?categoria=/);
  });
});

const sugestao = (parceiros: { nome: string; slug: string; categoria: string }[]) => ({ momento: "entrada", parceiros }) as never;

test("R3 — Estadia, 'Precisa de ajuda com a mudança?': desligada não aparece (com ou sem parceiros); ligada como hoje", () => {
  const com = sugestao([{ nome: "Ana Mudanças", slug: "ana-mudancas", categoria: "mudanca" }]);
  const sem = sugestao([]);
  comFlag(undefined, () => {
    assert.equal(renderToStaticMarkup(h(CartaoAjudaMudanca, { dados: com })), "");
    assert.equal(renderToStaticMarkup(h(CartaoAjudaMudanca, { dados: sem })), "");
  });
  comFlag("on", () => {
    assert.match(renderToStaticMarkup(h(CartaoAjudaMudanca, { dados: com })), /href="\/parceiros\/ana-mudancas"/);
    assert.match(renderToStaticMarkup(h(CartaoAjudaMudanca, { dados: sem })), /href="\/parceiros\/buscar\?categoria=mudanca"/);
  });
});

test("R4 — Guia de fotos: desligada sem 'Ver fotógrafos parceiros'; ligada como hoje", () => {
  comFlag(undefined, () => {
    const html = renderToStaticMarkup(h(GuiaFotos, {}));
    assert.doesNotMatch(html, SEM_PORTA);
    assert.ok(!html.includes("Ver fotógrafos parceiros"));
    assert.ok(!html.includes("Prefere um profissional?"));
    assert.ok(html.includes("Dicas rápidas"), "o resto do guia continua");
  });
  comFlag("on", () => {
    const html = renderToStaticMarkup(h(GuiaFotos, {}));
    assert.match(html, /href="\/parceiros\/fotografos"/);
  });
});

test("R5 — Estadia do dono, cartão 'Depois da saída' (ORDEM-DUET-2192): desligada sem o link 'Parceiros do imóvel'; ligada como hoje", () => {
  const vazio = { pedidos: [], fixos: [] };
  const fixo = { pedidos: [], fixos: [{ categoria: "limpeza" as const, parceiro: "Lara Limpezas", status: "ativo", modo: "automatico" }] };
  const LINK = /href="\/dashboard\/imoveis\/imovel-1\/parceiros"|depois-da-saida-parceiros|Parceiros do imóvel/;
  for (const v of [undefined, "", "off"]) {
    comFlag(v, () => {
      for (const dados of [vazio, fixo]) {
        const html = renderToStaticMarkup(h(CartaoDepoisDaSaida, { dados, propertyId: "imovel-1" }));
        assert.doesNotMatch(html, LINK, `flag ${String(v)}`);
        assert.ok(html.includes("Depois da saída"), "o cartão continua");
      }
    });
  }
  comFlag("on", () => {
    for (const dados of [vazio, fixo]) {
      const html = renderToStaticMarkup(h(CartaoDepoisDaSaida, { dados, propertyId: "imovel-1" }));
      assert.match(html, /href="\/dashboard\/imoveis\/imovel-1\/parceiros"/);
      assert.match(html, /data-testid="depois-da-saida-parceiros"/);
    }
  });
});

test("R6 — Estadia do dono, cartão 'Depois da saída' (ORDEM-DUET-2195): desligada não promete o pedido automático; ligada como hoje", () => {
  const vazio = { pedidos: [], fixos: [] };
  const ativo = { pedidos: [], fixos: [{ categoria: "limpeza" as const, parceiro: "Lara Limpezas", status: "ativo", modo: "automatico" }] };
  const convite = { pedidos: [], fixos: [{ categoria: "limpeza" as const, parceiro: "Lara Limpezas", status: "pendente", modo: "automatico" }] };
  const PROMESSA = /5 dias antes|a Viva pede|o pedido sai|pede a limpeza/i;
  for (const v of [undefined, "", "off"]) {
    comFlag(v, () => {
      for (const dados of [vazio, ativo, convite]) {
        const html = renderToStaticMarkup(h(CartaoDepoisDaSaida, { dados, propertyId: "imovel-1" }));
        assert.doesNotMatch(html, PROMESSA, `flag ${String(v)}`);
        assert.match(html, /data-testid="depois-da-saida-manual"/);
        assert.ok(html.includes("A limpeza depois da saída fica com você"), "a leitura manual");
      }
    });
  }
  comFlag("on", () => {
    const html = (dados: object) => renderToStaticMarkup(h(CartaoDepoisDaSaida, { dados: dados as never, propertyId: "imovel-1" }));
    assert.ok(html(ativo).includes("o pedido sai 5 dias antes da saída."));
    assert.ok(html(convite).includes("aguardando o parceiro aceitar o convite."));
    assert.ok(html(vazio).includes("Escolha um parceiro e a Viva pede a limpeza 5 dias antes de cada saída."));
    for (const d of [vazio, ativo, convite]) assert.doesNotMatch(html(d), /depois-da-saida-manual/);
  });
});
