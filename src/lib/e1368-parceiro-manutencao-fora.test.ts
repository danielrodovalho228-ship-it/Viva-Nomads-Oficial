/*
  E1368 — as três menções restantes ao "parceiro de manutenção" (decisão do Gerente, 09/12/2026).
  A manutenção é do proprietário; a Viva não oferece parceiros de manutenção. Saem:
    1. o botão "Chamar um parceiro de manutenção" da ordem vencida, do lado do proprietário (cartao-ordem.tsx);
    2. o aviso de prazo vencido "chame um parceiro de manutenção pela ordem" e o botão do aviso "Ver a ordem e chamar um
       parceiro" (manutencao-avisos.ts);
    3. a ligação nomeada /parceiro de manutenção/ das remissões da Ajuda, que já não casava com nada;
    4. (Gerente, 09/12/2026, 2.ª decisão) o convite a um parceiro de manutenção por imóvel ("Parceiros do imóvel"): no
       lançamento não há parceiros de serviços. Sem painel de convite, sem busca de opções e sem o convite no servidor.
       Um vínculo de manutenção que já exista continua visível só para o dono o encerrar;
    5. (Gerente, 09/12/2026, 3.ª decisão) o mesmo para limpeza, lavanderia e fotografia: no lançamento só há avaliadores,
       e avaliador não se convida por imóvel. Nenhuma categoria se convida; sem vínculo, a tela diz que não há parceiros.
    6. (Gerente, 09/12/2026, 4.ª decisão) os links "Parceiros" de Meus imóveis e do editor do anúncio escondem-se: um link
       para uma página vazia é um beco. Voltam com os convites, quando os parceiros de serviços voltarem (a flag).
  Roda: node --test src/lib/e1368-parceiro-manutencao-fora.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "./fonte-sem-comentarios.ts";
import { LIGACOES_NOMEADAS } from "./ajuda/remissoes.ts";
import { CATEGORIAS_CONVITE, CATEGORIAS_VINCULO } from "./automacao/pedidos-do-evento.ts";

const SRC = new URL("../", import.meta.url).pathname;
const ler = (rel: string) => readFileSync(join(SRC, rel), "utf8");

test("E1368 — a ordem vencida do proprietário não oferece parceiro de manutenção", () => {
  const c = ler("components/manutencao/cartao-ordem.tsx");
  assert.doesNotMatch(c, /parceiro/i);
  assert.doesNotMatch(c, /ordem-chamar-parceiro/);
  assert.doesNotMatch(c, /hrefPedirServico\("manutencao"/);
});

test("E1368 — o aviso de prazo vencido deixa a solução com o proprietário", () => {
  const a = ler("lib/manutencao-avisos.ts");
  assert.doesNotMatch(a, /parceiro/i);
  assert.match(a, /vencido: `o prazo de solução da manutenção em \$\{titulo\} venceu\. A solução continua com você; soluções fora do prazo repetidas tiram o selo do anúncio\.`/);
  assert.match(a, /ctaLabel: "Ver a ordem",/);
});

test("E1368 — a Ajuda não liga mais o \"parceiro de manutenção\" a lugar nenhum", () => {
  assert.ok(!LIGACOES_NOMEADAS.some((l) => /parceiro/i.test(l.trecho.source)), "sem ligação nomeada de parceiro");
});

test("E1368 — nenhum texto do produto fala em \"parceiro(s) de manutenção\"", () => {
  const achados: string[] = [];
  const andar = (dir: string) => {
    for (const n of readdirSync(dir)) {
      const p = join(dir, n);
      if (statSync(p).isDirectory()) andar(p);
      else if (/\.(tsx?|mjs)$/.test(n) && !/\.test\.tsx?$/.test(n) && /parceiros? de manutenção/i.test(fonteSemComentarios(readFileSync(p, "utf8")))) achados.push(p.slice(SRC.length));
    }
  };
  andar(SRC);
  assert.deepEqual(achados, []);
});

test("E1368 — o dono não convida parceiro de serviço nenhum para o imóvel (tela, opções e servidor)", () => {
  assert.deepEqual([...CATEGORIAS_CONVITE], []);
  assert.ok(CATEGORIAS_VINCULO.includes("manutencao"), "o vínculo antigo continua legível para ser encerrado");
  const tela = fonteSemComentarios(ler("components/automacao/parceiros-do-imovel.tsx"));
  assert.doesNotMatch(tela, /CATEGORIAS_VINCULO\.map/);
  assert.match(
    tela,
    /const mostradas = CATEGORIAS_VINCULO\.filter\(\(c\) => \(CATEGORIAS_CONVITE as readonly string\[\]\)\.includes\(c\) \|\| dados\.vinculos\.some\(\(x\) => x\.categoria === c\)\);/,
  );
  assert.match(tela, /\{mostradas\.map\(\(c\) => \{/);
  // Sem vínculo nenhum, a tela não fica em branco.
  assert.match(
    tela,
    /\{mostradas\.length === 0 && \(\s*<p className="[^"]*" data-testid="parceiros-sem-vinculo">\s*Este imóvel não tem parceiros vinculados\.\s*<\/p>\s*\)\}/,
  );
  const pagina = fonteSemComentarios(ler("app/(dashboard)/dashboard/imoveis/[id]/parceiros/page.tsx"));
  assert.doesNotMatch(pagina, /Escolha quem cuida/);
  assert.match(pagina, /Os parceiros já vinculados a este imóvel: o parceiro aceita cada pedido e o pagamento é direto com ele\./);
  const acoes = fonteSemComentarios(ler("lib/automacao/acoes.ts"));
  assert.match(acoes, /const faltam = CATEGORIAS_CONVITE\.filter\(/, "sem busca de parceiros de manutenção");
  const convidar = acoes.slice(acoes.indexOf("export async function convidarParceiroFixo"));
  assert.match(convidar.slice(0, 900), /if \(!\(CATEGORIAS_CONVITE as readonly string\[\]\)\.includes\(e\.categoria\)\) return \{ ok: false, erro: "Escolha a categoria\." \};/);
});

test("E1368 — Meus imóveis e o editor do anúncio não levam mais a \"Parceiros do imóvel\"", () => {
  for (const f of ["app/(dashboard)/dashboard/imoveis/imoveis-client.tsx", "app/(dashboard)/dashboard/imoveis/[id]/editar/page.tsx"]) {
    const t = fonteSemComentarios(ler(f));
    assert.doesNotMatch(t, /\/parceiros`/, `${f}: sem link para /dashboard/imoveis/[id]/parceiros`);
    assert.doesNotMatch(t, /parceiros-imovel-(link|editor)|>\s*Parceiros( do imóvel)?\s*</, f);
  }
});
