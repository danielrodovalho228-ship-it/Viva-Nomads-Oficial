/*
  E1273 — a decisão da Central deixa o chamado RESOLVIDO. A resposta da equipe (responderComoAdmin) grava sempre
  aguardando_usuario; quando essa resposta É a decisão (anulação de registro, devolução da caução — "vale" e "não
  vale" —, denúncia de nota procedente), quem decide chama esta função DEPOIS da resposta: estado resolvido, a data e
  um evento de estado. Nenhuma mensagem nem aviso novos — a pessoa lê só a resposta da decisão. Um chamado já resolvido
  ou encerrado fica como está. Pura sobre o cliente de serviço que recebe (sem "server-only"), para os testes a correrem.
*/
type Cliente = {
  from: (tabela: string) => any; // eslint-disable-line @typescript-eslint/no-explicit-any
  rpc: (nome: string, args?: Record<string, unknown>) => unknown;
};

export async function resolverChamadoPelaDecisao(admin: Cliente, p: { chamadoId: string; autorId: string; detalhe: string }): Promise<void> {
  const { data: c } = await admin.from("chamados").select("id, status").eq("id", p.chamadoId).maybeSingle();
  if (!c) return;
  const de = String((c as { status?: unknown }).status ?? "");
  if (de === "resolvido" || de === "encerrado") return;
  const agora = new Date().toISOString();
  await admin.from("chamados").update({ status: "resolvido", resolvido_em: agora, atualizado_em: agora }).eq("id", p.chamadoId);
  await admin.rpc("atendimento_varrer_prazos");
  await admin.from("chamado_eventos").insert({ chamado_id: p.chamadoId, ator_tipo: "admin", ator_id: p.autorId, acao: "status", de, para: "resolvido", detalhe: p.detalhe });
}
