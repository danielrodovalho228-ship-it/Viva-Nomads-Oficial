/*
  E764 (Phoenix/RELATORIO-005): o estado vazio de Mensagens dizia "telefone e e-mail só aparecem depois do aceite" — contradiz a regra de
  contato do E445: contato NUNCA é trocado no chat e segue mascarado no servidor em qualquer fase, inclusive depois do aceite
  (emergência = telefone da Viva). Texto único, em lib, para a tela e o teste.
*/
export const TITULO_MENSAGENS_VAZIO = "Nenhuma conversa ainda";
/**
 * §64 (coordenador, 18/12): a regra do contato, uma só, no fim do vazio dos três modos (Morador, Proprietário e Avaliador).
 * O texto é o do E764, sem mudar uma letra. §66: é o comportamento da conversa, para as Mensagens; a regra GERAL das
 * páginas públicas é a CONTATO_NUNCA_TROCADO (src/config/textos-regulados.ts). São duas de propósito, cada uma no seu
 * lugar: não as juntar nem as contradizer. "Redes sociais" só entra aqui se o filtro das mensagens as mascarar (com prova).
 */
export const REGRA_CONTATO_MENSAGENS_VAZIO =
  "Telefone e e-mail nunca são trocados na conversa: aparecem como “contato protegido”, em qualquer fase, inclusive depois do aceite. Em caso de emergência, fale com o telefone da Viva.";
export const TEXTO_MENSAGENS_VAZIO = `A conversa começa quando você pede um imóvel ou quando alguém pede o seu. Tudo fica aqui, com o imóvel e as datas no topo. ${REGRA_CONTATO_MENSAGENS_VAZIO}`;
