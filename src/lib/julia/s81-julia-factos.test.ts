/**
 * §81 (coordenador, 19/12/2026) — os factos que a Júlia usa nascem das constantes do site, num texto exportado, e
 * não são copiados à mão. Resolve o §78, ponto 4: o roteiro da Júlia deixa de ficar desatualizado em relação ao site.
 *
 * As travas:
 *  1. o texto exportado no repositório é igual, letra a letra, ao que as constantes geram hoje (mudou uma constante
 *     e ninguém exportou de novo → vermelho);
 *  2. cada facto vem da constante do site, citada por inteiro;
 *  3. o gerador não escreve à mão números de preço, de caução ou de prazo;
 *  4. o exportador escreve o mesmo texto que a função gera.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

import { CAMINHO_FACTOS_JULIA, factosDaJulia } from "./factos.ts";
import { TEXTOS_JULIA } from "./textos.ts";
import { TEXTO_REGRA_UNICA, escadaTaxasCurta, exemploCobranca } from "../cobranca/regra.ts";
import { REGRAS_CONTRATO, TEXTO_CARTEIRAS } from "../../config/planos.ts";
import { CAUCAO_FRASE, CAUCAO_REGRA_PUBLICA } from "../faixas.ts";
import { PRAZO_PESSOA } from "../../config/atendimento.ts";
import { SITUACAO_VIVA } from "../../config/situacao-viva.ts";

const GERADOR = readFileSync(new URL("./factos.ts", import.meta.url), "utf8");

test("§81 · 1: o texto exportado no repositório é o que as constantes geram hoje (nunca desatualizado)", () => {
  const exportado = readFileSync(CAMINHO_FACTOS_JULIA, "utf8");
  assert.equal(
    exportado,
    factosDaJulia(),
    "os factos da Júlia estão desatualizados: corra `npm run julia:factos` e faça commit do texto exportado",
  );
});

test("§81 · 2: cada facto vem da constante do site, citada por inteiro", () => {
  const t = factosDaJulia();
  const ex = exemploCobranca();
  const fontes: Array<[string, string]> = [
    ["regra única da taxa", TEXTO_REGRA_UNICA],
    ["escada das taxas", escadaTaxasCurta()],
    ["carteiras", TEXTO_CARTEIRAS],
    ["exemplo da cobrança: taxa", ex.pct],
    ["exemplo da cobrança: valor", ex.comissao],
    ["caução (frase única)", CAUCAO_FRASE],
    ["caução (regra pública)", CAUCAO_REGRA_PUBLICA],
    ["prazo da pessoa da equipe", PRAZO_PESSOA],
    ["fase da Viva", SITUACAO_VIVA.fase],
    ["seguros", SITUACAO_VIVA.seguros],
    ["sem informação oficial", SITUACAO_VIVA.semInformacao],
    ["selo da Júlia", TEXTOS_JULIA.selo],
    ["fecho da Júlia", TEXTOS_JULIA.fechoTexto],
    ["estadia mínima", `${REGRAS_CONTRATO.prazoMinMeses} mês`],
    ["estadia máxima", `${REGRAS_CONTRATO.prazoMaxDias} dias`],
  ];
  for (const [nome, frase] of fontes) assert.ok(t.includes(frase), `falta o facto «${nome}»: ${frase}`);
});

test("§81 · 3: o gerador não escreve à mão números de preço, caução ou prazo", () => {
  const semComentarios = fonteSemComentarios(GERADOR);
  const literais = [...semComentarios.matchAll(/"([^"\n]*)"|`([^`]*)`/g)].map((m) => (m[1] ?? m[2]).replace(/\$\{[^}]*\}/g, ""));
  for (const l of literais) {
    assert.doesNotMatch(l, /\d/, `número escrito à mão no gerador: «${l}»`);
    assert.doesNotMatch(l, /R\$|%/, `valor escrito à mão no gerador: «${l}»`);
  }
});

test("§81 · 4: o exportador escreve exatamente o texto que a função gera", () => {
  const dir = mkdtempSync(join(tmpdir(), "julia-factos-"));
  const destino = join(dir, "factos.md");
  execFileSync(process.execPath, ["--experimental-strip-types", "--no-warnings", "scripts/julia/exportar-factos.ts", destino]);
  assert.equal(readFileSync(destino, "utf8"), factosDaJulia());
});

test("§81 · 5: o texto diz que é gerado e de onde, para ninguém o editar à mão", () => {
  const t = factosDaJulia();
  assert.match(t.split("\n")[0], /^# Factos da Júlia/);
  assert.match(t, /Gerado a partir das constantes do site por `npm run julia:factos`\. Não edite à mão\./);
});
