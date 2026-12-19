/*
  §67, nota (2) (decisão do coordenador; frente de desempenho, depois do fecho do menu): com a ligação para o outro modo
  pendente (§44 regra 2 — por confirmar, ou aguardando os contadores), o SincronizarPapel não vai ao servidor. A medição
  por tela, na prévia: tests/e2e/specs/t9626-e67-sem-ida-por-confirmar.spec.ts.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { estadoDaLigacao, ligacaoPendente } from "./confirmar-ligacao.ts";
import { modoDaRota } from "./modo-da-rota.ts";
import { papelDaRota, papelDoModo, trocaPelaArea } from "./papel-ativo.ts";

const RAIZ = join(import.meta.dirname, "../../..");
const fonte = readFileSync(join(RAIZ, "src/components/papel/sincronizar-papel.tsx"), "utf8");

test("§67 nota 2 — o SincronizarPapel sai antes de qualquer ida ao servidor com a ligação pendente", () => {
  assert.match(fonte, /const \{ mode, ligacaoPendente \} = useViewMode\(\);/);
  const efeito = fonte.slice(fonte.indexOf("useEffect(() => {"), fonte.indexOf("return null;"));
  const saida = efeito.indexOf("if (ligacaoPendente) return;");
  assert.ok(saida > 0, "a saída pela ligação pendente existe dentro do efeito");
  assert.ok(saida < efeito.indexOf("usarPapel("), "e vem antes da chamada ao servidor");
  assert.ok(saida < efeito.indexOf("gravado.current = null"), "e antes de mexer no último gravado");
  assert.match(efeito, /\}, \[pathname, userId, admin, parceiroAtivo, aprovado, mode, ligacaoPendente\]\);/);
});

test("§67 nota 2 — os casos que antes iam ao servidor são exatamente os da ligação pendente", () => {
  // Morador numa ligação do dono (conta com imóvel) e Proprietário numa ligação do morador: a área ≠ o escolhido (antes:
  // trocaPelaArea dava um alvo e havia ida), e a ligação está pendente (agora: sai antes).
  const casos: { rota: string; escolhido: "owner" | "tenant" }[] = [
    { rota: "/dashboard/leads", escolhido: "tenant" },
    { rota: "/dashboard/favoritos", escolhido: "owner" },
  ];
  for (const c of casos) {
    const alvo = trocaPelaArea(papelDaRota(c.rota, false), papelDoModo(c.escolhido));
    assert.ok(alvo, `${c.rota}: antes havia ida (alvo ${alvo})`);
    const pendente = ligacaoPendente(estadoDaLigacao({ area: modoDaRota(c.rota), escolhido: c.escolhido, temImovel: true }));
    assert.ok(pendente, `${c.rota}: a ligação está pendente — agora não há ida`);
  }
  // Contadores atrasados (aguardar): também pendente, também sem ida.
  assert.equal(ligacaoPendente(estadoDaLigacao({ area: "owner", escolhido: "tenant", temImovel: null })), "owner");
  // Sem nada pendente (página do modo em uso, ou conta de um papel só), o caminho de antes fica igual.
  assert.equal(ligacaoPendente(estadoDaLigacao({ area: "owner", escolhido: "owner", temImovel: true })), null);
  assert.equal(ligacaoPendente(estadoDaLigacao({ area: "owner", escolhido: "tenant", temImovel: false })), null);
});
