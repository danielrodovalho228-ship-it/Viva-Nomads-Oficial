/*
  O data-testid de cada link de uma pergunta da Central de ajuda. Puro.
  Cura do lab-critico do #4714: uma pergunta pode ter mais de um link (recuperar-acesso tem Fale com a Viva e A Viva
  nunca pede o seu código); com o mesmo testid nos dois, o t2476 caía em strict mode. O primeiro link guarda
  faq-link-<id>, para os seletores de hoje continuarem a valer; os seguintes ganham -2, -3, ...
*/
export function testIdDoLinkFaq(idPergunta: string, indice: number): string {
  return indice === 0 ? `faq-link-${idPergunta}` : `faq-link-${idPergunta}-${indice + 1}`;
}
