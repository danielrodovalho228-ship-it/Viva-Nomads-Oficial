/*
  Cura da Pista 3 (#4662, mordidas em caac74ec e 239d2bfb): a regra "as do dia a dia só aparecem a partir da primeira
  casa" valia só no menu. `ferramentasVisiveis` estava definida e sem uso: o Início e "Todas as ferramentas" mostravam
  todas a quem não tem casa. Agora os TRÊS caminhos leem a mesma função com o mesmo contexto (temImovel, a regra do
  menu: temImovelAnunciado). Roda: node --test src/lib/painel/e1471-f1-sem-casa-tres-caminhos.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { FERRAMENTAS_DONO, ferramentasVisiveis } from "../../config/ferramentas-dono.ts";
import { atalhosDoInicio } from "./inicio-dono.ts";

const RAIZ = new URL("../../../", import.meta.url);
const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(p, RAIZ), "utf8"));

test("S1 Início: sem casa, só as de decidir; com casa, todas — da mesma função do menu", () => {
  assert.deepEqual(atalhosDoInicio({ temImovel: false }).map((a) => a.id), ferramentasVisiveis({ temImovel: false }).map((f) => f.id));
  assert.deepEqual(atalhosDoInicio({ temImovel: true }).map((a) => a.id), FERRAMENTAS_DONO.map((f) => f.id));
  assert.ok(atalhosDoInicio({ temImovel: false }).every((a) => !FERRAMENTAS_DONO.find((f) => f.id === a.id)!.soComCasa));
});

test("S2 guarda: o cartão do Início chama atalhosDoInicio com o temImovel do contexto do servidor (o mesmo do menu)", () => {
  const c = ler("src/components/painel/inicio-dono.tsx");
  assert.match(c, /atalhosDoInicio\(\{ temImovel \}\)\.map\(/);
  assert.match(c, /const temImovel = useContadoresIniciais\(\)\?\.temImovel \?\? true;/);
  assert.doesNotMatch(c, /ATALHOS_INICIO_DONO\.map/);
  assert.match(ler("src/lib/painel/inicio-dono.ts"), /return ferramentasVisiveis\(ctx\)\.map\(/);
});

test("S3 guarda: a página filtra por ferramentasVisiveis({ temImovel }) com a leitura do menu; a falha não esconde nada", () => {
  const p = ler("src/app/(dashboard)/dashboard/ferramentas/page.tsx");
  assert.match(p, /const temImovel = await temImovelAnunciado\(\{ exigir: true \}\)\.catch\(\(\) => true\);/);
  assert.match(p, /ferramentasVisiveis\(\{ temImovel \}\)\.filter\(\(f\) => f\.grupo === g\.id\)/);
  assert.doesNotMatch(p, /FERRAMENTAS_DONO\.filter/);
});
