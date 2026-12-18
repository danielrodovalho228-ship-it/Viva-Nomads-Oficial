/*
  Frente (c) do fecho do menu (§45/§46, modelo focado aprovado pelo Daniel), PR 1: o Início de cada modo mostra SÓ os
  cartões desse modo — morador, proprietário e avaliador —, sem mistura nas telas iniciais, também quando uma leitura
  falha. A conta com dois papéis abre no modo certo (a regra que já existe: o modo escolhido; sem escolha, o do cadastro).
  Roda: node --test --experimental-strip-types src/lib/painel/inicio-por-modo.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FONTES_DO_MODO, avisoSemLeituraDoModo, checklistsDoModo } from "./inicio-por-modo.ts";
import type { FonteDoInicio } from "./sem-leitura.ts";
import { papelAtivo } from "../papel/papel-ativo.ts";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");
const DADOS = "src/app/(dashboard)/dashboard/inicio-dados.tsx";
const VISAO = "src/app/(dashboard)/dashboard/visao-geral-client.tsx";
const PARCEIRO = "src/app/(dashboard)/dashboard/parceiro/page.tsx";

test("leitura falhada: o aviso do topo só nomeia o que é do modo aberto", () => {
  const falhou: FonteDoInicio[] = ["imoveis", "interessados", "candidaturas", "buscas"];
  // Morador: nada de "seus anúncios" nem "os interessados" (são do proprietário).
  const morador = avisoSemLeituraDoModo(falhou, "tenant");
  assert.match(morador ?? "", /candidaturas e buscas salvas/);
  assert.doesNotMatch(morador ?? "", /anúncios|interessados/);
  // Proprietário: nada de candidaturas nem buscas salvas (são do morador).
  const dono = avisoSemLeituraDoModo(falhou, "owner");
  assert.match(dono ?? "", /seus anúncios e os interessados/);
  assert.doesNotMatch(dono ?? "", /candidaturas|buscas/);
  // Só falhou o que é do outro modo: no modo aberto, nenhum aviso.
  assert.equal(avisoSemLeituraDoModo(["imoveis", "interessados"], "tenant"), null);
  assert.equal(avisoSemLeituraDoModo(["candidaturas", "buscas"], "owner"), null);
  // O que é dos dois modos (propostas, estadias, decisões, mensagens, a conta) aparece nos dois.
  for (const f of ["propostas", "estadias", "decisoes", "conversas", "conta"] as const) {
    assert.ok(FONTES_DO_MODO.tenant.includes(f) && FONTES_DO_MODO.owner.includes(f), f);
  }
});

test("os guias de ativação: no morador, só o do morador; no proprietário, nenhum à parte (o guia mora no bloco do dono)", () => {
  const guias = [{ papel: "morador" }, { papel: "proprietario" }, { papel: "parceiro" }] as const;
  assert.deepEqual(checklistsDoModo(guias, "tenant").map((c) => c.papel), ["morador"]);
  assert.deepEqual(checklistsDoModo(guias, "owner"), []);
});

test("a tela do Início só desenha o aviso de anúncios fora da busca no modo proprietário", () => {
  const dados = ler(DADOS);
  assert.doesNotMatch(dados, /\{imoveisDono\.length > 0 && <AvisoStrikePainel \/>\}/, "o aviso do dono não aparece em qualquer modo");
  assert.match(dados, /<SoNoModoDono>\s*<AvisoStrikePainel \/>\s*<\/SoNoModoDono>/);
  assert.match(ler(VISAO), /export function SoNoModoDono\(\{ children \}: \{ children: React\.ReactNode \}\) \{\s*const \{ mode \} = useViewMode\(\);\s*const demo = useDashDemo\(\);\s*return mode === "owner" && !demo \? <>\{children\}<\/> : null;/);
});

test("a tela do Início passa a falha de leitura ao aviso do modo, e o morador só recebe os seus guias", () => {
  const dados = ler(DADOS);
  assert.doesNotMatch(dados, /\{avisoInicioSemLeitura\(semLeitura\) &&/, "o aviso antigo, de todas as fontes, sai");
  assert.match(dados, /<AvisoSemLeituraDoModo fontes=\{semLeitura\} \/>/);
  const visao = ler(VISAO);
  assert.match(visao, /export function AvisoSemLeituraDoModo\(\{ fontes \}: \{ fontes: FonteDoInicio\[\] \}\)/);
  assert.match(visao, /avisoSemLeituraDoModo\(fontes, mode\)/);
  assert.match(visao, /const blocosMorador = checklistsDoModo\(checklists, "tenant"\);/);
  assert.doesNotMatch(visao, /checklists\.filter\(\(c\) => c\.papel !== "proprietario"\)/);
});

test("o Início do avaliador (o painel do parceiro) não desenha cartões de morador nem de proprietário", () => {
  const p = ler(PARCEIRO);
  for (const proibido of ["VisaoGeral", "InicioDono", "TenantDashboard", "OwnerDashboard", "PecaNaViva", "CartaoDecisao", "CartaoEstadias", "ChecklistAtivacaoBloco", "AvisoStrikePainel"]) {
    assert.doesNotMatch(p, new RegExp(`<${proibido}\\b`), proibido);
  }
});

test("a conta com dois papéis abre no modo escolhido; sem escolha, no do cadastro (regra que já existe)", () => {
  // O modo efetivo: a escolha gravada vence; sem escolha, o papel do cadastro (roles.ts, resolveMode/defaultMode).
  const roles = ler("src/lib/roles.ts");
  assert.match(roles, /export function resolveMode\(user: SessionUser, activeMode: ViewMode \| null\): ViewMode \{\s*if \(activeMode === "owner" \|\| activeMode === "tenant"\) return activeMode;\s*return defaultMode\(user\);\s*\}/);
  assert.match(roles, /export function defaultMode\(user: SessionUser\): ViewMode \{\s*return user\.role === "tenant" \? "tenant" : "owner";\s*\}/);
  // No Início (página comum, sem área), o papel aberto é o do modo, para quem tem os dois papéis.
  const base = { admin: false, parceiroEscolhido: false, parceiroAprovado: false, pathname: "/dashboard" };
  assert.equal(papelAtivo({ ...base, modo: "owner" }), "proprietario");
  assert.equal(papelAtivo({ ...base, modo: "tenant" }), "morador");
  // Uma página de área abre o papel dela, seja qual for o modo guardado.
  assert.equal(papelAtivo({ ...base, modo: "tenant", pathname: "/dashboard/imoveis" }), "proprietario");
});
