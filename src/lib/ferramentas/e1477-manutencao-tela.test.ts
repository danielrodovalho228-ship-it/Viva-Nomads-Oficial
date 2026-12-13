/*
  E1477 (Pista 4, ronda 6 sobre a F0, tela 19 "Solicitações de manutenção"): a lista compacta dos chamados das casas do
  dono (número · casa, o assunto · quem mora, e UM estado à direita — "Urgente · 4h" a vermelho), urgentes no topo e por
  prazo (a mesma fila do E1470), a regra dos prazos e "Abrir os chamados" em largura total. Sem os 4 mosaicos de números
  e sem a pílula "Proprietário Responsivo".
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { linhasManutencao, CTX_MANUTENCAO, REGRA_PRAZOS, CTA_MANUTENCAO, HREF_FILA, SEM_CHAMADOS } from "./manutencao-tela.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const ler = (p: string) => readFileSync(p, "utf8");
const AGORA = new Date("2026-12-13T15:00:00Z");
const o = (x: Partial<{ id: string; numero: string; property: string; tenantName: string; description: string; priority: "baixa" | "media" | "urgente"; status: "aberto" | "em_andamento" | "resolvido"; openedAt: string; firstResponseAt: string }>) => ({
  id: "1",
  numero: "VN-0142",
  property: "Casa Tibery",
  tenantName: "Marina Costa",
  description: "Vazamento na cozinha",
  priority: "media" as const,
  status: "aberto" as const,
  openedAt: "2026-12-13T14:00:00Z",
  ...x,
});

test("M1 urgentes no topo, depois por prazo, os fechados no fim; um estado por linha", () => {
  const l = linhasManutencao(
    [o({ id: "r", status: "resolvido", numero: "VN-0136", property: "Apto Centro", description: "Torneira a pingar" }), o({ id: "m", status: "em_andamento", firstResponseAt: "2026-12-13T14:30:00Z", numero: "VN-0139", property: "Casa Santa Mônica", description: "Fechadura da entrada", tenantName: "" }), o({ id: "u", priority: "urgente" })],
    AGORA,
  );
  assert.deepEqual(l.map((x) => x.id), ["u", "m", "r"]);
  assert.deepEqual(l[0], { id: "u", titulo: "VN-0142 · Casa Tibery", detalhe: "Vazamento na cozinha · Marina Costa", estado: "Urgente · 4h", tom: "urgente" });
  assert.equal(l[1].estado, "Em atendimento");
  assert.equal(l[1].detalhe, "Fechadura da entrada");
  assert.equal(l[2].estado, "Resolvido");
});

test("M2 o assunto longo encurta na linha (o resto fica no chamado); sem número, só a casa", () => {
  const l = linhasManutencao([o({ description: "a".repeat(80), numero: undefined as unknown as string })], AGORA)[0];
  assert.equal(l.titulo, "Casa Tibery");
  assert.equal(l.detalhe, `${"a".repeat(59)}… · Marina Costa`);
});

test("M3 os textos e o destino da tela 19", () => {
  assert.equal(CTX_MANUTENCAO, "Os chamados das suas casas, urgentes no topo e por prazo. É a mesma fila dos chamados da estadia, do seu lado.");
  assert.equal(REGRA_PRAZOS, "Urgente: primeira resposta em até 4 horas. Normal: em até 24 horas. Quem resolve confirma, e quem mora confirma do seu lado.");
  assert.equal(CTA_MANUTENCAO, "Abrir os chamados");
  assert.equal(HREF_FILA, "/dashboard/solicitacoes");
  assert.match(SEM_CHAMADOS, /chamado/);
});

test("M4 a página: lista compacta, a regra e o botão; falha de leitura não vira 'nenhum chamado'", () => {
  const t = fonteSemComentarios(ler("src/app/(dashboard)/dashboard/ferramentas/solicitacoes-de-manutencao/page.tsx"));
  // A falha da leitura é undefined (o aviso); null é "sem sessão/demonstração" (a lista vazia).
  assert.match(t, /const lidas = await minhasSolicitacoes\(\)\.catch\(\(\) => undefined\);/);
  assert.match(t, /\{lidas === undefined \? \(/);
  assert.match(t, /linhasManutencao\(/);
  assert.match(t, /subtitle=\{CTX_MANUTENCAO\}/);
  assert.match(t, /data-testid="manutencao-linha"/);
  assert.match(t, /\{REGRA_PRAZOS\}/);
  assert.match(t, /href=\{HREF_FILA\}[^>]*className="[^"]*w-full/);
  assert.match(t, /data-testid="manutencao-indisponivel"/);
  assert.doesNotMatch(t, /StatCard|ResponsiveOwnerBadge|export \{ default \} from/);
});
