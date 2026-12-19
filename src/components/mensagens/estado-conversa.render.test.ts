/*
  Mensagens, fatia 3 — o cartão REAL do estado da conversa (estado-conversa.tsx) contra os mockups (telas 11 e 15), e a
  ligação na conversa (guarda de fonte).
  Roda: node --test --experimental-strip-types src/components/mensagens/estado-conversa.render.test.ts
*/
import { register } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

register("./estado-harness/loader.mjs", import.meta.url);

const { createElement } = await import("react");
const { renderToStaticMarkup } = await import("react-dom/server");
const { EstadoDaConversaCartao } = await import("./estado-conversa.tsx");

const texto = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const render = (el: unknown) => renderToStaticMarkup(el as never);
const AGORA = new Date("2026-12-12T18:00:00Z");

test("EV-1 (tela 11): pedido recusado — a linha do dia, 'Não foi desta vez' e 'Ver casas parecidas' nas mesmas datas", () => {
  const html = render(createElement(EstadoDaConversaCartao, { estado: { tipo: "pedido_recusado", quando: "2026-12-12T17:05:00Z", cidade: "Uberlândia", entrada: "2027-01-10" }, agora: AGORA }));
  assert.equal(
    texto(html),
    "Hoje, 14:05 · O pedido não seguiu adiante Não foi desta vez O seu pedido ficou tratado e guardado. Quer ver casas parecidas em Uberlândia, nas mesmas datas? Ver casas parecidas"
  );
  assert.match(html, /data-testid="conversa-estado" data-estado="pedido_recusado"/);
  assert.match(html, /href="\/buscar\?local=Uberl%C3%A2ndia&amp;entrada=2027-01-10"[^>]*data-testid="conversa-estado-parecidas"/);
  assert.doesNotMatch(texto(html), /recus/i, "do lado do morador o texto nunca diz recusou");
});

test("EV-2 (tela 15): anúncio pausado — o rótulo, a linha, 'O que muda' e as casas parecidas", () => {
  const html = render(createElement(EstadoDaConversaCartao, { estado: { tipo: "anuncio_pausado", peloDono: true, cidade: "Uberaba", entrada: null }, agora: AGORA }));
  assert.equal(
    texto(html),
    "Anúncio pausado pelo proprietário O anúncio foi pausado. A conversa continua aberta O que muda O anúncio saiu da busca e não recebe pedidos novos. A sua conversa fica, e se o anúncio voltar, ela continua do mesmo ponto. O seu pedido, se existir, fica como estava. Ver casas parecidas"
  );
  assert.match(html, /data-estado="anuncio_pausado"/);
  assert.match(html, /href="\/buscar\?local=Uberaba"/);
  const viva = texto(render(createElement(EstadoDaConversaCartao, { estado: { tipo: "anuncio_pausado", peloDono: false, cidade: null, entrada: null }, agora: AGORA })));
  assert.match(viva, /^Anúncio pausado O anúncio foi pausado/);
});

test("EV-3: a conversa mostra o cartão do estado depois das mensagens, e só quando há estado", () => {
  const tela = readFileSync(new URL("../../app/(dashboard)/dashboard/mensagens/messages-client.tsx", import.meta.url), "utf8");
  assert.match(tela, /import \{ EstadoDaConversaCartao \} from "@\/components\/mensagens\/estado-conversa";/);
  const fimDaLista = tela.indexOf("{active.messages.map((m) => (");
  const cartao = tela.indexOf("{active.estado && <EstadoDaConversaCartao estado={active.estado} />}");
  assert.ok(fimDaLista > 0 && cartao > fimDaLista, "o cartão vem depois das bolhas");
  assert.ok(cartao < tela.indexOf("{ofensaPendente && ("), "e antes do campo de escrever");
});

test("EV-4: a leitura do imóvel vem antes dos nomes (o nome depende do papel) e o estado depois do enriquecer", () => {
  const dados = readFileSync(new URL("../../lib/data/messages.ts", import.meta.url), "utf8");
  const imoveis = dados.indexOf("const imoveis = await imoveisDasConversas(createAdminClient()");
  const nomes = dados.indexOf("conv.name = nomeNaConversa(");
  const enriquecer = dados.indexOf("await enriquecer(supabase, conversas, user.id);");
  const estados = dados.indexOf("await estadosDasConversas(supabase as unknown as ClienteDeLeitura, imoveis, conversas, user.id);");
  assert.ok(imoveis > 0 && imoveis < nomes, "o imóvel antes dos nomes");
  assert.ok(enriquecer > 0 && estados > enriquecer, "o estado depois do enriquecer");
  assert.ok(imoveis > dados.indexOf("const conversas = [...doContrato, ...daCandidatura, ...byConv.values()];"), "depois de juntar as conversas");
});
