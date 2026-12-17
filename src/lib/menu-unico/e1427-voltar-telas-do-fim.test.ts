/*
  E1427, curas das telas 15 a 18 — MU-10 (decisão do Gerente, ronda de 14/12): "o mockup aprovado ganha na cor e no
  tamanho". O "← Voltar" das telas do fim passa a 13,5 px e à cor --deep #0A5C63 do mockup (.voltar em
  docs/mockups/menu-destinos-celular.html, ramo mockups). O peso fica 600, a regra da casa declarada (regras-estilo: só
  400 e 600), não o 700 do mockup. O Voltar é o da casca (VoltarPainel); a letra do mockup só vale nas telas do fim
  (15 a 18) e na escolha da casa do Editar anúncio (6), que usam as mesmas peças. Nas outras telas do painel fica o de
  sempre (como as tintas do MU-9, não se espalha).
  Roda: node --test src/lib/menu-unico/e1427-voltar-telas-do-fim.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { voltarDoFim, TELAS_DO_FIM_COM_VOLTAR } from "../navegacao/voltar-painel.ts";

const SRC = new URL("../../", import.meta.url).pathname;
const ler = (p: string) => fonteSemComentarios(readFileSync(join(SRC, p), "utf8"));

test("MU-10: a cor do Voltar do mockup é token do tema (#0A5C63)", () => {
  const css = readFileSync(join(SRC, "app/globals.css"), "utf8");
  const tema = css.slice(css.indexOf("@theme"), css.indexOf("\n}", css.indexOf("@theme")));
  assert.match(tema, /--color-voltar-fim: #0a5c63;/);
});

// Asserção alterada (menu, tela 5): entra As minhas verificações, do mesmo mockup (antes, as cinco).
test("MU-10: as telas do Voltar do mockup são as seis (15 a 18, a escolha da casa e As minhas verificações)", () => {
  assert.deepEqual([...TELAS_DO_FIM_COM_VOLTAR].sort(), [
    "/dashboard/avalie-o-aplicativo",
    "/dashboard/configuracoes",
    "/dashboard/fale-com-a-viva",
    "/dashboard/imoveis/editar",
    "/dashboard/sair",
    "/dashboard/verificacoes",
  ]);
  for (const p of TELAS_DO_FIM_COM_VOLTAR) {
    assert.equal(voltarDoFim(p), true, p);
    assert.equal(voltarDoFim(p + "/"), true, p + "/");
  }
  for (const p of ["/dashboard/ferramentas", "/dashboard/sairx", "/dashboard/configuracoes/outra", "/dashboard/imoveis", "/dashboard", "/dashboard/conta"]) {
    assert.equal(voltarDoFim(p), false, p);
  }
});

test("MU-10: o VoltarPainel usa 13,5 px e a cor do mockup nas telas do fim, com o peso 600 da casa; fora delas, o de sempre", () => {
  const v = ler("components/layout/voltar-painel.tsx");
  assert.match(v, /voltarDoFim\(pathname\) \? "text-\[13\.5px\] text-voltar-fim" : "text-sm text-forest"/);
  assert.match(v, /"mb-2 inline-flex min-h-11 items-center gap-1 font-semibold hover:underline"/);
  assert.doesNotMatch(v, /font-bold|font-extrabold|font-\[700\]/);
});

test("MU-10: a cor do Voltar do mockup não se espalha para fora do VoltarPainel", () => {
  const todos = (dir: string): string[] =>
    readdirSync(join(SRC, dir)).flatMap((n) => {
      const p = join(dir, n);
      if (statSync(join(SRC, p)).isDirectory()) return todos(p);
      return /\.tsx?$/.test(n) && !/\.test\.tsx?$/.test(n) ? [p] : [];
    });
  const fora = [...todos("app"), ...todos("components"), ...todos("lib")].filter(
    // Asserção alterada (cura TD-1 da Pista 4, #4768): o "← Conta" da cabeça das telas próprias do menu da Conta
    // (CascaConta com cabecaDoMenu) é o mesmo voltar do mockup, com a mesma letra e cor.
    // Asserção alterada (seguimento da casca da Conta, ordem do coordenador de 16/12; decisão do Gerente na mesma ronda: SEQ-9 e SEQ-10): o × do painel e o nome do cartão do perfil são o #0A5C63 do
    // mockup do menu, no arquivo de estilo da casca.
    (f) => f !== "components/layout/voltar-painel.tsx" && f !== "components/account/casca-conta.tsx" && f !== "lib/menu-unico/casca-estilo.ts" && /(?<![\w-])(text|fill|bg|border)-voltar-fim(?![\w-])/.test(ler(f)),
  );
  assert.deepEqual(fora, []);
});
