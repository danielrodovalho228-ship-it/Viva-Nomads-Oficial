/*
  E1273 — a decisão da Central deixa o chamado RESOLVIDO. A resposta da equipe (responderComoAdmin) grava sempre
  aguardando_usuario; quando essa resposta É a decisão (anulação de registro, devolução da caução — "vale" e "não
  vale" —, denúncia de nota procedente), quem decide chama esta função DEPOIS da resposta: estado resolvido, a data e
  um evento de estado (pela 0411, com a linha no registo de acções). Nenhuma mensagem nem aviso novos — a pessoa lê só a resposta da decisão. Um chamado já resolvido
  ou encerrado fica como está. Pura sobre o cliente de serviço que recebe (sem "server-only"), para os testes a correrem.
*/
type Cliente = {
  from: (tabela: string) => any; // eslint-disable-line @typescript-eslint/no-explicit-any
  rpc: (nome: string, args?: Record<string, unknown>) => unknown;
};

export async function resolverChamadoPelaDecisao(admin: Cliente, p: { chamadoId: string; autorId: string; detalhe: string }): Promise<void> {
  // Central, fatia 2a: o banco trava o chamado, escreve "atendimento_resolvido" no registo de acções e muda o estado (com o
  // evento) na mesma transação (0411); já resolvido ou encerrado, fica como está.
  const r = (await admin.rpc("resolver_atendimento", { p_autor: p.autorId, p_chamado: p.chamadoId, p_detalhe: p.detalhe })) as { data?: unknown; error?: unknown } | undefined;
  if (r?.error || r?.data == null) return;
  await admin.rpc("atendimento_varrer_prazos");
}
