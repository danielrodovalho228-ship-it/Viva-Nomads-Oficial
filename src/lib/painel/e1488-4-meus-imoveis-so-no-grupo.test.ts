/*
  E1488-4 (decisão do Gerente, 14/12): os textos corridos que nomeiam o destino /dashboard/imoveis como "Meus imóveis"
  passam a "Anúncios" — o nome da aba (E1488). "Meus imóveis" fica só como nome do grupo do menu (GRUPOS_DO_MENU).
  A trava varre o código (fora dos comentários): "Meus imóveis" só pode aparecer no grupo do menu e na fala de uma pessoa
  de exemplo (uma bio, não um destino).
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { GRUPOS_DO_MENU } from "../../config/menu-por-papel.ts";

const PERMITIDOS: Record<string, string> = {
  "src/config/menu-por-papel.ts": "o nome do grupo do menu (GRUPOS_DO_MENU.imoveis)",
  "src/config/exemplo-proprietarios.ts": "a bio de um proprietário de exemplo, na fala dele (\"Meus imóveis ficam perto da UFU\")",
};

function todos(dir: string, out: string[] = []): string[] {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) todos(p, out);
    else if (/\.(ts|tsx)$/.test(n) && !/\.test\./.test(n)) out.push(p);
  }
  return out;
}

test("E1488-4: \"Meus imóveis\" só no grupo do menu; os textos que nomeiam o destino dizem \"Anúncios\"", () => {
  assert.equal(GRUPOS_DO_MENU.imoveis, "Meus imóveis");
  const fora = todos("src").filter((p) => !PERMITIDOS[p] && fonteSemComentarios(readFileSync(p, "utf8")).includes("Meus imóveis"));
  assert.deepEqual(fora, [], "textos que ainda chamam o destino de Meus imóveis");
});

test("E1488-4: os textos trocados, um a um", () => {
  const casos: [string, string][] = [
    ["src/components/property/availability-calendar.tsx", "Gerenciar em Anúncios"],
    ["src/components/property/ajuda-publicar.tsx", "Acompanhe o andamento em <strong>Anúncios</strong>."],
    ["src/app/(dashboard)/admin/ajuda-publicacao/ajuda-publicacao-client.tsx", "Quando um proprietário pedir ajuda em Anúncios,"],
    ["src/app/(dashboard)/qualificar/qualificar-client.tsx", "Volte a Anúncios e escolha o imóvel."],
    // ASSERÇÃO ALTERADA (pilha F, ao trazer a main): na pilha, o texto do cartão vem da fonte única (config/ferramentas-dono,
    // a frase do mockup, sem nomear destino) e quem nomeia o destino é o botão da tela do Desempenho do anúncio.
    ["src/lib/ferramentas/desempenho-tela.ts", "Ver em Anúncios"],
    ["src/app/(dashboard)/dashboard/visao-geral-client.tsx", '<Panel title="Anúncios">'],
    ["src/app/prova/celular/aviso/page.tsx", "Ir para Anúncios"],
    ["src/lib/atendimento/faq.ts", "Em Anúncios e na etapa Revisão aparece exatamente o que falta."],
    ["src/lib/data/reservas-actions.ts", "Gerencie-o em Anúncios."],
    ["src/lib/guias/guias.ts", "No anúncio já criado: em Anúncios, toque em Editar"],
  ];
  for (const [arquivo, texto] of casos) assert.ok(readFileSync(arquivo, "utf8").includes(texto), `${arquivo}: ${texto}`);
});
