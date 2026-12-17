/*
  Pista 3 (mordida do #4840, A16): sem destino na URL, o "Meu local de trabalho" salvo na conta (destino, meio e "até N
  min") chega por um pedido DEPOIS de os filtros da URL estarem restaurados, e filtra a lista. Sem esperar por ele, quem
  tem um local salvo com "até N min" via o número sem esse filtro, depois "Buscando imóveis…", depois outro número.
  A contagem espera o pedido terminar (com local, sem local, sem sessão ou com erro) e, com destino na URL, não espera.
  Roda: node --test --experimental-strip-types src/lib/busca/e4840-local-trabalho-pista3.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const c = fonteSemComentarios(readFileSync(new URL("../../app/(public)/buscar/search-client.tsx", import.meta.url), "utf8")).replace(/\s+/g, " ");

test("P3-1: a contagem só fica pronta com o local de trabalho salvo já lido", () => {
  assert.ok(c.includes("const [localTrabalhoLido, setLocalTrabalhoLido] = useState(false);"));
  assert.ok(c.includes("const contagemOk = contagemPronta({ urlAplicada: urlAplicada && localTrabalhoLido, aguardandoTempos:"));
});

test("P3-2: o pedido do local de trabalho marca a leitura em todos os desfechos, e o destino da URL dispensa a espera", () => {
  const i = c.indexOf('fetch("/api/conta/local-trabalho")');
  assert.ok(i > 0);
  const antes = c.slice(c.lastIndexOf("useEffect(() => {", i), i);
  assert.ok(antes.includes("if (destinoDaUrl(new URLSearchParams(window.location.search)).destino) { setLocalTrabalhoLido(true); return; }"), "com destino na URL não se espera");
  const depois = c.slice(i, c.indexOf("return () => {", i));
  // O estado salvo entra ANTES de a leitura ficar marcada, e a marca vem no finally (sucesso, sem sessão, erro de rede).
  assert.ok(depois.indexOf("setEstadoDestino(j.estado);") > 0);
  assert.ok(depois.includes(".catch(() => undefined) .finally(() => { if (vivo) setLocalTrabalhoLido(true); });"));
  assert.ok(depois.indexOf("setEstadoDestino(j.estado);") < depois.indexOf("setLocalTrabalhoLido(true)"));
});

test("P3-3: o carregamento no título é visível (nada o esconde)", () => {
  assert.ok(
    c.includes('{!contagemOk ? ( <span data-testid="contagem-carregando" role="status" aria-live="polite" className="text-muted motion-safe:animate-pulse"> {CONTAGEM_CARREGANDO} </span> ) : (')
  );
});
