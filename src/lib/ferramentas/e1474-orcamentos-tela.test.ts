/*
  E1474 (Pista 4, ronda 6 sobre a F0, tela 14 "Orçamentos"): a lista dos orçamentos que o dono enviou (o número, quem ·
  a casa · o total por mês, e o estado à direita), a regra "o orçamento nasce da conversa…" e "Novo orçamento" em
  largura total no fim. Sem as 8 pílulas de filtro e sem o "+ Nova proposta" no topo. /dashboard/orcamentos (dos dois
  papéis, com os filtros) fica como estava.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { linhasOrcamentos, CTX_ORCAMENTOS, REGRA_ORCAMENTOS, CTA_ORCAMENTOS, SEM_ORCAMENTOS } from "./orcamentos-tela.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const ler = (p: string) => readFileSync(p, "utf8");
const p = (o: Partial<{ id: string; numero: string; papel: "owner" | "tenant"; outraParte: string; imovel: string; totalPorMes: number; status: "enviada" | "aceita" | "em_contrato" }>) => ({
  id: "1",
  numero: "ORC-2026-0031",
  papel: "owner" as const,
  outraParte: "Marina Costa",
  imovel: "Casa Tibery",
  totalPorMes: 4100,
  status: "enviada" as const,
  ...o,
});

test("O1 cada orçamento enviado: o número, 'quem · casa · total por mês' e o estado (só os do dono)", () => {
  const l = linhasOrcamentos([p({}), p({ id: "2", papel: "tenant", numero: "ORC-X" }), p({ id: "3", numero: "ORC-2026-0027", status: "em_contrato" })]);
  assert.deepEqual(l, [
    { id: "1", numero: "ORC-2026-0031", detalhe: "Marina Costa · Casa Tibery · R$ 4.100 por mês", status: "enviada", href: "/dashboard/propostas/1" },
    { id: "3", numero: "ORC-2026-0027", detalhe: "Marina Costa · Casa Tibery · R$ 4.100 por mês", status: "em_contrato", href: "/dashboard/propostas/3" },
  ]);
});

test("O2 o que falta não entra na linha (sem nome antes do aceite, sem total)", () => {
  assert.equal(linhasOrcamentos([p({ outraParte: "" })])[0].detalhe, "Casa Tibery · R$ 4.100 por mês");
  assert.equal(linhasOrcamentos([p({ totalPorMes: 0 })])[0].detalhe, "Marina Costa · Casa Tibery");
});

test("O3 os textos da tela 14", () => {
  assert.equal(CTX_ORCAMENTOS, "As propostas numeradas que você montou e enviou, com o estado de cada uma.");
  assert.equal(REGRA_ORCAMENTOS, "O orçamento nasce da conversa ou do pedido de moradia. Quem recebe vê o total completo antes de aceitar, sem custos escondidos.");
  assert.equal(CTA_ORCAMENTOS, "Novo orçamento");
  assert.match(SEM_ORCAMENTOS, /orçamento/);
});

test("O4 a página da ferramenta: lista, regra e 'Novo orçamento' em largura total; sem filtros nem botão no topo", () => {
  const t = fonteSemComentarios(ler("src/app/(dashboard)/dashboard/ferramentas/orcamentos/page.tsx"));
  assert.match(t, /listarPropostas\(\{ exigir: true \}\)/);
  assert.match(t, /linhasOrcamentos\(/);
  assert.match(t, /subtitle=\{CTX_ORCAMENTOS\}/);
  assert.match(t, /\{REGRA_ORCAMENTOS\}/);
  assert.match(t, /data-testid="orcamento-linha"/);
  assert.match(t, /<StatusChip status=\{l\.status\} \/>/);
  assert.match(t, /<NovoOrcamento /);
  assert.doesNotMatch(t, /export \{ default \} from/);
  assert.doesNotMatch(t, /FILTROS_STATUS|Nova proposta/);
  const n = fonteSemComentarios(ler("src/app/(dashboard)/dashboard/ferramentas/orcamentos/novo-orcamento.tsx"));
  assert.match(n, /className="[^"]*w-full[^"]*"[^>]*data-testid="novo-orcamento"|data-testid="novo-orcamento"[^>]*className="[^"]*w-full/);
  assert.match(n, /\{CTA_ORCAMENTOS\}/);
  assert.match(n, /<EscolherInteressado /);
  // O mesmo "Para qual interessado?" de /dashboard/orcamentos (uma peça só).
  const c = fonteSemComentarios(ler("src/app/(dashboard)/dashboard/orcamentos/orcamentos-client.tsx"));
  assert.match(c, /<EscolherInteressado /);
  const e = fonteSemComentarios(ler("src/components/propostas/escolher-interessado.tsx"));
  assert.match(e, /data-testid="escolher-interessado"/);
  assert.match(e, /router\.push\(`\/dashboard\/orcamentos\/nova\?interessado=\$\{escolhido\}`\)/);
});
