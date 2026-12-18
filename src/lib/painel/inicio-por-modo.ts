/*
  Frente (c) do fecho do menu (§45/§46, modelo focado), PR 1: o Início de cada modo mostra SÓ o que é desse modo, também
  quando uma leitura falha. PURO. O Início do avaliador é o painel do parceiro (/dashboard/parceiro), à parte.
  Roda: node --test --experimental-strip-types src/lib/painel/inicio-por-modo.test.ts
*/
import { avisoInicioSemLeitura, type FonteDoInicio } from "./sem-leitura.ts";

export type ModoDoInicio = "owner" | "tenant";

/** As leituras de cada Início: as do outro modo não entram no aviso do topo. As comuns (propostas, estadias, decisões,
 *  mensagens e o estado da conta) entram nos dois. */
export const FONTES_DO_MODO: Record<ModoDoInicio, readonly FonteDoInicio[]> = {
  tenant: ["propostas", "estadias", "decisoes", "conversas", "conta", "candidaturas", "buscas"],
  owner: ["propostas", "estadias", "decisoes", "conversas", "conta", "imoveis", "interessados"],
};

/** O aviso "Não foi possível ler agora: …" do modo aberto (null quando nada do modo falhou). */
export function avisoSemLeituraDoModo(fontes: readonly FonteDoInicio[], modo: ModoDoInicio): string | null {
  return avisoInicioSemLeitura(fontes.filter((f) => FONTES_DO_MODO[modo].includes(f)));
}

/** Os guias de ativação desenhados à parte no Início do modo: no morador, só o do morador; no proprietário, nenhum (o guia
 *  do dono mora dentro do bloco principal, E218-A). O do parceiro nunca entra no Início do morador nem no do dono. */
export function checklistsDoModo<T extends { papel: string }>(checklists: readonly T[], modo: ModoDoInicio): T[] {
  return modo === "tenant" ? checklists.filter((c) => c.papel === "morador") : [];
}
