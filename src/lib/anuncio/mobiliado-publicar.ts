/*
  Mobiliado bloqueia a publicação (coordenador, 11/12, defeito de regra). A Viva Nomads só publica imóvel mobiliado
  (estadias de 30 a 180 dias). A pergunta do cadastro tem duas respostas: "Sim" e "Ainda não, vou mobiliar". Com a
  segunda, o anúncio fica em rascunho e não publica: entra na prontidão como item obrigatório, e o mesmo portão do
  servidor (faltaParaPublicar) recusa o Publicar. Não usa o estado "em adequação". O anúncio já publicado não é
  despublicado por esta regra (como a internet e o tipo de entrada, a trava vale para quem ainda vai publicar).
  Uma fonte só para o fato: furnished (E603).
*/
export const PERGUNTA_MOBILIADO = "O imóvel está mobiliado?";
export const OPCAO_MOBILIADO_SIM = "Sim";
export const OPCAO_MOBILIADO_AINDA_NAO = "Ainda não, vou mobiliar";
export const AJUDA_MOBILIADO = "A Viva Nomads só publica imóvel mobiliado. Pode cadastrar já: o anúncio fica em rascunho até mobiliar.";
/** O item da prontidão (o que falta para publicar). */
export const MOTIVO_SEM_MOBILIA = "Mobiliar o imóvel (a Viva Nomads só publica imóvel mobiliado; o anúncio fica em rascunho)";

/** As duas respostas, na ordem do ecrã. */
export const OPCOES_MOBILIADO: readonly { valor: boolean; rotulo: string }[] = [
  { valor: true, rotulo: OPCAO_MOBILIADO_SIM },
  { valor: false, rotulo: OPCAO_MOBILIADO_AINDA_NAO },
];

/** "Ainda não, vou mobiliar" barra quem ainda vai publicar (o publicado segue no ar, sem trava retroativa). */
export function bloqueiaPorMobilia(furnished: boolean | null | undefined, status: string | null | undefined): boolean {
  return furnished === false && status !== "active";
}
