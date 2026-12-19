/*
  E1486 peça 4 (mockup mockups-onboarding-passos-seguintes.html, secção 3): o que o avaliador vê depois de enviar a
  candidatura (status "solicitado"). O que acontece a seguir, passo a passo, SEM prazo: não há regra de prazo no
  credenciamento e a tela não promete tempo (Gerente, 14/12). A pergunta do prazo está com o coordenador.
*/
import type { StatusCredenciamento } from "./regras.ts";

export const CANDIDATURA_EM_ANALISE = {
  titulo: "Candidatura enviada.",
  texto: "A sua candidatura está em análise. A resposta chega pelo e-mail e por aqui.",
  voltar: "Voltar ao início",
  hrefVoltar: "/dashboard",
} as const;

/**
 * Os 4 passos do mockup. O do teste diz o que o credenciamento faz hoje (APOIO_PASSO.teste: uma avaliação revista
 * pela equipe), não "vistoria acompanhada", que a regra não garante (Dúvida no PR).
 */
export const PASSOS_CANDIDATURA = [
  { chave: "enviada", titulo: "Candidatura enviada", apoio: "Recebemos os seus dados e os da sua empresa." },
  { chave: "analise", titulo: "Análise da Viva", apoio: "Conferimos o CNPJ e a sua área de atendimento." },
  { chave: "teste", titulo: "Avaliação de teste", apoio: "Uma primeira avaliação, revista pela equipe da Viva, para calibrar o padrão." },
  { chave: "painel", titulo: "Painel liberado", apoio: "Aprovado, você entra no painel do avaliador e recebe pedidos." },
] as const;

export type EstadoPassoCandidatura = "feito" | "atual" | "por_vir";

/** Em análise: a candidatura foi recebida (feito) e a Viva confere (em curso); o teste e o painel vêm depois. */
export function estadoDosPassosDaCandidatura(status: Extract<StatusCredenciamento, "solicitado">): EstadoPassoCandidatura[] {
  void status;
  return ["feito", "atual", "por_vir", "por_vir"];
}
