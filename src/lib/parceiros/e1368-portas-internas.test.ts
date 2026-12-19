/*
  E1368 — portas internas (ORDEM-DUET-2182). As portas de dentro do produto que levam às páginas públicas de SERVIÇOS
  seguem a mesma flag (NEXT_PUBLIC_PARCEIROS_SERVICOS_PUBLICO): com ela desligada, nenhuma aparece nem liga para o 404
  (cartões e botões somem; e-mails, sino e push vão sem o link); com ela ligada, tudo como hoje.
  Parte pura e estática da trava. O render dos componentes reais está em
  src/components/parceiros/e1368-portas-internas.render.test.ts.
  Roda: node --test src/lib/parceiros/e1368-portas-internas.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { abasDoPainelParceiro, hrefDaPorta, portaParaServicoEscondido } from "./portas-servicos.ts";
import { acoesDaEstadia, type ContratoDaEstadia } from "../estadia/acoes.ts";
import { destinoMinhaPagina } from "./minha-pagina.ts";
import { linkOutroParceiro } from "./pedido.ts";
import { montarNotificacao } from "../notifications/montar-email.ts";
import { urlDoAviso } from "../notifications/avisos.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { pedidosDoEvento, type ContratoDoEvento, type Vinculo } from "../automacao/pedidos-do-evento.ts";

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
const DESLIGADA = [undefined, "", "off"] as const;

const ESCONDIDAS = ["/parceiros/buscar", "/parceiros/buscar?categoria=limpeza&cidade=Uberl%C3%A2ndia", "/parceiros/fotografos?cidade=X", "/parceiros/ana-limpezas", "/parceiros/ana-limpezas#orcamento"];
const FICAM = ["/parceiros", "/parceiros?seja=1#quero-ser-parceiro", "/parceiros/avaliadores", "/parceiros/avaliadores?x=1", "/parceiros/ativar?t=abc", "/dashboard/servicos", "/dashboard/parceiro#editor-pagina", "/parceirosx/buscar", ""];

test("P1 — a regra única: com a flag desligada, só /parceiros/buscar, /fotografos e a página do parceiro são portas escondidas", () => {
  for (const v of DESLIGADA)
    comFlag(v, () => {
      for (const h of ESCONDIDAS) assert.equal(portaParaServicoEscondido(h), true, `${v}: ${h}`);
      for (const h of FICAM) assert.equal(portaParaServicoEscondido(h), false, `${v}: ${h}`);
      assert.equal(portaParaServicoEscondido(null), false);
    });
  comFlag("on", () => {
    for (const h of [...ESCONDIDAS, ...FICAM]) assert.equal(portaParaServicoEscondido(h), false, h);
  });
  // O parâmetro explícito vence o ambiente (as funções puras recebem a decisão de quem as chama).
  comFlag("on", () => assert.equal(portaParaServicoEscondido("/parceiros/buscar", false), true));
  comFlag(undefined, () => assert.equal(portaParaServicoEscondido("/parceiros/buscar", true), false));
});

test("P2 — hrefDaPorta: desligada devolve null para a porta escondida; ligada devolve o mesmo href", () => {
  comFlag(undefined, () => {
    for (const h of ESCONDIDAS) assert.equal(hrefDaPorta(h), null, h);
    for (const h of FICAM.filter(Boolean)) assert.equal(hrefDaPorta(h), h, h);
  });
  comFlag("on", () => {
    for (const h of ESCONDIDAS) assert.equal(hrefDaPorta(h), h, h);
  });
});

const contrato: ContratoDaEstadia = { id: "c1", fase: "durante", conversaId: "v1", imovelId: "i1", cidade: "Uberlândia", instrucoesLiberadas: true };

test("P3 — estadia: 'Pedir limpeza' e 'Pedir manutenção' saem com a flag desligada (morador e dono); ligada, como hoje", () => {
  for (const papel of ["inquilino", "proprietario"] as const) {
    comFlag(undefined, () => {
      const a = acoesDaEstadia(papel, contrato);
      assert.deepEqual(a.filter((x) => x.chave === "limpeza" || x.chave === "manutencao"), [], papel);
      for (const x of a) assert.equal(portaParaServicoEscondido(x.href, false), false, x.href);
      assert.ok(a.some((x) => x.chave === "contrato"), "o resto da folha continua");
    });
    comFlag("on", () => {
      const a = acoesDaEstadia(papel, contrato);
      assert.deepEqual(
        a.filter((x) => x.chave === "limpeza" || x.chave === "manutencao").map((x) => [x.rotulo, x.href]),
        [
          ["Pedir limpeza", "/parceiros/buscar?categoria=limpeza&cidade=Uberl%C3%A2ndia&imovel=i1"],
          ["Pedir manutenção", "/parceiros/buscar?categoria=manutencao&cidade=Uberl%C3%A2ndia&imovel=i1"],
        ],
      );
    });
  }
});

test("P4 — 'Abrir minha página' (Imóveis fixos): desligada leva ao editor do painel, mesmo publicada; ligada, à página pública", () => {
  const pub = { status: "publicado", slug: "ana-limpezas" };
  comFlag(undefined, () => assert.deepEqual(destinoMinhaPagina(pub), { href: "/dashboard/parceiro#editor-pagina", novaAba: false }));
  comFlag("on", () => assert.deepEqual(destinoMinhaPagina(pub), { href: "/parceiros/ana-limpezas", novaAba: true }));
});

const SITE = "https://vivanomads.com.br";
const CASOS_EMAIL = [
  { event: "parceiro_pedido_recusado", pushUrl: linkOutroParceiro("limpeza"), botao: "Pedir a outro parceiro" },
  { event: "parceiro_pedido_recusado", pushUrl: undefined, botao: "Pedir a outro parceiro" },
  { event: "saida_sem_parceiro", pushUrl: "/parceiros/buscar?categoria=limpeza", botao: "Buscar limpeza" },
  { event: "saida_sem_parceiro", pushUrl: undefined, botao: "Buscar limpeza" },
] as const;

test("P5 — e-mails 'Pedir a outro parceiro' e 'Buscar limpeza': desligada, sem botão e sem link (HTML e texto); ligada, como hoje", () => {
  for (const c of CASOS_EMAIL) {
    comFlag(undefined, () => {
      const m = montarNotificacao({ siteUrl: SITE, event: c.event, pushUrl: c.pushUrl });
      assert.equal(m.botao, null, c.event);
      assert.doesNotMatch(m.html, /\/parceiros\//, c.event);
      assert.doesNotMatch(m.text, /\/parceiros\//, c.event);
      assert.ok(!m.html.includes(c.botao), c.event);
    });
    comFlag("on", () => {
      const m = montarNotificacao({ siteUrl: SITE, event: c.event, pushUrl: c.pushUrl });
      assert.equal(m.botao, c.botao, c.event);
      assert.ok(m.html.includes(`${SITE}/parceiros/buscar`), c.event);
    });
  }
  // Os outros e-mails não mudam com a flag (ex.: o convite de parceria vai para /parceiros, que redirecciona).
  const outro = (v: string | undefined) => comFlag(v, () => montarNotificacao({ siteUrl: SITE, event: "parceria_convite" }));
  assert.equal(outro(undefined).html, outro("on").html);
  assert.equal(outro(undefined).botao, "Completar o pedido");
});

test("P6 — sino: o aviso grava sem link quando o destino é porta escondida (desligada); ligada, o mesmo link", () => {
  comFlag(undefined, () => {
    for (const h of ESCONDIDAS) assert.equal(urlDoAviso(h), null, h);
    assert.equal(urlDoAviso("/dashboard/servicos"), "/dashboard/servicos");
  });
  comFlag("on", () => {
    for (const h of ESCONDIDAS) assert.equal(urlDoAviso(h), h, h);
  });
});

test("P7 — painel do parceiro: a aba 'Cartão para divulgar' (QR da página pública) sai com a flag desligada", () => {
  const ABAS = [
    { id: "pagina", rotulo: "Página" },
    { id: "cartao", rotulo: "Cartão para divulgar" },
  ];
  comFlag(undefined, () => assert.deepEqual(abasDoPainelParceiro(ABAS).map((a) => a.id), ["pagina"]));
  comFlag("on", () => assert.deepEqual(abasDoPainelParceiro(ABAS).map((a) => a.id), ["pagina", "cartao"]));
});

test("P8 — pedido automático de reparo (vínculo ativo de manutenção, ORDEM-DUET-2188): desligada não dispara; ligada, como hoje", () => {
  const c: ContratoDoEvento = { id: "ct1", propertyId: "im1", saida: "2026-11-20", checkoutBefore: "11:00" };
  const manut: Vinculo = { id: "v-m", categoria: "manutencao", parceiroId: "p1", servicoId: "s1", modo: "automatico", status: "ativo" };
  const ev = { tipo: "conferencia_saida_fechada" as const, itensReparo: [{ comodo: "Banheiro", descricao: "Torneira pingando", fotos: [] }] };
  for (const d of DESLIGADA) comFlag(d, () => assert.deepEqual(pedidosDoEvento(ev, [manut], c), [], `flag ${String(d)}`));
  comFlag("on", () => {
    const acoes = pedidosDoEvento(ev, [manut], c);
    assert.equal(acoes.length, 1);
    assert.equal(acoes[0].tipo, "criar");
    assert.equal(acoes[0].tipo === "criar" && acoes[0].gatilho, "reparo_manutencao");
  });
  // O parâmetro explícito vence o ambiente (o servidor passa a leitura da flag uma vez).
  comFlag("on", () => assert.deepEqual(pedidosDoEvento(ev, [manut], c, false), []));
  comFlag(undefined, () => assert.equal(pedidosDoEvento(ev, [manut], c, true).length, 1));
});

test("P9 — nenhum pedido automático a parceiros de serviços (limpeza, lavanderia) nem sugestão ao morador com a flag desligada (ORDEM-DUET-2190)", () => {
  const c: ContratoDoEvento = { id: "ct1", propertyId: "im1", saida: "2026-11-20", checkoutBefore: "11:00" };
  const vinc: Vinculo[] = (["limpeza", "lavanderia", "manutencao"] as const).map((categoria) => ({ id: `v-${categoria}`, categoria, parceiroId: "p1", servicoId: "s1", modo: "automatico", status: "ativo" }));
  const tipos = (ev: Parameters<typeof pedidosDoEvento>[0], v: Vinculo[], s?: boolean) => pedidosDoEvento(ev, v, c, s).map((a) => a.tipo);
  for (const d of DESLIGADA)
    comFlag(d, () => {
      // ASSERÇÃO ALTERADA (§35, coordenador 16/12): com a flag desligada a saída em 5 dias não dispara pedido a parceiro
      // nenhum (o que esta trava prende continua), mas dá o aviso de limpeza ao dono, sem parceiro. Antes: [].
      assert.deepEqual(tipos({ tipo: "saida_em_5_dias" }, vinc), ["avisar_dono_limpeza"], `saída, flag ${String(d)}`);
      assert.deepEqual(tipos({ tipo: "entrada_em_7_dias" }, vinc), [], "sugestão da entrada");
      assert.deepEqual(tipos({ tipo: "saida_em_7_dias" }, vinc), [], "sugestão da saída");
    });
  comFlag("on", () => {
    assert.deepEqual(tipos({ tipo: "saida_em_5_dias" }, vinc), ["criar", "criar"]);
    assert.deepEqual(tipos({ tipo: "entrada_em_7_dias" }, vinc), ["sugerir_morador"]);
    assert.deepEqual(tipos({ tipo: "saida_em_7_dias" }, vinc), ["sugerir_morador"]);
  });
  // Encerrar o que já existe não é disparo: o cancelamento do contrato encerrado segue nos dois estados.
  for (const s of [false, true]) assert.deepEqual(tipos({ tipo: "contrato_encerrado" }, vinc, s), ["cancelar_automaticos"]);
});

test("P10 — ORDEM 2406: o e-mail diário 'Peça um orçamento a um parceiro da cidade' (saida_sem_parceiro) não sai ao dono com a flag desligada; ligada, como hoje", () => {
  const c: ContratoDoEvento = { id: "ct1", propertyId: "im1", saida: "2026-11-20", checkoutBefore: "11:00" };
  // O caso que chegava a pessoas reais: o imóvel SEM vínculo ativo de limpeza (nenhum, pendente, recusado ou encerrado).
  const semVinculo: Vinculo[][] = [[], ...(["pendente", "recusado", "encerrado"] as const).map((status): Vinculo[] => [{ id: "v-l", categoria: "limpeza", parceiroId: "p1", servicoId: "s1", modo: "confirmar", status }])];
  const tipos = (v: Vinculo[], s?: boolean) => pedidosDoEvento({ tipo: "saida_em_5_dias" }, v, c, s).map((a) => a.tipo);
  for (const d of DESLIGADA)
    comFlag(d, () => {
      // ASSERÇÃO ALTERADA (§35, coordenador 16/12): o "saida_sem_parceiro" (o orçamento a um parceiro) continua sem sair
      // com a flag desligada; no lugar dele sai o aviso de limpeza sem parceiro (avisar_dono_limpeza). Antes: [].
      for (const v of semVinculo) assert.deepEqual(tipos(v), ["avisar_dono_limpeza"], `flag ${String(d)}, vínculos ${JSON.stringify(v.map((x) => x.status))}`);
    });
  comFlag("on", () => {
    for (const v of semVinculo) assert.deepEqual(tipos(v), ["avisar_dono_sem_vinculo"]);
  });
  // O parâmetro explícito vence o ambiente (o cron passa a leitura da flag).
  comFlag("on", () => assert.deepEqual(tipos([], false), ["avisar_dono_limpeza"])); // ASSERÇÃO ALTERADA (§35): antes []
  comFlag(undefined, () => assert.deepEqual(tipos([], true), ["avisar_dono_sem_vinculo"]));
  // O único remetente do evento é a automação da estadia, pela ação que pedidosDoEvento decide.
  const auto = ler("src/lib/automacao/servidor.ts");
  assert.equal((auto.match(/"saida_sem_parceiro"/g) ?? []).length, 2, "avisoUmaVez(..., \"saida_sem_parceiro\", ..., \"saida_sem_parceiro\", ...) só no case avisar_dono_sem_vinculo");
  assert.match(auto, /case "avisar_dono_sem_vinculo": \{[\s\S]{0,400}?"saida_sem_parceiro"/);
});

/* ── Estático: as telas grandes (client components com ações de servidor) passam pela regra única ── */
const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8"));
const IMPORTA = /from "@\/lib\/parceiros\/portas-servicos"/;

