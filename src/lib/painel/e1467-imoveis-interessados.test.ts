/*
  E1467, fatia 2 (painéis da área logada, desenho aprovado em 12/12/2026): Meus imóveis e Interessados.
  Vermelho antes (na main não há imoveis-e-interessados.ts: os testes das regras caem no import; os das telas não acham
  o que procuram, e acham o que saiu); verde depois.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const regras = () => import("./imoveis-e-interessados.ts");
const RAIZ = new URL("../../../", import.meta.url);
const fonte = (p: string) => fonteSemComentarios(readFileSync(new URL(p, RAIZ), "utf8"));
const CLIENTE = "src/app/(dashboard)/dashboard/imoveis/imoveis-client.tsx";
const PAGINA = "src/app/(dashboard)/dashboard/imoveis/page.tsx";
const EDITOR = "src/app/(dashboard)/dashboard/imoveis/[id]/editar/page.tsx";
const LEADS = "src/app/(dashboard)/dashboard/leads/leads-client.tsx";
const LEITOR = "src/lib/data/meus-imoveis-numeros.ts";

test("J1: os números do cartão — interessados, estadias, favoritos; leitura falhada é '—', nunca 0", async () => {
  const { linhasDoCartao } = await regras();
  assert.deepEqual(
    linhasDoCartao({ interessados: 2, estadias: 1, favoritos: 6 }).map((l) => [l.rotulo, l.valor]),
    [["Interessados", "2"], ["Estadias", "1 em andamento"], ["Favoritos", "6"]],
  );
  assert.equal(linhasDoCartao({ interessados: 0, estadias: 0, favoritos: 0 })[1].valor, "nenhuma");
  assert.deepEqual(linhasDoCartao({ interessados: null, estadias: null, favoritos: null }).map((l) => l.valor), ["—", "—", "—"]);
  assert.deepEqual(linhasDoCartao(undefined).map((l) => l.valor), ["—", "—", "—"]);
});

test("J2: a linha do nível com o próximo passo", async () => {
  const { linhaDoNivel } = await regras();
  assert.equal(linhaDoNivel({ nivel: "essencial", proximo: "conforto", falta: ["Micro-ondas"] }), "Para chegar ao Conforto, falta: Micro-ondas.");
  assert.equal(linhaDoNivel({ nivel: "essencial", proximo: "conforto", falta: ["Micro-ondas", "Cortina blackout", "Mesa"] }), "Para chegar ao Conforto, falta: Micro-ondas e mais 2.");
  assert.equal(linhaDoNivel({ nivel: "premium", proximo: null, falta: [] }), "Já está no nível mais alto.");
  assert.match(linhaDoNivel({ nivel: "em_adequacao", proximo: "essencial", falta: [] }) ?? "", /^Para chegar ao Essencial/);
  assert.equal(linhaDoNivel({ nivel: null, proximo: null, falta: [] }), null);
});

test("J3: o cartão de Meus imóveis é limpo — números e nível no cartão, uma ação só no publicado; as outras saíram", () => {
  const s = fonte(CLIENTE);
  assert.match(s, /data-testid="meu-anuncio-numeros"/);
  assert.match(s, /linhasDoCartao\(cartoes\[p\.id\]\?\.numeros\)/);
  assert.match(s, /data-testid="meu-anuncio-nivel"/);
  assert.match(s, /data-testid="meu-anuncio-ver"[^>]*>\s*Ver o anúncio/);
  for (const saiu of ["desempenho-link", "cartao-anuncio-link", "/desempenho`", "/cartao`", "Cartão para compartilhar", "ButtonLink href={`/imoveis/${p.id}`}"]) {
    assert.ok(!s.includes(saiu), `o cartão não leva mais: ${saiu}`);
  }
  // O rascunho segue com as suas (não têm outra casa: E196, E507, E953).
  // Asserção alterada (E1436 fatia central, 13/12: a qualificação separada morreu; o nível vive no Passo 4): o botão do rascunho leva ao nível (rascunho-nivel).
  for (const fica of ["Continuar editando", "rascunho-nivel", "excluir-rascunho"]) assert.ok(s.includes(fica), fica);
});

test("J4: as outras ações vivem dentro do anúncio — o bloco 'Neste anúncio' no editor", async () => {
  const { acoesDoAnuncio } = await regras();
  assert.deepEqual(acoesDoAnuncio({ id: "x", status: "active" }).map((a) => [a.testid, a.href]), [
    ["neste-anuncio-ver", "/imoveis/x"],
    ["desempenho-link", "/dashboard/imoveis/x/desempenho"],
    ["cartao-anuncio-link", "/dashboard/imoveis/x/cartao"],
    ["neste-anuncio-nivel", "/dashboard/imoveis/x/nivel"],
  ]);
  // Pausado: sem página pública e sem cartão (como antes no cartão da lista).
  assert.deepEqual(acoesDoAnuncio({ id: "x", status: "paused" }).map((a) => a.testid), ["desempenho-link", "neste-anuncio-nivel"]);
  assert.deepEqual(acoesDoAnuncio({ id: "x", status: "draft" }), []);
  const e = fonte(EDITOR);
  assert.match(e, /data-testid="neste-anuncio"/);
  assert.match(e, /acoesDoAnuncio\(\{ id, status: property\.status \}\)/);
});

test("J5: o servidor lê os números de cada imóvel do dono, e a falha vira '—' sem derrubar a lista", () => {
  const l = fonte(LEITOR);
  assert.match(l, /from\("leads"\)[^;]*eq\("owner_id", donoId\)[^;]*eq\("status", "new"\)/);
  assert.match(l, /from\("contratos"\)[^;]*eq\("status", "ativo"\)/);
  assert.match(l, /from\("favorites"\)/);
  assert.match(l, /leads\.error \? null/);
  assert.match(l, /nivelAgoraEFalta\(await entradaDoNivel\(admin, id, agora\)\)/);
  const p = fonte(PAGINA);
  assert.match(p, /cartoesDosMeusImoveis\(user\.id, properties\)\.catch\(/);
  assert.match(p, /cartoes=\{cartoes\}/);
});

test("J6: Interessados — um estado só por pessoa; a identidade só quando está confirmada", async () => {
  const { estadoDoInteressado, identidadeVisivel, linhaDoRisco } = await regras();
  assert.deepEqual(["open", "rejecting", "approved", "rejected", "expired"].map((x) => estadoDoInteressado(x as never).rotulo), ["Novo", "Novo", "Aceito", "Recusado", "Expirado"]);
  assert.equal(identidadeVisivel({ estado: "confirmada" }), "Identidade verificada");
  for (const e of [{ estado: "vencida" }, { estado: "em_breve" }, { estado: "indisponivel" }, null, undefined]) assert.equal(identidadeVisivel(e), null);
  assert.equal(linhaDoRisco("green"), null);
  assert.ok(linhaDoRisco("red"));
  const s = fonte(LEADS);
  assert.match(s, /data-testid="candidato-estado"/);
  assert.match(s, /\{identidadeVisivel\(l\.identidade\) && \(\s*<span[^>]*data-testid="candidato-identidade"/);
  // Saíram o semáforo ao lado do estado, o "Identidade pendente" e o segundo selo de recusado/expirado.
  for (const saiu of ["LIGHT[", "Perfil limpo", "identidadeParaOutraParte", "lead-expirado", "<X className=\"h-4 w-4\" /> Recusado"]) {
    assert.ok(!s.includes(saiu), `Interessados não leva mais: ${saiu}`);
  }
  assert.equal((s.match(/data-testid="candidato-estado"/g) ?? []).length, 1);
});

test("J3b: o 'Ver o anúncio' do cartão é secundário — o primário da tela é o 'Novo anúncio' (T262, um primário por tela)", () => {
  // E1427 (lab-critico, cabeça 8aba8c38): com o botão no padrão (primário) a T262 achou dois primários em
  // /dashboard/imoveis ("Novo anúncio | Ver o anúncio"), e um por cartão com mais anúncios. Segue o "Continuar editando".
  const s = fonte(CLIENTE);
  const botao = s.match(/<ButtonLink[^>]*data-testid="meu-anuncio-ver"[^>]*>/)?.[0] ?? "";
  assert.ok(botao, "o botão do cartão publicado existe");
  assert.match(botao, /variant="secondary"/);
});
