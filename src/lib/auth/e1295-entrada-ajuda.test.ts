/* Roda: node --test src/lib/auth/e1295-entrada-ajuda.test.ts
  E1295 (P1 — a parte de login, ajuste 1 do coordenador de 03/12): quem chega à entrada pelo "Pedir ajuda para publicar"
  sem sessão lê o que vem a seguir. O E1311 escreveu o texto (na redação do coordenador), mas o proxy, para toda a rota
  /dashboard/imoveis/novo, acrescenta ?motivo=anunciar — e o ?motivo= explícito mandava: a pessoa lia "Para anunciar seu
  imóvel…" e nunca o texto da ajuda (provado no laboratório: /auth?redirect=…ajuda%3D1&motivo=anunciar). O motivo do
  destino, mais específico, ganha ao "anunciar" genérico. Os outros motivos explícitos continuam a mandar. O destino
  depois do login não muda: a rota interna fixa DESTINO_PEDIR_AJUDA, pelo mecanismo de sempre.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { motivoDaEntrada, motivoDaEntradaComDestino, MOTIVOS_PELO_DESTINO } from "./entrada.ts";
import { DESTINO_PEDIR_AJUDA } from "../anuncio/pedir-ajuda.ts";
import { destinoAposLogin } from "../destino-login.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const ANUNCIAR = motivoDaEntrada("anunciar");

/** A entrada como o proxy a monta para quem chega sem sessão ao botão da ajuda. */
function entradaDoProxy(destinoDoBotao: string) {
  const u = new URL(destinoDoBotao, "https://viva.invalid");
  const p = new URLSearchParams();
  p.set("redirect", destinoAposLogin(u.pathname, u.search));
  if (u.pathname.startsWith("/dashboard/imoveis/novo")) p.set("motivo", "anunciar");
  return p;
}

test("A1 o botão da ajuda, sem sessão: a entrada diz o texto da ajuda (não o de anunciar)", () => {
  const p = entradaDoProxy(DESTINO_PEDIR_AJUDA);
  assert.equal(p.get("motivo"), "anunciar", "o proxy segue a pôr o motivo de anunciar (não muda)");
  assert.equal(motivoDaEntradaComDestino(p.get("motivo"), p.get("redirect")), MOTIVOS_PELO_DESTINO.ajudaParaPublicar);
});

test("A2 o \"Anunciar\" de sempre (sem ajuda=1) continua com o texto de anunciar", () => {
  for (const d of ["/dashboard/imoveis/novo", "/dashboard/imoveis/novo?etapa=tipo", "/dashboard/imoveis/novo?etapa=tipo&ajuda=0"]) {
    const p = entradaDoProxy(d);
    assert.equal(motivoDaEntradaComDestino(p.get("motivo"), p.get("redirect")), ANUNCIAR, d);
  }
});

test("A3 os outros motivos explícitos continuam a mandar, mesmo com o destino da ajuda", () => {
  assert.equal(motivoDaEntradaComDestino("pedido", DESTINO_PEDIR_AJUDA), motivoDaEntrada("pedido"));
  assert.equal(motivoDaEntradaComDestino("mensagem", "/dashboard/parceiro/avaliacao"), motivoDaEntrada("mensagem"));
});

test("A4 destino de fora ou forjado não ganha ao anunciar", () => {
  for (const d of ["https://mau.invalid/dashboard/imoveis/novo?etapa=tipo&ajuda=1", "//mau.invalid/dashboard/imoveis/novo?ajuda=1", null]) {
    assert.equal(motivoDaEntradaComDestino("anunciar", d), ANUNCIAR, String(d));
  }
});

test("A5 o destino depois do login não muda: rota interna fixa, guardada inteira pelo proxy; o proxy não muda", () => {
  assert.equal(DESTINO_PEDIR_AJUDA, "/dashboard/imoveis/novo?etapa=tipo&ajuda=1");
  assert.equal(entradaDoProxy(DESTINO_PEDIR_AJUDA).get("redirect"), DESTINO_PEDIR_AJUDA);
  const proxy = fonteSemComentarios(readFileSync(join(process.cwd(), "src/proxy.ts"), "utf8"));
  assert.match(proxy, /redirectUrl\.searchParams\.set\("redirect", destinoAposLogin\(pathname, request\.nextUrl\.search\)\);/);
  assert.match(proxy, /pathname\.startsWith\("\/dashboard\/imoveis\/novo"\) \|\| pathname\.startsWith\("\/qualificar"\)\) redirectUrl\.searchParams\.set\("motivo", "anunciar"\);/);
});

test("A6 (fugitivo da mordida no 4378) destino com o mesmo prefixo mas outro caminho, com ajuda=1, não ganha ao anunciar", () => {
  for (const d of [
    "/dashboard/imoveis/novox?etapa=tipo&ajuda=1",
    "/dashboard/imoveis/novo/outro?etapa=tipo&ajuda=1",
    "/dashboard/imoveis?etapa=tipo&ajuda=1",
  ]) {
    const p = entradaDoProxy(d);
    assert.equal(motivoDaEntradaComDestino("anunciar", p.get("redirect")), ANUNCIAR, d);
    assert.equal(motivoDaEntradaComDestino(null, d), null, `sem motivo explícito: ${d}`);
  }
});