test("S1 — painel do parceiro: 'Ver a página' pela hrefDaPorta e as abas por abasDoPainelParceiro", () => {
  const f = ler("src/app/(dashboard)/dashboard/parceiro/painel-parceiro.tsx");
  assert.match(f, IMPORTA);
  assert.match(f, /hrefDaPorta\(`\/parceiros\/\$\{p\.slug\}`\)/);
  assert.doesNotMatch(f, /href=\{`\/parceiros\//, "nenhum href cru para a página pública");
  assert.match(f, /abasDoPainelParceiro\(ABAS\)\.map\(/);
  assert.doesNotMatch(f, /\{ABAS\.map\(/);
});

test("S2 — anúncio (passo das fotos): o grupo 'fotógrafo' só entra com a porta aberta", () => {
  const f = ler("src/app/(dashboard)/dashboard/imoveis/novo/etapa-fotos.tsx");
  assert.match(f, IMPORTA);
  assert.match(f, /hrefDaPorta\(linkFotografos\(cep, imovelId\)\)/);
  assert.match(f, /\.\.\.\(fotografos\s*\?\s*\[\s*\{\s*id: "fotografo"/);
});

test("S3 — parceiros do imóvel (dono): o nome do parceiro e 'Ver parceiros' só ligam com a porta aberta", () => {
  const f = ler("src/components/automacao/parceiros-do-imovel.tsx");
  assert.match(f, IMPORTA);
  assert.doesNotMatch(f, /href=\{`\/parceiros\//);
  assert.match(f, /hrefDaPorta\(`\/parceiros\/\$\{v\.parceiro\.slug\}`\)/);
  assert.match(f, /hrefDaPorta\(`\/parceiros\/buscar\?categoria=\$\{categoria\}`\)/);
});

test("S4 — pedido recusado (tela do pedido): 'Pedir a outro parceiro' só aparece com link", () => {
  const a = ler("src/lib/parceiros/pedido-actions.ts");
  assert.match(a, /linkOutroParceiro: hrefDaPorta\(linkOutroParceiro\(p\.categoria\)\)/);
  assert.match(a, /linkOutroParceiro: string \| null;/);
  const t = ler("src/app/(dashboard)/dashboard/servicos/pedidos/[id]/pedido-tela.tsx");
  assert.match(t, /d\.linkOutroParceiro && \(/);
});

test("S5 — ordem de manutenção vencida: o botão 'Chamar um parceiro de manutenção' não existe, com a flag ligada ou desligada", () => {
  // ORDEM-DUET-2204 (junção com a main): a main tirou o botão de vez (a manutenção é do proprietário; a Viva não a
  // terceiriza). O par não o repõe atrás da flag: nenhum estado da ordem leva à busca de parceiros de manutenção.
  const f = ler("src/components/manutencao/cartao-ordem.tsx");
  assert.doesNotMatch(f, /ordem-chamar-parceiro/);
  assert.doesNotMatch(f, /parceiro de manutenção/i);
  assert.doesNotMatch(f, /hrefPedirServico|hrefDaPorta|chamarParceiro/);
  assert.doesNotMatch(f, /\/parceiros\/buscar|\/servicos\/pedir/);
  assert.doesNotMatch(f, /\/dashboard\/servicos|Ver serviços/i); // ORDEM-DUET-2209: nem a porta para a área de Serviços do painel
});

test("S6 — Serviços (painel): 'Ver serviços' do vazio só quando há catálogo para mostrar", () => {
  const f = ler("src/app/(dashboard)/dashboard/servicos/page.tsx");
  assert.match(f, /servicosPublicosLigados\(\) \|\| !!avaliacao/);
});

test("S7 — push: o destino passa pela regra única (sem link escondido, cai no painel)", () => {
  const f = ler("src/lib/notifications/index.ts");
  assert.match(f, /url: urlInterna\(hrefDaPorta\(params\.pushUrl\) \?\? undefined\)/);
});
