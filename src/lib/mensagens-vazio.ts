/*
  E764 (Phoenix/RELATORIO-005): o estado vazio de Mensagens dizia "telefone e e-mail só aparecem depois do aceite" — contradiz a regra de
  contato do E445: contato NUNCA é trocado no chat e segue mascarado no servidor em qualquer fase, inclusive depois do aceite
  (emergência = telefone da Viva). Texto único, em lib, para a tela e o teste.
*/
// Mensagens, fatia 1 (tela 2 do mockup de 17/12, em PT-BR pela resposta 2 do §82): o título com "você".
export const TITULO_MENSAGENS_VAZIO = "Você ainda não tem conversas";
/** Tela 2: a nota por baixo do botão. */
export const NOTA_VAZIO_EQUIPE_VIVA = "As conversas com a equipe da Viva aparecem nesta mesma lista, com o nome da Viva.";
/** Telas 1 e 8: a nota no fim da lista. */
export const NOTA_RODAPE_LISTA = "Cada conversa nasce ligada a um imóvel, a um pedido ou a uma estadia. Nunca é uma conversa solta.";
/**
 * §64 (coordenador, 18/12): a regra do contato, uma só, no fim do vazio dos três modos (Morador, Proprietário e Avaliador).
 * O texto é o do E764, sem mudar uma letra. §66: é o comportamento da conversa, para as Mensagens; a regra GERAL das
 * páginas públicas é a CONTATO_NUNCA_TROCADO (src/config/textos-regulados.ts). São duas de propósito, cada uma no seu
 * lugar: não as juntar nem as contradizer. "Redes sociais" só entra aqui se o filtro das mensagens as mascarar (com prova).
 */
export const REGRA_CONTATO_MENSAGENS_VAZIO =
  "Telefone e e-mail nunca são trocados na conversa: aparecem como “contato protegido”, em qualquer fase, inclusive depois do aceite. Em caso de emergência, fale com o telefone da Viva.";
export const TEXTO_MENSAGENS_VAZIO = `A conversa começa quando você pede um imóvel ou quando alguém pede o seu. Tudo fica aqui, com o imóvel e as datas no topo. ${REGRA_CONTATO_MENSAGENS_VAZIO}`;
